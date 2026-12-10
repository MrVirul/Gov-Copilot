'use client';

import { useCallback, useRef, useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  MessageSquareText,
  ShieldCheck,
} from 'lucide-react';
import { motion } from 'motion/react';
import Header from './Header';
import StepUpload from './StepUpload';
import StepBreakdown from './StepBreakdown';
import StepVerification from './StepVerification';
import ChecklistPrintModal from './ChecklistPrintModal';
import HelperDrawer from './HelperDrawer';
import ToastStack from './ToastStack';
import { UI_COPY } from '@/lib/presets';
import type { EncodedFile } from '@/lib/sample-docs';
import type {
  DocumentVerificationResult,
  FormAnalysis,
  FormPreset,
  HelperMessage,
  LanguageCode,
  ToastItem,
} from '@/lib/types';

export default function RajaSevaApp() {
  const [language, setLanguage] = useState<LanguageCode>('en');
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

  const [isChecklistOpen, setIsChecklistOpen] = useState(false);
  const [isHelperOpen, setIsHelperOpen] = useState(false);
  const [helperMessages, setHelperMessages] = useState<HelperMessage[]>([]);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const step2Ref = useRef<HTMLDivElement | null>(null);
  const step3Ref = useRef<HTMLDivElement | null>(null);

  const copy = UI_COPY[language];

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

  const runFormAnalysis = useCallback(
    async (opts: {
      lang: LanguageCode;
      presetId?: FormPreset['id'];
      file?: EncodedFile | null;
      preserveVerifications?: boolean;
    }) => {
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
          body: JSON.stringify({
            language: opts.lang,
            presetId: opts.presetId,
            fileData: opts.file?.base64Data,
            mimeType: opts.file?.mimeType,
            fileName: opts.file?.fileName,
          }),
        });

        const data = (await res.json()) as FormAnalysis & { error?: string };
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
            'Form breakdown ready',
            `Analyzed ${data.formTitle} with ${data.requiredDocuments.length} required documents.`
          );
        }
      } catch (err) {
        pushToast(
          'error',
          'Analysis failed',
          err instanceof Error ? err.message : 'Unexpected error occurred.'
        );
      } finally {
        setIsAnalyzing(false);
        setIsReanalyzingLanguage(false);
      }
    },
    [pushToast]
  );

  const handleAnalyzePreset = async (preset: FormPreset) => {
    setActivePresetId(preset.id);
    setUploadedForm(null);
    await runFormAnalysis({ lang: language, presetId: preset.id });
  };

  const handleAnalyzeUploaded = async () => {
    if (!uploadedForm) return;
    setActivePresetId(null);
    await runFormAnalysis({ lang: language, file: uploadedForm });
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

  const handleVerifyFile = async (
    file: EncodedFile,
    targetRequirementId?: string
  ) => {
    if (!analysis) return;
    setVerifyingTargetId(targetRequirementId ?? '__auto__');
    setUnmatchedAlert(null);

    try {
      const res = await fetch('/api/verify-document', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language,
          formTitle: analysis.formTitle,
          requiredDocuments: analysis.requiredDocuments,
          targetRequirementId,
          fileData: file.base64Data,
          mimeType: file.mimeType,
          fileName: file.fileName,
        }),
      });

      const data = (await res.json()) as DocumentVerificationResult & {
        error?: string;
      };

      if (!res.ok || !data.status) {
        throw new Error(
          data.error || 'Could not verify this document right now.'
        );
      }

      const enriched: DocumentVerificationResult = {
        ...data,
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
            ? `Verified: ${matchedDoc.docName}`
            : data.status === 'NEEDS_ATTENTION'
              ? `Needs attention: ${matchedDoc.docName}`
              : `Document mismatch: ${matchedDoc.docName}`,
          data.feedback
        );
      } else if (targetRequirementId) {
        setVerifications((prev) => ({
          ...prev,
          [targetRequirementId]: enriched,
        }));
        pushToast('error', 'Wrong document uploaded', data.feedback);
      } else {
        setUnmatchedAlert(enriched);
        pushToast('error', 'Document did not match checklist', data.feedback);
      }
    } catch (err) {
      pushToast(
        'error',
        'Document check failed',
        err instanceof Error ? err.message : 'Please try uploading again.'
      );
    } finally {
      setVerifyingTargetId(null);
    }
  };

  const handleRemoveVerification = (requirementId: string) => {
    setVerifications((prev) => {
      const next = { ...prev };
      delete next[requirementId];
      return next;
    });
  };

  const currentStep = !analysis
    ? 1
    : Object.keys(verifications).length > 0
      ? 3
      : 2;

  return (
    <div id="top" className="min-h-screen flex flex-col bg-[#F8FAFC]">
      <Header
        language={language}
        onLanguageChange={(lang) => void handleLanguageChange(lang)}
        onOpenHelper={() => setIsHelperOpen(true)}
        isReanalyzingLanguage={isReanalyzingLanguage}
      />

      {/* Civic Trust & 3-Step Workflow Strip */}
      <div className="no-print bg-white border-b border-slate-200">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Privacy-First Guarantee (clean unboxed civic notice) */}
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <ShieldCheck
              className="w-4 h-4 text-emerald-700 shrink-0"
              aria-hidden="true"
            />
            <span>{copy.privacyNotice}</span>
          </div>

          {/* 3-Step Guided Progress Indicator */}
          <ol className="flex items-center gap-3 sm:gap-5 text-xs overflow-x-auto">
            <li>
              <button
                type="button"
                onClick={handleSwitchForm}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  currentStep === 1
                    ? 'font-semibold text-[#0F2942]'
                    : 'text-emerald-700 font-medium hover:text-[#0F2942]'
                }`}
              >
                {analysis && (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>{copy.step1Label}</span>
              </button>
            </li>
            <li className="text-slate-300" aria-hidden="true">
              /
            </li>
            <li>
              <button
                type="button"
                disabled={!analysis}
                onClick={() =>
                  step2Ref.current?.scrollIntoView({ behavior: 'smooth' })
                }
                className={`whitespace-nowrap transition-colors ${
                  !analysis
                    ? 'text-slate-400 cursor-not-allowed'
                    : currentStep >= 2
                      ? 'font-semibold text-[#0F2942] cursor-pointer'
                      : 'text-slate-600 cursor-pointer'
                }`}
              >
                {copy.step2Label}
              </button>
            </li>
            <li className="text-slate-300" aria-hidden="true">
              /
            </li>
            <li>
              <button
                type="button"
                disabled={!analysis}
                onClick={() =>
                  step3Ref.current?.scrollIntoView({ behavior: 'smooth' })
                }
                className={`whitespace-nowrap transition-colors ${
                  !analysis
                    ? 'text-slate-400 cursor-not-allowed'
                    : currentStep === 3
                      ? 'font-semibold text-[#D97706] cursor-pointer'
                      : 'text-slate-600 hover:text-[#0F2942] cursor-pointer'
                }`}
              >
                {copy.step3Label}
              </button>
            </li>
          </ol>
        </div>
      </div>

      {/* Main Content Area */}
      <main className="no-print flex-1 max-w-[1200px] w-full mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-10">
        {!analysis ? (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
          >
            <StepUpload
              language={language}
              isAnalyzing={isAnalyzing}
              activePresetId={activePresetId}
              uploadedForm={uploadedForm}
              onSelectFile={setUploadedForm}
              onAnalyzeUploaded={() => void handleAnalyzeUploaded()}
              onAnalyzePreset={(preset) => void handleAnalyzePreset(preset)}
              onNotifyError={(title, msg) => pushToast('error', title, msg)}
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
              <div className="flex items-center gap-2.5 px-4 py-3 rounded-lg bg-amber-50 border border-amber-200 text-xs font-medium text-amber-900">
                <Loader2 className="w-4 h-4 animate-spin text-[#D97706]" />
                <span>Translating form breakdown into your selected language…</span>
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
                analysis={analysis}
                language={language}
                verifications={verifications}
                unmatchedAlert={unmatchedAlert}
                verifyingTargetId={verifyingTargetId}
                onVerifyFile={handleVerifyFile}
                onRemoveVerification={handleRemoveVerification}
                onDismissUnmatched={() => setUnmatchedAlert(null)}
                onOpenChecklistModal={() => setIsChecklistOpen(true)}
                onNotifyError={(title, msg) => pushToast('error', title, msg)}
              />
            </div>

            {/* Compact Contextual Helper Prompt Bar */}
            <div className="bg-[#0F2942] text-white rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h3 className="text-base font-semibold">
                  Still unsure about a signature, stamp, or special case?
                </h3>
                <p className="text-xs sm:text-sm text-slate-300">
                  Ask RajaSeva in Singlish, Sinhala, Tamil, or English by typing or using your microphone.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsHelperOpen(true)}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#D97706] hover:bg-[#B45309] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <MessageSquareText className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{copy.askHelper}</span>
              </button>
            </div>
          </motion.div>
        )}
      </main>

      {/* Quiet Institutional Footer */}
      <footer className="no-print border-t border-slate-200 bg-white mt-auto">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-slate-500">
          <p>
            RajaSeva — Sri Lankan GovForm Copilot · Civic-tech guidance tool (verify official fees with the relevant department).
          </p>
          <p>Zero server storage · In-memory processing only</p>
        </div>
      </footer>

      {/* Printable Office Visit Checklist Modal */}
      {analysis && (
        <ChecklistPrintModal
          isOpen={isChecklistOpen}
          onClose={() => setIsChecklistOpen(false)}
          analysis={analysis}
          verifications={verifications}
        />
      )}

      {/* Quick Voice & Text Helper Drawer */}
      <HelperDrawer
        isOpen={isHelperOpen}
        onClose={() => setIsHelperOpen(false)}
        language={language}
        analysis={analysis}
        activePresetId={activePresetId}
        verifications={verifications}
        messages={helperMessages}
        onAddMessage={(msg) => setHelperMessages((prev) => [...prev, msg])}
        onNotifyError={(title, msg) => pushToast('error', title, msg)}
      />

      {/* Toast Notifications */}
      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
