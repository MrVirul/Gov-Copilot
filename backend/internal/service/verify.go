package service

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"time"

	"google.golang.org/genai"

	"github.com/virul/gov-copilot/internal/domain"
	"github.com/virul/gov-copilot/internal/gemini"
)

// VerifyService checks uploaded supporting documents against the active form checklist
// and performs cross-document entity consistency verification.
type VerifyService struct {
	gen Generator
	now func() time.Time
}

// NewVerifyService constructs a VerifyService.
func NewVerifyService(gen Generator) *VerifyService {
	return &VerifyService{
		gen: gen,
		now: time.Now,
	}
}

// Verify inspects an uploaded supporting document and returns structured readiness feedback.
func (s *VerifyService) Verify(ctx context.Context, req domain.VerifyDocumentRequest) (domain.DocumentVerificationResult, error) {
	if req.FileData == "" || req.MimeType == "" || len(req.RequiredDocuments) == 0 {
		return domain.DocumentVerificationResult{}, domain.NewBadRequest("Document image and required checklist are both required.")
	}

	if !IsAllowedMimeType(req.MimeType) {
		return domain.DocumentVerificationResult{}, domain.NewBadRequest("Unsupported document format. Please upload a JPG, PNG, WebP, or PDF.")
	}

	rawBytes, err := DecodeBase64Flexible(req.FileData)
	if err != nil {
		return domain.DocumentVerificationResult{}, domain.NewBadRequest("Could not process this file format. Please upload a clear JPG, PNG, WebP, or PDF file.")
	}

	langOpt := domain.ResolveLanguageOption(req.Language)

	checklistLines := make([]string, 0, len(req.RequiredDocuments))
	for _, doc := range req.RequiredDocuments {
		checklistLines = append(checklistLines, fmt.Sprintf(
			`- id: "%s" | name: "%s" | mandatory: %t | purpose: "%s"`,
			doc.ID, doc.DocName, doc.IsMandatory, doc.WhyNeeded,
		))
	}
	checklistSummary := strings.Join(checklistLines, "\n")

	targetHint := `Automatically determine which checklist item id this uploaded document corresponds to. If it does not match any item on the checklist (e.g., an unrelated photo, selfie, random object, or wrong document type), set status to "WRONG_DOCUMENT" and set matchedRequirementId to the closest id or "none".`
	if req.TargetRequirementID != "" {
		targetHint = fmt.Sprintf(
			`The user uploaded this file specifically for checklist item id "%s". Check if the image genuinely fulfills that item; if it clearly matches a DIFFERENT item on the checklist instead, return that item's id or mark WRONG_DOCUMENT if it does not match any required document.`,
			req.TargetRequirementID,
		)
	}

	var prevLines []string
	for _, doc := range req.PreviousVerifiedDocs {
		if strings.TrimSpace(doc.DocName) == "" {
			continue
		}
		prevLines = append(prevLines, fmt.Sprintf(
			`- Document: "%s" | Name: %s | Address: %s | Date: %s`,
			doc.DocName,
			formatOptionalEntity(doc.ObservedName),
			formatOptionalEntity(doc.ObservedAddress),
			formatOptionalEntity(doc.ObservedDate),
		))
	}
	previousDocsSummary := "None (this is the first supporting document uploaded in this session)."
	if len(prevLines) > 0 {
		previousDocsSummary = strings.Join(prevLines, "\n")
	}

	todayISO := s.now().UTC().Format("2006-01-02")

	prompt := fmt.Sprintf(`You are verifying a supporting document uploaded by a Sri Lankan citizen for the form: "%s".
Today's date: %s.

Required documents checklist:
%s

%s

Previously verified documents in this session (for cross-document consistency checking):
%s

Inspect the uploaded image/PDF carefully for:
1. Document type match (is it actually a birth certificate, NIC, utility bill, studio receipt, police report, marriage certificate, etc.?).
2. Readability & visual quality (is it blurry, cut off, dark, glare-obscured, or unreadable?).
3. Sri Lankan administrative readiness (e.g., official stamps/seals, recent billing date within the last 3-6 months for utility bills, both sides of NIC if needed).
4. Entity extraction ("observedEntities"): Extract the citizen's visible Name ("observedName"), Address ("observedAddress"), and key Date ("observedDate" — such as Date of Birth on NIC/Birth Certificate, or Bill Issue Date on CEB/NWSDB utility bills) from this newly uploaded document. Return null for any field not clearly visible.
5. Cross-document consistency check ("consistencyWarnings"): Compare the extracted entities against every entry in the previously verified documents list above. Specifically flag Sri Lankan counter-rejection triggers:
   - NAME: Spelling differences, mismatched initials (e.g., "A.B. Silva" vs "A.C. Silva"), missing middle initials, or different surnames across NIC, Birth Certificate, GN letter, or utility bill.
   - ADDRESS: Conflicting residential addresses across NIC, Grama Niladhari letters, and CEB/NWSDB utility bills.
   - DATE: Mismatched Date of Birth across identity documents, or expired/outdated utility bills (older than 3-6 months from %s).
   If there are no previously verified documents and no inconsistencies, return an empty array [] for "consistencyWarnings". Do not invent warnings when values genuinely match or when a field is missing/not visible.

Status definitions:
- "VERIFIED": Clearly matches a required document, is legible, appears suitable to bring to the office, AND has no HIGH severity consistencyWarnings.
- "NEEDS_ATTENTION": Matches the right document type, BUT has an issue such as blurriness, cropped edges, missing back side, outdated bill date (older than 3-6 months), missing seal/certification, low readability, OR any HIGH severity cross-document consistency warning.
- "WRONG_DOCUMENT": Does not match the target requirement (or does not match any item in the checklist at all).

Write BOTH "feedback" and every "consistencyWarnings[].explanation" strictly in this language:
%s
Keep "feedback" concise (1-3 clear, practical sentences) and each warning "explanation" clear and specific to Sri Lankan government counter rules.`,
		req.FormTitle,
		todayISO,
		checklistSummary,
		targetHint,
		previousDocsSummary,
		todayISO,
		langOpt.PromptInstruction,
	)

	resp, err := s.gen.Generate(ctx, gemini.GenerateRequest{
		Parts: []gemini.Part{
			{InlineData: &gemini.InlineBlob{MIMEType: req.MimeType, Data: rawBytes}},
			{Text: prompt},
		},
		SystemInstruction: `You are RajaSeva (Gov-Copilot) Document Readiness Verifier for Sri Lankan government applications. Be honest, practical, and accurate when inspecting document photos. Never approve blurry, unreadable, outdated, or mismatched documents as VERIFIED. Always check for common Sri Lankan counter-rejection triggers: (1) name or initial spelling mismatches (e.g., "A.B. Silva" vs "A.C. Silva" or missing middle initials), (2) address mismatches across NIC, Grama Niladhari letters, and CEB/NWSDB utility bills, and (3) date of birth mismatches or expired/outdated utility bills older than 3-6 months.`,
		ResponseMIMEType:  "application/json",
		ResponseSchema:    verifyDocumentResponseSchema(),
	})
	if err != nil {
		return domain.DocumentVerificationResult{}, fmt.Errorf("verify document: %w", err)
	}

	rawText := strings.TrimSpace(resp.Text)
	if rawText == "" {
		return domain.DocumentVerificationResult{}, errors.New("Empty verification response received from Gemini.")
	}

	var parsed domain.DocumentVerificationResult
	if err := json.Unmarshal([]byte(rawText), &parsed); err != nil {
		return domain.DocumentVerificationResult{}, fmt.Errorf("parse verification JSON: %w", err)
	}

	warnings := parsed.ConsistencyWarnings
	if warnings == nil {
		warnings = []domain.ConsistencyWarning{}
	}

	hasHighSeverity := false
	for _, w := range warnings {
		if w.Severity == domain.SeverityHigh {
			hasHighSeverity = true
			break
		}
	}

	status := parsed.Status
	if status == "" {
		status = domain.StatusNeedsAttention
	}
	if status == domain.StatusVerified && hasHighSeverity {
		status = domain.StatusNeedsAttention
	}

	matchedID := parsed.MatchedRequirementID
	if matchedID == "" {
		matchedID = "none"
	}

	return domain.DocumentVerificationResult{
		MatchedRequirementID: matchedID,
		Status:               status,
		Feedback:             parsed.Feedback,
		ObservedEntities:     parsed.ObservedEntities,
		ConsistencyWarnings:  warnings,
	}, nil
}

func formatOptionalEntity(v *string) string {
	if v == nil || *v == "" {
		return "null"
	}
	return fmt.Sprintf(`"%s"`, *v)
}

func verifyDocumentResponseSchema() *genai.Schema {
	nullable := true
	return &genai.Schema{
		Type: genai.TypeObject,
		Properties: map[string]*genai.Schema{
			"matchedRequirementId": {
				Type:        genai.TypeString,
				Description: `Exact id from the requiredDocuments list that this document matches, or "none" if completely unrelated.`,
			},
			"status": {
				Type:        genai.TypeString,
				Enum:        []string{"VERIFIED", "NEEDS_ATTENTION", "WRONG_DOCUMENT"},
				Description: "Verification outcome for this supporting document.",
			},
			"feedback": {
				Type:        genai.TypeString,
				Description: "Actionable 1-3 sentence explanation in the requested language.",
			},
			"observedEntities": {
				Type:        genai.TypeObject,
				Description: "Key identity entities extracted from the newly uploaded document image.",
				Properties: map[string]*genai.Schema{
					"observedName": {
						Type:        genai.TypeString,
						Nullable:    &nullable,
						Description: "Full name or name with initials visible on this document, or null if not visible.",
					},
					"observedAddress": {
						Type:        genai.TypeString,
						Nullable:    &nullable,
						Description: "Residential address visible on this document, or null if not visible.",
					},
					"observedDate": {
						Type:        genai.TypeString,
						Nullable:    &nullable,
						Description: "Key date visible on this document (e.g., Date of Birth or Bill Issue Date), or null if not visible.",
					},
				},
				Required: []string{"observedName", "observedAddress", "observedDate"},
			},
			"consistencyWarnings": {
				Type:        genai.TypeArray,
				Description: "List of cross-document discrepancies found when comparing this document against previously verified documents.",
				Items: &genai.Schema{
					Type: genai.TypeObject,
					Properties: map[string]*genai.Schema{
						"field": {
							Type:        genai.TypeString,
							Enum:        []string{"NAME", "ADDRESS", "DATE"},
							Description: "Entity field that has a discrepancy.",
						},
						"severity": {
							Type:        genai.TypeString,
							Enum:        []string{"HIGH", "MEDIUM"},
							Description: "HIGH if likely to cause counter rejection; MEDIUM if minor or resolvable with a note.",
						},
						"conflictingDocName": {
							Type:        genai.TypeString,
							Description: "Name of the previously verified document this clashes with.",
						},
						"currentValue": {
							Type:        genai.TypeString,
							Description: "Value observed on the newly uploaded document.",
						},
						"previousValue": {
							Type:        genai.TypeString,
							Description: "Conflicting value from the previously verified document.",
						},
						"explanation": {
							Type:        genai.TypeString,
							Description: "Localized explanation of the mismatch and why a Sri Lankan government counter may reject it.",
						},
					},
					Required: []string{
						"field",
						"severity",
						"conflictingDocName",
						"currentValue",
						"previousValue",
						"explanation",
					},
				},
			},
		},
		Required: []string{
			"matchedRequirementId",
			"status",
			"feedback",
			"observedEntities",
			"consistencyWarnings",
		},
	}
}
