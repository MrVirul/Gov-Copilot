package service

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"sync"

	"google.golang.org/genai"

	"github.com/virul/gov-copilot/internal/domain"
	"github.com/virul/gov-copilot/internal/gemini"
)

// FormService analyzes uploaded government forms or built-in Sri Lankan form presets.
type FormService struct {
	gen         Generator
	mu          sync.RWMutex
	presetCache map[string]domain.FormAnalysis
}

// NewFormService constructs a FormService.
func NewFormService(gen Generator) *FormService {
	return &FormService{
		gen:         gen,
		presetCache: make(map[string]domain.FormAnalysis),
	}
}

// Analyze produces a plain-language breakdown of either an uploaded form or a built-in preset.
func (s *FormService) Analyze(ctx context.Context, req domain.AnalyzeFormRequest) (domain.FormAnalysis, error) {
	langOpt := domain.ResolveLanguageOption(req.Language)

	if req.PresetID == "" && req.FileData == "" {
		return domain.FormAnalysis{}, domain.NewBadRequest("Please upload a form file or choose a demo preset.")
	}

	var parts []gemini.Part
	isPresetOnly := false
	cacheKey := ""

	if req.FileData != "" {
		if req.MimeType == "" || !IsAllowedMimeType(req.MimeType) {
			return domain.FormAnalysis{}, domain.NewBadRequest("Unsupported file type. Please upload a JPG, PNG, WebP, or PDF form.")
		}

		rawBytes, err := DecodeBase64Flexible(req.FileData)
		if err != nil {
			return domain.FormAnalysis{}, domain.NewBadRequest("Could not process this file format. Please upload a clear JPG, PNG, WebP, or PDF file.")
		}

		fileName := req.FileName
		if fileName == "" {
			fileName = "uploaded_form"
		}

		parts = append(parts,
			gemini.Part{InlineData: &gemini.InlineBlob{MIMEType: req.MimeType, Data: rawBytes}},
			gemini.Part{Text: fmt.Sprintf(`Analyze this uploaded Sri Lankan government form (filename: "%s").
Read every visible section, instruction, cage/box, and attestation block carefully.
If the uploaded image/PDF is a general document or non-Sri-Lankan form, still provide the most helpful plain-language form breakdown possible while noting clearly what document it appears to be.

Language requirement for ALL user-facing string fields (plainLanguageSummary, estimatedOfficeTime, fieldsExplained items, requiredDocuments docName & whyNeeded):
%s

Keep "id" values for requiredDocuments as short URL-safe lowercase English slugs like "birth-cert", "nic-copy", "photo-slip", "utility-bill".
Provide 6 to 8 of the trickiest, most error-prone fields in fieldsExplained, and 4 to 6 accurate supporting documents in requiredDocuments.`,
				fileName, langOpt.PromptInstruction,
			)},
		)
	} else {
		preset, ok := domain.FindPreset(req.PresetID)
		if !ok {
			return domain.FormAnalysis{}, domain.NewBadRequest("Unknown preset selected.")
		}

		isPresetOnly = true
		cacheKey = fmt.Sprintf("%s:%s", preset.ID, langOpt.Code)

		s.mu.RLock()
		if cached, found := s.presetCache[cacheKey]; found {
			s.mu.RUnlock()
			return cached, nil
		}
		s.mu.RUnlock()

		parts = append(parts, gemini.Part{
			Text: fmt.Sprintf(`Generate a thorough, accurate, citizen-friendly breakdown for this official Sri Lankan government form based on the specification below:

%s

Language requirement for ALL user-facing string fields (formTitle can keep the official code in parentheses, issuingDepartment, plainLanguageSummary, estimatedOfficeTime, fieldsExplained items, requiredDocuments docName & whyNeeded):
%s

Keep "id" values for requiredDocuments as short URL-safe lowercase English slugs like "birth-cert", "nic-copy", "photo-slip", "utility-bill", "police-report".
Provide 6 to 8 of the trickiest, most commonly misunderstood fields in fieldsExplained, and 4 to 6 accurate required supporting documents in requiredDocuments.`,
				preset.PromptContext, langOpt.PromptInstruction,
			),
		})
	}

	resp, err := s.gen.Generate(ctx, gemini.GenerateRequest{
		Parts:             parts,
		SystemInstruction: "You are Gov-Copilot, an authoritative, empathetic Sri Lankan civic-tech copilot helping everyday citizens prepare government forms accurately on the first visit. Be practical, accurate about Sri Lankan administrative procedures (Grama Niladhari, Divisional Secretariat, DRP, Immigration & Emigration), and concise. Never invent fake laws or fees.",
		ResponseMIMEType:  "application/json",
		ResponseSchema:    formAnalysisResponseSchema(),
	})
	if err != nil {
		return domain.FormAnalysis{}, fmt.Errorf("analyze form: %w", err)
	}

	rawText := strings.TrimSpace(resp.Text)
	if rawText == "" {
		return domain.FormAnalysis{}, errors.New("Empty response received from Gemini.")
	}

	var parsed domain.FormAnalysis
	if err := json.Unmarshal([]byte(rawText), &parsed); err != nil {
		return domain.FormAnalysis{}, fmt.Errorf("parse form analysis JSON: %w", err)
	}

	if parsed.FieldsExplained == nil {
		parsed.FieldsExplained = []domain.FormFieldExplanation{}
	}
	if parsed.RequiredDocuments == nil {
		parsed.RequiredDocuments = []domain.RequiredDocument{}
	}

	if isPresetOnly {
		s.mu.Lock()
		s.presetCache[cacheKey] = parsed
		s.mu.Unlock()
	}

	return parsed, nil
}

func formAnalysisResponseSchema() *genai.Schema {
	return &genai.Schema{
		Type: genai.TypeObject,
		Properties: map[string]*genai.Schema{
			"formTitle": {
				Type:        genai.TypeString,
				Description: "Official name and form number of the government form.",
			},
			"issuingDepartment": {
				Type:        genai.TypeString,
				Description: "Sri Lankan government department or ministry handling this form.",
			},
			"plainLanguageSummary": {
				Type:        genai.TypeString,
				Description: "Warm, clear 2-4 sentence summary explaining what this form is for and the main steps to submit it, written in the requested language.",
			},
			"estimatedOfficeTime": {
				Type:        genai.TypeString,
				Description: `Realistic estimate of office visit duration (e.g. "45–90 mins (Normal) / 3–4 hrs (One-Day)") in the requested language.`,
			},
			"fieldsExplained": {
				Type:        genai.TypeArray,
				Description: "6 to 8 trickiest or most error-prone fields on the form.",
				Items: &genai.Schema{
					Type: genai.TypeObject,
					Properties: map[string]*genai.Schema{
						"fieldName": {
							Type:        genai.TypeString,
							Description: "Name or box label of the form field.",
						},
						"whatToWrite": {
							Type:        genai.TypeString,
							Description: "Exact, easy-to-follow guidance on what to write in this field.",
						},
						"commonMistake": {
							Type:        genai.TypeString,
							Description: "Specific common mistake that causes rejection at the counter.",
						},
					},
					Required: []string{"fieldName", "whatToWrite", "commonMistake"},
				},
			},
			"requiredDocuments": {
				Type:        genai.TypeArray,
				Description: "Supporting documents the citizen must bring to the office.",
				Items: &genai.Schema{
					Type: genai.TypeObject,
					Properties: map[string]*genai.Schema{
						"id": {
							Type:        genai.TypeString,
							Description: `Short unique lowercase slug identifier (e.g., "birth-cert", "nic-copy").`,
						},
						"docName": {
							Type:        genai.TypeString,
							Description: "Clear document name in the requested language.",
						},
						"whyNeeded": {
							Type:        genai.TypeString,
							Description: "Brief explanation of why the officer requires this document.",
						},
						"isMandatory": {
							Type:        genai.TypeBoolean,
							Description: "True if required for virtually every applicant, false if conditional/optional.",
						},
					},
					Required: []string{"id", "docName", "whyNeeded", "isMandatory"},
				},
			},
		},
		Required: []string{
			"formTitle",
			"issuingDepartment",
			"plainLanguageSummary",
			"estimatedOfficeTime",
			"fieldsExplained",
			"requiredDocuments",
		},
	}
}
