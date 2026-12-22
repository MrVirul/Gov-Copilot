package domain

// LanguageCode represents supported UI and response languages.
type LanguageCode string

const (
	LangEnglish LanguageCode = "en"
	LangSinhala LanguageCode = "si"
	LangTamil   LanguageCode = "ta"
)

// DocumentVerificationStatus represents the readiness status of a supporting document.
type DocumentVerificationStatus string

const (
	StatusVerified       DocumentVerificationStatus = "VERIFIED"
	StatusNeedsAttention DocumentVerificationStatus = "NEEDS_ATTENTION"
	StatusWrongDocument  DocumentVerificationStatus = "WRONG_DOCUMENT"
)

// ConsistencyField represents the entity category for a cross-document warning.
type ConsistencyField string

const (
	FieldName    ConsistencyField = "NAME"
	FieldAddress ConsistencyField = "ADDRESS"
	FieldDate    ConsistencyField = "DATE"
)

// ConsistencySeverity indicates how severe a cross-document mismatch is.
type ConsistencySeverity string

const (
	SeverityHigh   ConsistencySeverity = "HIGH"
	SeverityMedium ConsistencySeverity = "MEDIUM"
)

// OodValidationMode distinguishes main government form uploads from supporting document uploads.
type OodValidationMode string

const (
	ModeGovForm       OodValidationMode = "GOV_FORM"
	ModeSupportingDoc OodValidationMode = "SUPPORTING_DOC"
)

// FormPresetID identifies one of the built-in Sri Lankan government form presets.
type FormPresetID string

const (
	PresetPassportK35A   FormPresetID = "passport-k35a"
	PresetNICRenewal     FormPresetID = "nic-renewal"
	PresetGramaNiladhari FormPresetID = "grama-niladhari"
)

// HelperRole identifies the speaker in a Quick Helper conversation message.
type HelperRole string

const (
	RoleUser      HelperRole = "user"
	RoleAssistant HelperRole = "assistant"
)

// LanguageOption contains metadata and LLM instructions for a supported language.
type LanguageOption struct {
	Code              LanguageCode `json:"code"`
	Label             string       `json:"label"`
	SpeechLang        string       `json:"speechLang"`
	PromptInstruction string       `json:"promptInstruction"`
}

// FormFieldExplanation explains a single tricky form field.
type FormFieldExplanation struct {
	FieldName     string `json:"fieldName"`
	WhatToWrite   string `json:"whatToWrite"`
	CommonMistake string `json:"commonMistake"`
}

// RequiredDocument describes a supporting document required for a government form.
type RequiredDocument struct {
	ID          string `json:"id"`
	DocName     string `json:"docName"`
	WhyNeeded   string `json:"whyNeeded"`
	IsMandatory bool   `json:"isMandatory"`
}

// FormAnalysis is the structured breakdown returned by /api/analyze-form.
type FormAnalysis struct {
	FormTitle            string                 `json:"formTitle"`
	IssuingDepartment    string                 `json:"issuingDepartment"`
	PlainLanguageSummary string                 `json:"plainLanguageSummary"`
	EstimatedOfficeTime  string                 `json:"estimatedOfficeTime"`
	FieldsExplained      []FormFieldExplanation `json:"fieldsExplained"`
	RequiredDocuments    []RequiredDocument     `json:"requiredDocuments"`
}

// ObservedEntities captures identity attributes extracted from a supporting document.
// Pointer fields intentionally omit `omitempty` so unset fields serialize as JSON `null`,
// preserving exact parity with the TypeScript API contract.
type ObservedEntities struct {
	ObservedName    *string `json:"observedName"`
	ObservedAddress *string `json:"observedAddress"`
	ObservedDate    *string `json:"observedDate"`
}

// ConsistencyWarning flags a discrepancy between two supporting documents.
type ConsistencyWarning struct {
	Field              ConsistencyField    `json:"field"`
	Severity           ConsistencySeverity `json:"severity"`
	ConflictingDocName string              `json:"conflictingDocName"`
	CurrentValue       string              `json:"currentValue"`
	PreviousValue      string              `json:"previousValue"`
	Explanation        string              `json:"explanation"`
}

// PreviousVerifiedDoc carries entity data from an earlier verified upload in the same session.
type PreviousVerifiedDoc struct {
	DocName         string  `json:"docName"`
	ObservedName    *string `json:"observedName,omitempty"`
	ObservedAddress *string `json:"observedAddress,omitempty"`
	ObservedDate    *string `json:"observedDate,omitempty"`
}

// DocumentVerificationResult is returned by /api/verify-document.
type DocumentVerificationResult struct {
	MatchedRequirementID string                     `json:"matchedRequirementId"`
	Status               DocumentVerificationStatus `json:"status"`
	Feedback             string                     `json:"feedback"`
	ObservedEntities     ObservedEntities           `json:"observedEntities"`
	ConsistencyWarnings  []ConsistencyWarning       `json:"consistencyWarnings"`
	FileName             string                     `json:"fileName,omitempty"`
	PreviewURL           string                     `json:"previewUrl,omitempty"`
	VerifiedAt           string                     `json:"verifiedAt,omitempty"`
}

// HelperSource represents a verified web grounding source returned by /api/ask-helper.
type HelperSource struct {
	Title         string `json:"title"`
	URL           string `json:"url"`
	IsOfficialGov bool   `json:"isOfficialGov"`
}

// HelperMessage represents a single turn in the Quick Helper conversation history.
type HelperMessage struct {
	ID                    string         `json:"id"`
	Role                  HelperRole     `json:"role"`
	Text                  string         `json:"text"`
	Timestamp             string         `json:"timestamp"`
	Sources               []HelperSource `json:"sources,omitempty"`
	SearchSuggestionsHTML *string        `json:"searchSuggestionsHtml,omitempty"`
}

// OodValidationFileInput carries a base64-encoded upload for OOD pre-checks.
type OodValidationFileInput struct {
	FileData string `json:"fileData"`
	MimeType string `json:"mimeType"`
	FileName string `json:"fileName,omitempty"`
}

// OodValidationResult is returned by /api/validate-ood.
type OodValidationResult struct {
	IsAllowed            bool    `json:"isAllowed"`
	Confidence           float64 `json:"confidence"`
	DocumentTypeDetected string  `json:"documentTypeDetected"`
	WarningTitle         string  `json:"warningTitle"`
	WarningMessage       string  `json:"warningMessage"`
}

// ValidateOodRequest is the JSON payload accepted by POST /api/validate-ood.
type ValidateOodRequest struct {
	FileData string            `json:"fileData"`
	MimeType string            `json:"mimeType"`
	FileName string            `json:"fileName,omitempty"`
	Mode     OodValidationMode `json:"mode,omitempty"`
	Language LanguageCode      `json:"language,omitempty"`
}

// AnalyzeFormRequest is the JSON payload accepted by POST /api/analyze-form.
type AnalyzeFormRequest struct {
	Language LanguageCode `json:"language"`
	PresetID string       `json:"presetId,omitempty"`
	FileData string       `json:"fileData,omitempty"`
	MimeType string       `json:"mimeType,omitempty"`
	FileName string       `json:"fileName,omitempty"`
}

// VerifyDocumentRequest is the JSON payload accepted by POST /api/verify-document.
type VerifyDocumentRequest struct {
	Language             LanguageCode          `json:"language"`
	FormTitle            string                `json:"formTitle"`
	RequiredDocuments    []RequiredDocument    `json:"requiredDocuments"`
	TargetRequirementID  string                `json:"targetRequirementId,omitempty"`
	FileData             string                `json:"fileData"`
	MimeType             string                `json:"mimeType"`
	FileName             string                `json:"fileName,omitempty"`
	PreviousVerifiedDocs []PreviousVerifiedDoc `json:"previousVerifiedDocs,omitempty"`
}

// CompletedFormInput represents an optional completed form attached to /api/ask-helper.
type CompletedFormInput struct {
	FileData string `json:"fileData"`
	MimeType string `json:"mimeType"`
}

// AskHelperRequest is the JSON payload accepted by POST /api/ask-helper.
type AskHelperRequest struct {
	Question            string                                `json:"question"`
	Language            LanguageCode                          `json:"language"`
	FormContext         *FormAnalysis                         `json:"formContext"`
	Verifications       map[string]DocumentVerificationResult `json:"verifications,omitempty"`
	CompletedForm       *CompletedFormInput                   `json:"completedForm,omitempty"`
	CompletedFormReview *string                               `json:"completedFormReview,omitempty"`
	History             []HelperMessage                       `json:"history,omitempty"`
}

// AskHelperResponse is returned by POST /api/ask-helper.
// SearchSuggestionsHTML omits `omitempty` so absent values serialize as `null`, matching TS.
// ReviewSummary uses `omitempty` so it is only included when a completed form was reviewed.
type AskHelperResponse struct {
	Answer                string         `json:"answer"`
	Sources               []HelperSource `json:"sources"`
	SearchSuggestionsHTML *string        `json:"searchSuggestionsHtml"`
	ReviewSummary         string         `json:"reviewSummary,omitempty"`
}

// ErrorResponse matches the JSON error envelope returned by all Next.js API routes.
type ErrorResponse struct {
	Error string `json:"error"`
}
