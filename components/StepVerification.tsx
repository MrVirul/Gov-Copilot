'use client';

import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  CircleDashed,
  FileImage,
  Loader2,
  Printer,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { UI_COPY } from '@/lib/presets';
import {
  encodeUploadedFile,
  generateSampleDocumentImage,
  type EncodedFile,
} from '@/lib/sample-docs';
import type {
  DocumentVerificationResult,
  FormAnalysis,
  LanguageCode,
} from '@/lib/types';

interface StepVerificationProps {
  analysis: FormAnalysis;
  language: LanguageCode;
  verifications: Record<string, DocumentVerificationResult>;
  unmatchedAlert: DocumentVerificationResult | null;
  verifyingTargetId: string | null;
  oodValidatingTargetId: string | null;
  onVerifyFile: (file: EncodedFile, targetRequirementId?: string) => Promise<void>;
  onRemoveVerification: (requirementId: string) => void;
  onDismissUnmatched: () => void;
  onOpenChecklistModal: () => void;
  onNotifyError: (title: string, message: string) => void;
}

export function computeReadinessScore(
  analysis: FormAnalysis,
  verifications: Record<string, DocumentVerificationResult>
): {
  score: number;
  verifiedMandatory: number;
  totalMandatory: number;
  verifiedTotal: number;
  totalDocs: number;
} {
  const mandatoryDocs = analysis.requiredDocuments.filter((d) => d.isMandatory);
  const scoringDocs =
    mandatoryDocs.length > 0 ? mandatoryDocs : analysis.requiredDocuments;

  let points = 0;
  let verifiedMandatory = 0;
  let verifiedTotal = 0;

  for (const doc of analysis.requiredDocuments) {
    const v = verifications[doc.id];
    if (v?.status === 'VERIFIED') {
      verifiedTotal += 1;
      if (doc.isMandatory) verifiedMandatory += 1;
    }
  }

  for (const doc of scoringDocs) {
    const v = verifications[doc.id];
    if (v?.status === 'VERIFIED') {
      points += 1;
    } else if (v?.status === 'NEEDS_ATTENTION') {
      points += 0.4;
    }
  }

  const score =
    scoringDocs.length > 0 ? Math.round((points / scoringDocs.length) * 100) : 0;

  return {
    score,
    verifiedMandatory,
    totalMandatory: mandatoryDocs.length,
    verifiedTotal,
    totalDocs: analysis.requiredDocuments.length,
  };
}

export default function StepVerification({
  analysis,
  language,
  verifications,
  unmatchedAlert,
  verifyingTargetId,
  oodValidatingTargetId,
  onVerifyFile,
  onRemoveVerification,
  onDismissUnmatched,
  onOpenChecklistModal,
  onNotifyError,
}: StepVerificationProps) {
  const copy = UI_COPY[language];
  const generalInputRef = useRef<HTMLInputElement | null>(null);
  const rowInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingRowId, setPendingRowId] = useState<string | undefined>(undefined);
  const [isDraggingGeneral, setIsDraggingGeneral] = useState(false);

  const metrics = useMemo(
    () => computeReadinessScore(analysis, verifications),
    [analysis, verifications]
  );

  const readinessTier =
    metrics.score >= 85
      ? {
          label: 'Ready for Office Visit',
          barColor: 'bg-emerald-600',
          textColor: 'text-emerald-700',
        }
      : metrics.score >= 40
        ? {
            label: 'Partially Ready — Complete Remaining Items',
            barColor: 'bg-[#D97706]',
            textColor: 'text-amber-700',
          }
        : {
            label: 'Not Ready Yet — Upload Supporting Documents',
            barColor: 'bg-[#0F2942]',
            textColor: 'text-[#0F2942]',
          };

  const handleSelectedFiles = async (
    files: FileList | null,
    targetId?: string
  ) => {
    const file = files?.[0];
    if (!file) return;
    try {
      const encoded = await encodeUploadedFile(file);
      await onVerifyFile(encoded, targetId);
    } catch (err) {
      onNotifyError(
        'Could not upload document',
        err instanceof Error ? err.message : 'Please select a valid image or PDF.'
      );
    }
  };

  const handleRunSample = async (
    kind: 'ceb-bill' | 'blurry-birth-cert' | 'studio-receipt'
  ) => {
    try {
      const sampleFile = generateSampleDocumentImage(kind);
      await onVerifyFile(sampleFile);
    } catch (err) {
      onNotifyError(
        'Could not create sample document',
        err instanceof Error ? err.message : 'Canvas generation failed.'
      );
    }
  };

  const isVerifyingAny =
    verifyingTargetId !== null || oodValidatingTargetId !== null;

  return (
    <section aria-labelledby="step3-heading" className="space-y-6">
      {/* Hidden shared file inputs */}
      <input
        ref={generalInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,application/pdf"
        className="hidden"
        onChange={(e) => {
          void handleSelectedFiles(e.target.files, undefined);
          e.target.value = '';
        }}
      />
      <input
        ref={rowInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,application/pdf"
        className="hidden"
        onChange={(e) => {
          void handleSelectedFiles(e.target.files, pendingRowId);
          e.target.value = '';
        }}
      />

      {/* Readiness Score Header Surface */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-[#D97706]">
              {copy.step3Label}
            </p>
            <h2
              id="step3-heading"
              className="text-xl font-bold text-[#0F2942] tracking-tight"
            >
              {copy.verificationHeading}
            </h2>
          </div>

          <button
            type="button"
            onClick={onOpenChecklistModal}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0F2942] hover:bg-[#163B5E] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D97706]"
          >
            <Printer className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{copy.printChecklistBtn}</span>
          </button>
        </div>

        {/* Live Trip Readiness Score Bar */}
        <div className="pt-4 border-t border-slate-200 space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-3">
              <span className="text-sm font-semibold text-slate-700">
                {copy.readinessLabel}
              </span>
              <span className={`text-xs font-semibold ${readinessTier.textColor}`}>
                {readinessTier.label}
              </span>
            </div>

            <div className="flex items-baseline gap-3 font-mono tabular-nums">
              <span className="text-xs text-slate-500">
                {metrics.verifiedMandatory}/{metrics.totalMandatory} Mandatory Verified
              </span>
              <span className="text-2xl font-bold text-[#0F2942]">
                {metrics.score}%
              </span>
            </div>
          </div>

          <div
            role="progressbar"
            aria-valuenow={metrics.score}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={copy.readinessLabel}
            className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden"
          >
            <div
              className={`h-full rounded-full transition-all duration-300 ${readinessTier.barColor}`}
              style={{ width: `${metrics.score}%` }}
            />
          </div>
        </div>

        {/* Auto-Match Quick Dropzone */}
        <div className="pt-2 space-y-3">
          <button
            type="button"
            disabled={isVerifyingAny}
            onClick={() => generalInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingGeneral(true);
            }}
            onDragLeave={() => setIsDraggingGeneral(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDraggingGeneral(false);
              void handleSelectedFiles(e.dataTransfer.files, undefined);
            }}
            className={`w-full rounded-lg border-2 border-dashed p-5 transition-colors flex flex-col sm:flex-row items-center justify-between gap-4 text-left disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2942] ${
              isDraggingGeneral
                ? 'border-[#D97706] bg-amber-50/50'
                : 'border-slate-300 bg-slate-50/70 hover:border-[#0F2942] hover:bg-slate-50'
            }`}
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-10 h-10 rounded-lg bg-[#0F2942]/10 text-[#0F2942] flex items-center justify-center shrink-0">
                {oodValidatingTargetId === '__auto__' ||
                verifyingTargetId === '__auto__' ? (
                  <Loader2 className="w-5 h-5 animate-spin text-[#D97706]" aria-hidden="true" />
                ) : (
                  <Upload className="w-5 h-5" aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#0F2942]">
                  {oodValidatingTargetId === '__auto__'
                    ? 'Verifying document relevance...'
                    : verifyingTargetId === '__auto__'
                      ? 'Inspecting document photo with Gemini…'
                      : copy.autoMatchDropTitle}
                </p>
                <p className="text-xs text-slate-600 mt-0.5">
                  {copy.autoMatchDropHint}
                </p>
              </div>
            </div>
            <span className="px-3.5 py-2 text-xs font-semibold text-[#0F2942] bg-white border border-slate-300 rounded-lg whitespace-nowrap shrink-0">
              Select Photo / PDF
            </span>
          </button>

          {/* Optional live vision test samples for evaluators without personal IDs on hand */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">
            <span>Test real AI document vision with a sample image:</span>
            <button
              type="button"
              disabled={isVerifyingAny}
              onClick={() => void handleRunSample('ceb-bill')}
              className="font-medium text-[#0F2942] hover:text-[#D97706] underline underline-offset-4 disabled:opacity-50 cursor-pointer"
            >
              CEB Utility Bill
            </button>
            <button
              type="button"
              disabled={isVerifyingAny}
              onClick={() => void handleRunSample('studio-receipt')}
              className="font-medium text-[#0F2942] hover:text-[#D97706] underline underline-offset-4 disabled:opacity-50 cursor-pointer"
            >
              ICAO Photo Studio Receipt
            </button>
            <button
              type="button"
              disabled={isVerifyingAny}
              onClick={() => void handleRunSample('blurry-birth-cert')}
              className="font-medium text-[#0F2942] hover:text-[#D97706] underline underline-offset-4 disabled:opacity-50 cursor-pointer"
            >
              Blurry Birth Certificate
            </button>
          </div>
        </div>

        {/* Unmatched / Wrong Document Feedback Banner */}
        {unmatchedAlert && (
          <div className="rounded-lg border border-rose-200 bg-rose-50/70 p-4 flex items-start justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              <XCircle
                className="w-5 h-5 text-rose-600 mt-0.5 shrink-0"
                aria-hidden="true"
              />
              <div className="space-y-1 min-w-0">
                <p className="text-sm font-semibold text-rose-900">
                  {copy.statusWrong}
                  {unmatchedAlert.fileName ? ` · ${unmatchedAlert.fileName}` : ''}
                </p>
                <p className="text-xs text-rose-800 leading-relaxed">
                  {unmatchedAlert.feedback}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onDismissUnmatched}
              aria-label="Dismiss mismatch notice"
              className="p-1 text-rose-600 hover:text-rose-900 rounded cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Required Documents Interactive Checklist */}
      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
        {analysis.requiredDocuments.map((doc) => {
          const result = verifications[doc.id];
          const isValidatingRow = oodValidatingTargetId === doc.id;
          const isCheckingRow = verifyingTargetId === doc.id;

          const statusMeta =
            result?.status === 'VERIFIED'
              ? {
                  label: copy.statusVerified,
                  icon: CheckCircle2,
                  color: 'text-emerald-700',
                  bg: 'bg-emerald-50/70 border-emerald-200',
                }
              : result?.status === 'NEEDS_ATTENTION'
                ? {
                    label: copy.statusAttention,
                    icon: AlertTriangle,
                    color: 'text-amber-800',
                    bg: 'bg-amber-50/70 border-amber-200',
                  }
                : result?.status === 'WRONG_DOCUMENT'
                  ? {
                      label: copy.statusWrong,
                      icon: XCircle,
                      color: 'text-rose-700',
                      bg: 'bg-rose-50/70 border-rose-200',
                    }
                  : {
                      label: copy.statusPending,
                      icon: CircleDashed,
                      color: 'text-slate-500',
                      bg: '',
                    };

          const StatusIcon = statusMeta.icon;

          return (
            <div key={doc.id} className="p-5 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`inline-flex items-center gap-1.5 font-semibold ${statusMeta.color}`}
                    >
                      <StatusIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{statusMeta.label}</span>
                    </span>
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span
                      className={
                        doc.isMandatory
                          ? 'font-semibold text-[#0F2942]'
                          : 'text-slate-500'
                      }
                    >
                      {doc.isMandatory ? copy.mandatoryLabel : copy.optionalLabel}
                    </span>
                  </div>

                  <h3 className="text-base font-semibold text-[#0F2942]">
                    {doc.docName}
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {doc.whyNeeded}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {result && (
                    <button
                      type="button"
                      disabled={isVerifyingAny}
                      onClick={() => onRemoveVerification(doc.id)}
                      aria-label={`Remove verified photo for ${doc.docName}`}
                      className="p-2 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={isVerifyingAny}
                    onClick={() => {
                      setPendingRowId(doc.id);
                      rowInputRef.current?.click();
                    }}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2942] ${
                      result?.status === 'VERIFIED'
                        ? 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                        : 'bg-white text-[#0F2942] border-[#0F2942]/30 hover:bg-[#0F2942] hover:text-white'
                    }`}
                  >
                    {isValidatingRow ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin text-[#D97706]" aria-hidden="true" />
                        <span>Verifying document relevance...</span>
                      </>
                    ) : isCheckingRow ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                        <span>Checking…</span>
                      </>
                    ) : (
                      <>
                        <Camera className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>
                          {result ? copy.reuploadDocBtn : copy.uploadDocBtn}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* AI Multimodal Feedback Block */}
              {result && (
                <div
                  className={`rounded-lg border p-3.5 flex flex-col sm:flex-row sm:items-start gap-3.5 ${statusMeta.bg}`}
                >
                  {result.previewUrl ? (
                    <div className="w-16 h-16 rounded-md overflow-hidden border border-slate-200 bg-white shrink-0 flex items-center justify-center">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={result.previewUrl}
                        alt={result.fileName || doc.docName}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ) : (
                    <div className="w-12 h-12 rounded-md border border-slate-200 bg-white shrink-0 flex items-center justify-center text-slate-500">
                      <FileImage className="w-5 h-5" aria-hidden="true" />
                    </div>
                  )}

                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-xs text-slate-600 font-medium truncate">
                      {result.fileName || 'Uploaded document'}
                      {result.verifiedAt ? ` · Checked ${result.verifiedAt}` : ''}
                    </p>
                    <p className="text-sm text-slate-800 leading-relaxed">
                      {result.feedback}
                    </p>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
