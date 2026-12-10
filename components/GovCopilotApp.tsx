'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, MessageSquareText } from 'lucide-react';
import { motion } from 'motion/react';
import Header from './Header';
import StepUpload from './StepUpload';
import StepBreakdown from './StepBreakdown';
import StepVerification, { computeReadinessScore } from './StepVerification';
import ProgressRail from './ProgressRail';
import MobileActionBar from './MobileActionBar';
import ChecklistPrintModal from './ChecklistPrintModal';
import HelperDrawer from './HelperDrawer';
import OodWarningModal from './OodWarningModal';
import ToastStack from './ToastStack';
import { UI_COPY } from '@/lib/presets';
import { fmt } from '@/lib/ui-copy-extra';
import type { EncodedFile } from '@/lib/sample-docs';
import type {
  DocumentVerificationResult,
  FormAnalysis,
  FormPreset,
  HelperMessage,
  LanguageCode,
  OodValidationMode,
  OodValidationResult,
  PreviousVerifiedDoc,
  ToastItem,
} from '@/lib/types';

const OOD_CONFIDENCE_THRESHOLD = 0.6;

interface PendingOodWarning {
  result: OodValidationResult;
  mode: OodValidationMode;
  file: EncodedFile;
  targetRequirementId?: string;
}

export default function GovCopilotApp() {
  const [language, setLanguage] = useState<LanguageCode>('en');

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
  const [uploadedForm, setUploadedForm] = useState<EncodedFile | null>(null);
  const [activePresetId, setActivePresetId] = useState<FormPreset['id'] | null>(
    null
  );
  const [analysis, setAnalysis] = useState<FormAnalysis | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isReanalyzingLanguage, setIsReanalyzingLanguage] = useState(false);

  const [verifications, setVerifications] = useState<
    Record<string, DocumentVerificationResult>
  >({});
  const [unmatchedAlert, setUnmatchedAlert] =
    useState<DocumentVerificationResult | null>(null);
  const [verifyingTargetId, setVerifyingTargetId] = useState<string | null>(
    null
  );
  const [isValidatingOodForm, setIsValidatingOodForm] = useState(false);
  const [oodValidatingTargetId, setOodValidatingTargetId] = useState<
    string | null
  >(null);
  const [oodWarning, setOodWarning] = useState<PendingOodWarning | null>(null);

  const [isChecklistOpen, setIsChecklistOpen] = useState(false);
  const [isHelperOpen, setIsHelperOpen] = useState(false);
  const [helperMessages, setHelperMessages] = useState<HelperMessage[]>([]);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [sessionVersion, setSessionVersion] = useState(0);
  const sessionGenerationRef = useRef(0);
  const sessionAbortControllerRef = useRef(new AbortController());

  const step2Ref = useRef<HTMLDivElement | null>(null);
  const step3Ref = useRef<HTMLDivElement | null>(null);

  const copy = UI_COPY[language];

  useEffect(() => {
    return () => sessionAbortControllerRef.current.abort();
  }, []);

  const pushToast = useCallback(
    (type: ToastItem['type'], title: string, message: string) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-2), { id, type, title, message }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 5500);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const handleWipeSessionData = () => {
    const nextSessionVersion = sessionGenerationRef.current + 1;
    sessionGenerationRef.current = nextSessionVersion;
    sessionAbortControllerRef.current.abort();
    sessionAbortControllerRef.current = new AbortController();
    setSessionVersion(nextSessionVersion);

    setUploadedForm(null);
    setActivePresetId(null);
    setAnalysis(null);
    setIsAnalyzing(false);
    setIsReanalyzingLanguage(false);
    setVerifications({});
    setUnmatchedAlert(null);
    setVerifyingTargetId(null);
    setIsValidatingOodForm(false);
    setOodValidatingTargetId(null);
    setOodWarning(null);
    setIsChecklistOpen(false);
    setIsHelperOpen(false);
    setHelperMessages([]);
    setToasts([]);
  };

  const runFormAnalysis = useCallback(
    async (opts: {
      lang: LanguageCode;
      presetId?: FormPreset['id'];
      file?: EncodedFile | null;
      preserveVerifications?: boolean;
    }) => {
      const sessionVersionAtStart = sessionGenerationRef.current;
      const signal = sessionAbortControllerRef.current.signal;
      const isRetranslate = Boolean(opts.preserveVerifications);
      if (isRetranslate) {
        setIsReanalyzingLanguage(true);
      } else {
        setIsAnalyzing(true);
      }

      try {
        const res = await fetch('/api/analyze-form', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal,
          body: JSON.stringify({
            language: opts.lang,
            presetId: opts.presetId,
            fileData: opts.file?.base64Data,
            mimeType: opts.file?.mimeType,
            fileName: opts.file?.fileName,
          }),
        });

        const data = (await res.json()) as FormAnalysis & { error?: string };
        if (sessionVersionAtStart !== sessionGenerationRef.current) return;
        if (!res.ok || !data.formTitle) {
          throw new Error(
            data.error || 'Could not analyze the form right now. Please try again.'
          );
        }

        setAnalysis(data);
        if (!opts.preserveVerifications) {
          setVerifications({});
          setUnmatchedAlert(null);
          setHelperMessages([]);
        }

        if (!isRetranslate) {
          pushToast(
            'success',
            UI_COPY[opts.lang].toastFormReady,
            fmt(UI_COPY[opts.lang].toastFormReadyMsg, { title: data.formTitle, n: data.requiredDocuments.length })
          );
        }
      } catch (err) {
        if (signal.aborted || sessionVersionAtStart !== sessionGenerationRef.current) {
          return;
        }
        pushToast(
          'error',
          UI_COPY[opts.lang].toastAnalysisFailed,
          err instanceof Error ? err.message : 'Unexpected error occurred.'
        );
      } finally {
        if (sessionVersionAtStart === sessionGenerationRef.current) {
          setIsAnalyzing(false);
          setIsReanalyzingLanguage(false);
        }
      }
    },
    [pushToast]
  );

  const runOodValidation = useCallback(
    async (
      file: EncodedFile,
      mode: OodValidationMode
    ): Promise<OodValidationResult> => {
      const res = await fetch('/api/validate-ood', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: sessionAbortControllerRef.current.signal,
        body: JSON.stringify({
          fileData: file.base64Data,
          mimeType: file.mimeType,
          fileName: file.fileName,
          mode,
          language,
        }),
      });

      const data = (await res.json()) as OodValidationResult & {
        error?: string;
      };
      if (!res.ok || typeof data.isAllowed !== 'boolean') {
        throw new Error(
          data.error ||
            'Could not verify document relevance right now. Please try again.'
        );
      }

      return data;
    },
    [language]
  );

  const validateAndAnalyzeUploadedForm = useCallback(
    async (file: EncodedFile) => {
      const sessionVersionAtStart = sessionGenerationRef.current;
      setActivePresetId(null);
      setIsValidatingOodForm(true);

      let oodResult: OodValidationResult | null = null;
      try {
        oodResult = await runOodValidation(file, 'GOV_FORM');
      } catch (err) {
        if (sessionVersionAtStart !== sessionGenerationRef.current) return;
        const msg = err instanceof Error ? err.message : '';
        if (msg.toLowerCase().includes('rate limit') || msg.includes('429')) {
          // Fail open on rate-limit spikes so citizens are never blocked by the pre-check
          await runFormAnalysis({ lang: language, file });
          return;
        }
        pushToast(
          'error',
          'Document validation failed',
          msg ||
            'Network error while verifying document relevance. Please try again.'
        );
        return;
      } finally {
        if (sessionVersionAtStart === sessionGenerationRef.current) {
          setIsValidatingOodForm(false);
        }
      }

      if (sessionVersionAtStart !== sessionGenerationRef.current) return;
      if (
        oodResult.isAllowed &&
        oodResult.confidence >= OOD_CONFIDENCE_THRESHOLD
      ) {
        await runFormAnalysis({ lang: language, file });
      } else {
        setOodWarning({
          result: oodResult,
          mode: 'GOV_FORM',
          file,
        });
      }
    },
    [language, pushToast, runFormAnalysis, runOodValidation]
  );

  const handleAnalyzePreset = async (preset: FormPreset) => {
    setActivePresetId(preset.id);
    setUploadedForm(null);
    await runFormAnalysis({ lang: language, presetId: preset.id });
  };

  const handleSelectFormFile = (file: EncodedFile | null) => {
    setUploadedForm(file);
    if (file) {
      void validateAndAnalyzeUploadedForm(file);
    }
  };

  const handleAnalyzeUploaded = async () => {
    if (!uploadedForm) return;
    await validateAndAnalyzeUploadedForm(uploadedForm);
  };

  const handleLanguageChange = async (nextLang: LanguageCode) => {
    if (nextLang === language) return;
    setLanguage(nextLang);

    // If a form is already analyzed, refresh the breakdown in the newly chosen language
    if (analysis && (activePresetId || uploadedForm)) {
      await runFormAnalysis({
        lang: nextLang,
        presetId: activePresetId ?? undefined,
        file: uploadedForm,
        preserveVerifications: true,
      });
    }
  };

  const handleSwitchForm = () => {
    setAnalysis(null);
    setActivePresetId(null);
    setUploadedForm(null);
    setVerifications({});
    setUnmatchedAlert(null);
    setHelperMessages([]);
  };

  const executeVerifyFile = async (
    file: EncodedFile,
    targetRequirementId?: string
  ) => {
    if (!analysis) return;
    const sessionVersionAtStart = sessionGenerationRef.current;
    const signal = sessionAbortControllerRef.current.signal;
    setVerifyingTargetId(targetRequirementId ?? '__auto__');
    setUnmatchedAlert(null);

    try {
      const previousVerifiedDocs: PreviousVerifiedDoc[] = Object.entries(
        verifications
      )
        .filter(
          ([reqId, v]) =>
            reqId !== targetRequirementId &&
            v.status !== 'WRONG_DOCUMENT' &&
            v.observedEntities &&
            (v.observedEntities.observedName ||
              v.observedEntities.observedAddress ||
              v.observedEntities.observedDate)
        )
        .map(([reqId, v]) => {
          const reqDoc = analysis.requiredDocuments.find((d) => d.id === reqId);
          return {
            docName: reqDoc?.docName ?? v.fileName ?? reqId,
            observedName: v.observedEntities?.observedName ?? null,
            observedAddress: v.observedEntities?.observedAddress ?? null,
            observedDate: v.observedEntities?.observedDate ?? null,
          };
        });

      const res = await fetch('/api/verify-document', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal,
        body: JSON.stringify({
          language,
          formTitle: analysis.formTitle,
          requiredDocuments: analysis.requiredDocuments,
          targetRequirementId,
          fileData: file.base64Data,
          mimeType: file.mimeType,
          fileName: file.fileName,
          previousVerifiedDocs,
        }),
      });

      const data = (await res.json()) as DocumentVerificationResult & {
        error?: string;
      };

      if (sessionVersionAtStart !== sessionGenerationRef.current) return;
      if (!res.ok || !data.status) {
        throw new Error(
          data.error || 'Could not verify this document right now.'
        );
      }

      const enriched: DocumentVerificationResult = {
        ...data,
        observedEntities: data.observedEntities ?? {
          observedName: null,
          observedAddress: null,
          observedDate: null,
        },
        consistencyWarnings: Array.isArray(data.consistencyWarnings)
          ? data.consistencyWarnings
          : [],
        fileName: file.fileName,
        previewUrl: file.previewUrl,
        verifiedAt: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
      };

      const matchedDoc = analysis.requiredDocuments.find(
        (d) => d.id === data.matchedRequirementId
      );

      if (matchedDoc) {
        setVerifications((prev) => ({
          ...prev,
          [matchedDoc.id]: enriched,
        }));
        pushToast(
          data.status === 'VERIFIED'
            ? 'success'
            : data.status === 'NEEDS_ATTENTION'
              ? 'info'
              : 'error',
          data.status === 'VERIFIED'
            ? fmt(copy.toastVerified, { name: matchedDoc.docName })
            : data.status === 'NEEDS_ATTENTION'
              ? fmt(copy.toastAttention, { name: matchedDoc.docName })
              : fmt(copy.toastMismatch, { name: matchedDoc.docName }),
          data.feedback
        );
      } else if (targetRequirementId) {
        setVerifications((prev) => ({
          ...prev,
          [targetRequirementId]: enriched,
        }));
        pushToast('error', copy.toastWrongUpload, data.feedback);
      } else {
        setUnmatchedAlert(enriched);
        pushToast('error', copy.toastNoMatch, data.feedback);
      }
    } catch (err) {
      if (signal.aborted || sessionVersionAtStart !== sessionGenerationRef.current) {
        return;
      }
      pushToast(
        'error',
        copy.toastCheckFailed,
        err instanceof Error ? err.message : 'Please try uploading again.'
      );
    } finally {
      if (sessionVersionAtStart === sessionGenerationRef.current) {
        setVerifyingTargetId(null);
      }
    }
  };

  const handleVerifyFile = async (
    file: EncodedFile,
    targetRequirementId?: string
  ) => {
    if (!analysis) return;
    const sessionVersionAtStart = sessionGenerationRef.current;
    setOodValidatingTargetId(targetRequirementId ?? '__auto__');
    setUnmatchedAlert(null);

    let oodResult: OodValidationResult | null = null;
    try {
      oodResult = await runOodValidation(file, 'SUPPORTING_DOC');
    } catch (err) {
      if (sessionVersionAtStart !== sessionGenerationRef.current) return;
      const msg = err instanceof Error ? err.message : '';
      if (msg.toLowerCase().includes('rate limit') || msg.includes('429')) {
        // Fail open on rate-limit spikes so document verification continues smoothly
        await executeVerifyFile(file, targetRequirementId);
        return;
      }
      pushToast(
        'error',
        'Document validation failed',
        msg ||
          'Network error while verifying document relevance. Please try again.'
      );
      return;
    } finally {
      if (sessionVersionAtStart === sessionGenerationRef.current) {
        setOodValidatingTargetId(null);
      }
    }

    if (sessionVersionAtStart !== sessionGenerationRef.current) return;
    if (
      oodResult.isAllowed &&
      oodResult.confidence >= OOD_CONFIDENCE_THRESHOLD
    ) {
      await executeVerifyFile(file, targetRequirementId);
    } else {
      setOodWarning({
        result: oodResult,
        mode: 'SUPPORTING_DOC',
        file,
        targetRequirementId,
      });
    }
  };

  const handleOodUploadGovernmentDoc = () => {
    if (oodWarning?.mode === 'GOV_FORM') {
      setUploadedForm(null);
    }
    setOodWarning(null);
  };

  const handleOodAnalyzeAnyway = () => {
    if (!oodWarning) return;
    const pending = oodWarning;
    setOodWarning(null);

    if (pending.mode === 'GOV_FORM') {
      void runFormAnalysis({ lang: language, file: pending.file });
    } else {
      void executeVerifyFile(pending.file, pending.targetRequirementId);
    }
  };

  const handleRemoveVerification = (requirementId: string) => {
    setVerifications((prev) => {
      const next = { ...prev };
      delete next[requirementId];
      return next;
    });
  };

  const readiness = useMemo(
    () => (analysis ? computeReadinessScore(analysis, verifications) : null),
    [analysis, verifications]
  );

  const currentStep: 1 | 2 | 3 = !analysis
    ? 1
    : Object.keys(verifications).length > 0
      ? 3
      : 2;

  return (
    <div id="top" className="min-h-screen flex flex-col bg-canvas">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[70] focus:px-4 focus:py-2.5 focus:rounded-full focus:bg-accent focus:text-white focus:font-semibold focus:shadow-elevated"
      >
        {copy.skipToContent}
      </a>
      <Header
        language={language}
        onLanguageChange={(lang) => void handleLanguageChange(lang)}
        onOpenHelper={() => setIsHelperOpen(true)}
        onWipeSessionData={handleWipeSessionData}
        isReanalyzingLanguage={isReanalyzingLanguage}
      />

      <ProgressRail
        language={language}
        hasAnalysis={Boolean(analysis)}
        currentStep={currentStep}
        readinessScore={readiness?.score ?? null}
        onGoStep1={handleSwitchForm}
        onGoStep2={() => step2Ref.current?.scrollIntoView({ behavior: 'smooth' })}
        onGoStep3={() => step3Ref.current?.scrollIntoView({ behavior: 'smooth' })}
      />

      {/* Main Content Area */}
      <main id="main-content" tabIndex={-1} className="focus:outline-none no-print flex-1 max-w-[1200px] w-full mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-10 pb-28 md:pb-10">
        {!analysis ? (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
          >
            <StepUpload
              key={sessionVersion}
              language={language}
              isAnalyzing={isAnalyzing}
              isValidatingOod={isValidatingOodForm}
              activePresetId={activePresetId}
              uploadedForm={uploadedForm}
              onSelectFile={(file) => {
                if (sessionGenerationRef.current === sessionVersion) {
                  handleSelectFormFile(file);
                }
              }}
              onAnalyzeUploaded={() => {
                if (sessionGenerationRef.current === sessionVersion) {
                  void handleAnalyzeUploaded();
                }
              }}
              onAnalyzePreset={(preset) => {
                if (sessionGenerationRef.current === sessionVersion) {
                  void handleAnalyzePreset(preset);
                }
              }}
              onNotifyError={(title, msg) => {
                if (sessionGenerationRef.current === sessionVersion) {
                  pushToast('error', title, msg);
                }
              }}
            />
          </motion.div>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22 }}
            className="space-y-10"
          >
            {isReanalyzingLanguage && (
              <div className="flex items-center gap-2.5 px-4 py-3 rounded-[3px] bg-[#e6f3fa] border border-[#0178ba]/30 text-xs font-medium text-[#015989]">
                <Loader2 className="w-4 h-4 animate-spin text-[#0178ba]" />
                <span>{copy.retranslating}</span>
              </div>
            )}

            <div ref={step2Ref} className="scroll-mt-24">
              <StepBreakdown
                analysis={analysis}
                language={language}
                isReanalyzing={isReanalyzingLanguage}
                onSwitchForm={handleSwitchForm}
              />
            </div>

            <div ref={step3Ref} className="scroll-mt-24">
              <StepVerification
                key={sessionVersion}
                analysis={analysis}
                language={language}
                verifications={verifications}
                unmatchedAlert={unmatchedAlert}
                verifyingTargetId={verifyingTargetId}
                oodValidatingTargetId={oodValidatingTargetId}
                onVerifyFile={(file, targetRequirementId) =>
                  sessionGenerationRef.current === sessionVersion
                    ? handleVerifyFile(file, targetRequirementId)
                    : Promise.resolve()
                }
                onRemoveVerification={(requirementId) => {
                  if (sessionGenerationRef.current === sessionVersion) {
                    handleRemoveVerification(requirementId);
                  }
                }}
                onDismissUnmatched={() => {
                  if (sessionGenerationRef.current === sessionVersion) {
                    setUnmatchedAlert(null);
                  }
                }}
                onOpenChecklistModal={() => {
                  if (sessionGenerationRef.current === sessionVersion) {
                    setIsChecklistOpen(true);
                  }
                }}
                onNotifyError={(title, msg) => {
                  if (sessionGenerationRef.current === sessionVersion) {
                    pushToast('error', title, msg);
                  }
                }}
              />
            </div>

            {/* Compact Contextual Helper Prompt Bar */}
            <div className="bg-[#0178ba] text-white rounded-[3px] p-5 sm:p-6 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-[#015989]">
              <div className="space-y-1">
                <h3 className="text-base sm:text-lg font-bold tracking-tight">
                  {copy.helperCtaTitle}
                </h3>
                <p className="text-xs sm:text-sm text-white/90">
                  {copy.helperCtaSub}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsHelperOpen(true)}
                className="inline-flex items-center justify-center gap-2 min-h-10 px-5 text-sm font-semibold text-[#015989] bg-white hover:bg-[#e6f3fa] rounded-[3px] transition whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <MessageSquareText className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{copy.askHelper}</span>
              </button>
            </div>
          </motion.div>
        )}
      </main>

      {/* Official GOV.LK Two-Tier Institutional Footer (#015989 + #033f61) */}
      <footer className="no-print mt-auto border-t-[3px] border-[#FF6B35]">
        <div className="bg-[#015989] text-white">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 sm:py-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            <div className="space-y-2.5">
              <h3 className="font-display text-lg font-bold uppercase tracking-wide text-white">
                SRI LANKA
              </h3>
              <ul className="space-y-2 text-sm text-white/90">
                <li>
                  <a
                    href="https://www.gov.lk/sri-lanka/country-overview"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#7accfc] hover:underline"
                  >
                    Country Overview
                  </a>
                </li>
                <li>
                  <a
                    href="https://www.gov.lk/sri-lanka/government"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#7accfc] hover:underline"
                  >
                    Government
                  </a>
                </li>
                <li>
                  <a
                    href="https://www.gov.lk/sri-lanka/constitution"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#7accfc] hover:underline"
                  >
                    Constitution
                  </a>
                </li>
                <li>
                  <a
                    href="https://www.gov.lk/sri-lanka/maps-of-sri-lanka"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#7accfc] hover:underline"
                  >
                    Maps of Sri Lanka
                  </a>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <h3 className="font-display text-lg font-bold uppercase tracking-wide text-white">
                GOV WEB DIRECTORY
              </h3>
              <ul className="space-y-2 text-sm text-white/90">
                <li>
                  <a
                    href="https://www.gov.lk/webdirectory/ministry"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#7accfc] hover:underline"
                  >
                    Ministry Websites
                  </a>
                </li>
                <li>
                  <a
                    href="https://www.gov.lk/webdirectory/departments"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#7accfc] hover:underline"
                  >
                    Departments Websites
                  </a>
                </li>
                <li>
                  <a
                    href="https://www.gov.lk/webdirectory/provincialcouncils"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#7accfc] hover:underline"
                  >
                    Provincial Councils
                  </a>
                </li>
                <li>
                  <a
                    href="https://www.gov.lk/webdirectory/localauthority"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#7accfc] hover:underline"
                  >
                    Local Authorities
                  </a>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <h3 className="font-display text-lg font-bold uppercase tracking-wide text-white">
                IMPORTANT LINKS
              </h3>
              <ul className="space-y-2 text-sm text-white/90">
                <li>
                  <a
                    href="https://www.presidentsoffice.gov.lk/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#7accfc] hover:underline"
                  >
                    Presidential Secretariat
                  </a>
                </li>
                <li>
                  <a
                    href="https://www.pmoffice.gov.lk/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#7accfc] hover:underline"
                  >
                    Prime Minister&apos;s Office
                  </a>
                </li>
                <li>
                  <a
                    href="https://www.parliament.lk/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#7accfc] hover:underline"
                  >
                    Parliament
                  </a>
                </li>
                <li>
                  <a
                    href="https://www.gic.gov.lk/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#7accfc] hover:underline"
                  >
                    GIC - 1919
                  </a>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <h3 className="font-display text-lg font-bold uppercase tracking-wide text-white">
                GOV-COPILOT
              </h3>
              <p className="text-xs leading-relaxed text-white/90">
                {copy.footerNote}
              </p>
              <p className="inline-block font-mono text-[11px] px-2.5 py-1 rounded-[3px] bg-[#033f61] text-[#7accfc] border border-white/15">
                {copy.footerStorage}
              </p>
            </div>
          </div>
        </div>

        {/* Bottom Copyright Strip (#033f61) */}
        <div className="bg-[#033f61] text-white">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-white/90">
            <span>Gov-Copilot · Sri Lankan Government Form Assistant</span>
            <a
              href="#top"
              className="text-[#7accfc] hover:text-white font-semibold hover:underline"
            >
              Back To Top ↑
            </a>
          </div>
        </div>
      </footer>

      {/* Printable Office Visit Checklist Modal */}
      {analysis && (
        <ChecklistPrintModal
          isOpen={isChecklistOpen}
          language={language}
          onClose={() => setIsChecklistOpen(false)}
          analysis={analysis}
          verifications={verifications}
        />
      )}

      {/* Quick Voice & Text Helper Drawer */}
      <HelperDrawer
        key={sessionVersion}
        isOpen={isHelperOpen}
        onClose={() => setIsHelperOpen(false)}
        language={language}
        sessionSignal={sessionAbortControllerRef.current.signal}
        analysis={analysis}
        activePresetId={activePresetId}
        verifications={verifications}
        messages={helperMessages}
        onAddMessage={(msg) => {
          if (sessionGenerationRef.current === sessionVersion) {
            setHelperMessages((prev) => [...prev, msg]);
          }
        }}
        onNotifyError={(title, msg) => {
          if (sessionGenerationRef.current === sessionVersion) {
            pushToast('error', title, msg);
          }
        }}
      />

      {/* OOD Document Validation Warning Modal */}
      <OodWarningModal
        isOpen={oodWarning !== null}
        result={oodWarning?.result ?? null}
        fileName={oodWarning?.file.fileName}
        onUploadGovernmentDoc={handleOodUploadGovernmentDoc}
        onAnalyzeAnyway={handleOodAnalyzeAnyway}
      />

      {analysis && readiness && (
        <MobileActionBar
          language={language}
          readinessScore={readiness.score}
          onOpenChecklist={() => setIsChecklistOpen(true)}
          onOpenHelper={() => setIsHelperOpen(true)}
          onGoVerify={() =>
            step3Ref.current?.scrollIntoView({ behavior: 'smooth' })
          }
        />
      )}

      {/* Toast Notifications */}
      <ToastStack
        toasts={toasts}
        onDismiss={dismissToast}
        dismissLabel={copy.dismissLabel}
      />
    </div>
  );
}
