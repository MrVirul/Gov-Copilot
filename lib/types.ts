export type LanguageCode = 'en' | 'si' | 'ta';

export interface FormFieldExplanation {
  fieldName: string;
  whatToWrite: string;
  commonMistake: string;
}

export interface RequiredDocument {
  id: string;
  docName: string;
  whyNeeded: string;
  isMandatory: boolean;
}

export interface FormAnalysis {
  formTitle: string;
  issuingDepartment: string;
  plainLanguageSummary: string;
  estimatedOfficeTime: string;
  fieldsExplained: FormFieldExplanation[];
  requiredDocuments: RequiredDocument[];
}

export type DocumentVerificationStatus =
  | 'VERIFIED'
  | 'NEEDS_ATTENTION'
  | 'WRONG_DOCUMENT';

export interface ObservedEntities {
  observedName?: string | null;
  observedAddress?: string | null;
  observedDate?: string | null;
}

export type ConsistencyField = 'NAME' | 'ADDRESS' | 'DATE';

export type ConsistencySeverity = 'HIGH' | 'MEDIUM';

export interface ConsistencyWarning {
  field: ConsistencyField;
  severity: ConsistencySeverity;
  conflictingDocName: string;
  currentValue: string;
  previousValue: string;
  explanation: string;
}

export interface PreviousVerifiedDoc {
  docName: string;
  observedName?: string | null;
  observedAddress?: string | null;
  observedDate?: string | null;
}

export interface DocumentVerificationResult {
  matchedRequirementId: string;
  status: DocumentVerificationStatus;
  feedback: string;
  observedEntities: ObservedEntities;
  consistencyWarnings: ConsistencyWarning[];
  fileName?: string;
  previewUrl?: string;
  verifiedAt?: string;
}

export interface HelperSource {
  title: string;
  url: string;
  isOfficialGov: boolean;
}

export interface HelperMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  sources?: HelperSource[];
  searchSuggestionsHtml?: string | null;
}

export interface FormPreset {
  id: 'passport-k35a' | 'nic-renewal' | 'grama-niladhari';
  code: string;
  title: string;
  department: string;
  shortDescription: string;
  localized: Record<
    LanguageCode,
    {
      title: string;
      department: string;
      shortDescription: string;
    }
  >;
  officialResourceUrl: string;
  officialResourceType: 'form' | 'guidance';
  typicalFeeNote: string;
  promptContext: string;
  suggestedQuestions: Record<LanguageCode, string[]>;
}

export interface ToastItem {
  id: string;
  type: 'error' | 'success' | 'info';
  title: string;
  message: string;
}

export type OodValidationMode = 'GOV_FORM' | 'SUPPORTING_DOC';

export interface OodValidationFileInput {
  fileData: string;
  mimeType: string;
  fileName?: string;
}

export interface OodValidationResult {
  isAllowed: boolean;
  confidence: number;
  documentTypeDetected: string;
  warningTitle: string;
  warningMessage: string;
}
