package service

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"math"
	"strings"
	"sync"

	"google.golang.org/genai"

	"github.com/virul/gov-copilot/internal/domain"
	"github.com/virul/gov-copilot/internal/gemini"
)

// Generator is the consumer-defined interface for calling Gemini.
type Generator interface {
	Generate(ctx context.Context, req gemini.GenerateRequest) (*gemini.GenerateResponse, error)
}

const oodCacheMaxEntries = 40

// OODService performs fast Out-of-Distribution document relevance pre-checks with in-memory caching.
type OODService struct {
	gen   Generator
	mu    sync.RWMutex
	cache map[string]domain.OodValidationResult
}

// NewOODService creates a new OODService.
func NewOODService(gen Generator) *OODService {
	return &OODService{
		gen:   gen,
		cache: make(map[string]domain.OodValidationResult),
	}
}

// Validate checks whether an uploaded file matches the expected government form or supporting document mode.
func (s *OODService) Validate(ctx context.Context, req domain.ValidateOodRequest) (domain.OodValidationResult, error) {
	if req.FileData == "" || req.MimeType == "" {
		return domain.OodValidationResult{}, domain.NewBadRequest("File data and MIME type are required for validation.")
	}

	if !IsAllowedMimeType(req.MimeType) {
		return domain.OodValidationResult{}, domain.NewBadRequest("Unsupported file type. Please upload a JPG, PNG, WebP, or PDF file.")
	}

	mode := req.Mode
	if !IsValidOODMode(mode) {
		mode = domain.ModeGovForm
	}

	langOpt := domain.ResolveLanguageOption(req.Language)
	head, tail := SliceHeadTail(req.FileData, 48)
	cacheKey := fmt.Sprintf("%s:%s:%s:%d:%s:%s", mode, langOpt.Code, req.MimeType, len(req.FileData), head, tail)

	s.mu.RLock()
	if cached, ok := s.cache[cacheKey]; ok {
		s.mu.RUnlock()
		return cached, nil
	}
	s.mu.RUnlock()

	rawBytes, err := DecodeBase64Flexible(req.FileData)
	if err != nil {
		return domain.OodValidationResult{}, domain.NewBadRequest("Could not process this file format. Please upload a clear JPG, PNG, WebP, or PDF file.")
	}

	fileName := req.FileName
	if fileName == "" {
		fileName = "uploaded_file"
	}

	modeRules := `Mode: "SUPPORTING_DOC" (Supporting Document Upload)
- ACCEPT (isAllowed = true): Official IDs (NIC, passport, driving license), birth/marriage/death certificates, utility bills (CEB electricity, Water Board, telecom), bank statements, studio photo receipts (ICAO slips), police reports, official letters, or formal passport-style ID photos.
- REJECT (isAllowed = false): Unrelated casual photos, selfies, memes, food, commercial restaurant/retail receipts, random screenshots, landscapes, or pets.`
	if mode == domain.ModeGovForm {
		modeRules = `Mode: "GOV_FORM" (Main Government Form Upload)
- ACCEPT (isAllowed = true): Sri Lankan or general government forms, official applications, permits, certificates, gazettes, public-sector letters, tax/registration/licensing paperwork, including handwritten, scanned, photographed, or Sinhala/Tamil/English documents.
- REJECT (isAllowed = false): Unrelated items such as selfies, personal casual photos, memes, food photos, restaurant/commercial shopping receipts, random app/chat screenshots, landscapes, pets, or blank/unrecognizable images.`
	}

	prompt := fmt.Sprintf(`Perform a fast Out-of-Distribution (OOD) document relevance pre-check on this uploaded file (filename: "%s").

%s

Return JSON strictly matching the schema:
- isAllowed: true if the upload matches the accepted category for this mode, false otherwise.
- confidence: number between 0 and 1 indicating your confidence in this classification.
- documentTypeDetected: short, clear English label describing what was detected (e.g., "Sri Lankan Passport Form", "CEB Utility Bill", "Restaurant Receipt", "Random Selfie", "Meme Image").
- warningTitle: short warning heading written strictly in this language: %s (if isAllowed is true, still provide a brief confirmation or neutral title in that language).
- warningMessage: friendly 1-2 sentence explanation written strictly in this language: %s clearly stating what was detected and why it was flagged (or why it looks valid if allowed).`,
		fileName, modeRules, langOpt.PromptInstruction, langOpt.PromptInstruction,
	)

	resp, err := s.gen.Generate(ctx, gemini.GenerateRequest{
		Parts: []gemini.Part{
			{InlineData: &gemini.InlineBlob{MIMEType: req.MimeType, Data: rawBytes}},
			{Text: prompt},
		},
		SystemInstruction: "You are Gov-Copilot OOD Document Validation Gate, a fast, accurate pre-check classifier for a Sri Lankan civic-tech copilot. Distinguish genuine government forms and official supporting documents from unrelated or casual uploads. Be fair to slightly blurry or handwritten official scans while reliably flagging clearly unrelated images.",
		ResponseMIMEType:  "application/json",
		ResponseSchema:    oodResponseSchema(),
		PreferFastModel:   true,
	})
	if err != nil {
		return domain.OodValidationResult{}, fmt.Errorf("validate document OOD: %w", err)
	}

	rawText := strings.TrimSpace(resp.Text)
	if rawText == "" {
		return domain.OodValidationResult{}, errors.New("Empty OOD validation response received from Gemini.")
	}

	var parsed domain.OodValidationResult
	if err := json.Unmarshal([]byte(rawText), &parsed); err != nil {
		return domain.OodValidationResult{}, fmt.Errorf("parse OOD validation JSON: %w", err)
	}

	confidence := 0.0
	if !math.IsNaN(parsed.Confidence) && !math.IsInf(parsed.Confidence, 0) {
		confidence = math.Min(1, math.Max(0, parsed.Confidence))
	}

	docType := strings.TrimSpace(parsed.DocumentTypeDetected)
	if docType == "" {
		docType = "Unrecognized Upload"
	}
	warningTitle := strings.TrimSpace(parsed.WarningTitle)
	if warningTitle == "" {
		warningTitle = "Document May Not Be Supported"
	}
	warningMessage := strings.TrimSpace(parsed.WarningMessage)
	if warningMessage == "" {
		warningMessage = "This file does not appear to be a valid government document."
	}

	result := domain.OodValidationResult{
		IsAllowed:            parsed.IsAllowed,
		Confidence:           confidence,
		DocumentTypeDetected: docType,
		WarningTitle:         warningTitle,
		WarningMessage:       warningMessage,
	}

	s.mu.Lock()
	if len(s.cache) > oodCacheMaxEntries {
		clear(s.cache)
	}
	s.cache[cacheKey] = result
	s.mu.Unlock()

	return result, nil
}

func oodResponseSchema() *genai.Schema {
	return &genai.Schema{
		Type: genai.TypeObject,
		Properties: map[string]*genai.Schema{
			"isAllowed": {
				Type:        genai.TypeBoolean,
				Description: "True if the uploaded document is relevant and allowed for the specified mode; false otherwise.",
			},
			"confidence": {
				Type:        genai.TypeNumber,
				Description: "Confidence score between 0 and 1 for the classification decision.",
			},
			"documentTypeDetected": {
				Type:        genai.TypeString,
				Description: `Short label of what was detected (e.g., "Sri Lankan Passport Form", "Restaurant Receipt", "Random Selfie").`,
			},
			"warningTitle": {
				Type:        genai.TypeString,
				Description: "Short, citizen-friendly warning heading in the requested language.",
			},
			"warningMessage": {
				Type:        genai.TypeString,
				Description: "Friendly 1-2 sentence explanation in the requested language stating what was detected and why it was flagged.",
			},
		},
		Required: []string{
			"isAllowed",
			"confidence",
			"documentTypeDetected",
			"warningTitle",
			"warningMessage",
		},
	}
}
