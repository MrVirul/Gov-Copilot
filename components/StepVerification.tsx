'use client';

import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  CircleDashed,
  FileImage,
  FlaskConical,
  RefreshCw,
  Loader2,
  Printer,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { motion } from 'motion/react';
import { UI_COPY } from '@/lib/presets';
import { fmt } from '@/lib/ui-copy-extra';
import {
  encodeUploadedFile,
  generateSampleDocumentImage,
  type EncodedFile,
} from '@/lib/sample-docs';
import type {
  ConsistencyWarning,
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
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingRowId, setPendingRowId] = useState<string | undefined>(undefined);
  const [isDraggingGeneral, setIsDraggingGeneral] = useState(false);

  const metrics = useMemo(
    () => computeReadinessScore(analysis, verifications),
    [analysis, verifications]
  );

  const consistencyItems = useMemo(() => {
    const items: {
      docId: string;
      docName: string;
      warning: ConsistencyWarning;
    }[] = [];

    for (const doc of analysis.requiredDocuments) {
      const result = verifications[doc.id];
      if (!result?.consistencyWarnings?.length) continue;
      for (const warning of result.consistencyWarnings) {
        items.push({
          docId: doc.id,
          docName: doc.docName,
          warning,
        });
      }
    }

    return items;
  }, [analysis.requiredDocuments, verifications]);

  const hasHighConsistencyRisk = consistencyItems.some(
    (item) => item.warning.severity === 'HIGH'
  );

  const getFieldLabel = (field: ConsistencyWarning['field']) => {
    if (field === 'NAME') return copy.consistencyFieldName;
    if (field === 'ADDRESS') return copy.consistencyFieldAddress;
    return copy.consistencyFieldDate;
  };

  const getFieldTip = (field: ConsistencyWarning['field']) => {
    if (field === 'NAME') return copy.consistencyTipName;
    if (field === 'ADDRESS') return copy.consistencyTipAddress;
    return copy.consistencyTipDate;
  };


  const readinessTier =
    metrics.score >= 85
      ? { label: copy.tierReady, stroke: 'var(--color-status-verified)', textColor: 'text-status-verified' }
      : metrics.score >= 40
        ? { label: copy.tierPartial, stroke: 'var(--color-status-attention)', textColor: 'text-status-attention' }
        : { label: copy.tierNot, stroke: 'var(--color-brand)', textColor: 'text-brand' };

  const optionalTotal = metrics.totalDocs - metrics.totalMandatory;
  const optionalVerified = metrics.verifiedTotal - metrics.verifiedMandatory;

  const GAUGE_R = 52;
  const GAUGE_C = 2 * Math.PI * GAUGE_R;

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
        copy.uploadFailedTitle,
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
        copy.sampleFailedTitle,
        err instanceof Error ? err.message : 'Canvas generation failed.'
      );
    }
  };

  const isVerifyingAny =
    verifyingTargetId !== null || oodValidatingTargetId !== null;

  const openRowPicker = (docId: string, camera: boolean) => {
    setPendingRowId(docId);
    // Defer so state is set before the change event fires
    (camera ? cameraInputRef : rowInputRef).current?.click();
  };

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
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          void handleSelectedFiles(e.target.files, pendingRowId);
          e.target.value = '';
        }}
      />

      {/* Readiness dashboard */}
      <div className="bg-surface border border-border-subtle rounded-[3px] shadow-card overflow-hidden">
        <div className="bg-[#efefef] border-b border-[#dcdcdc] px-5 sm:px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-2">
          <div className="space-y-0.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#0178ba]">
              {copy.step3Label}
            </p>
            <h2
              id="step3-heading"
              className="font-display text-lg sm:text-xl font-bold uppercase tracking-wide text-[#015989]"
            >
              {copy.verificationHeading}
            </h2>
          </div>
        </div>

        <div className="p-5 sm:p-7 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          {/* Circular gauge */}
          <div className="md:col-span-4 flex flex-col items-center gap-2">
            <div
              role="progressbar"
              aria-valuenow={metrics.score}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={copy.readinessLabel}
              className="relative w-36 h-36"
            >
              <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
                <circle
                  cx="60"
                  cy="60"
                  r={GAUGE_R}
                  fill="none"
                  stroke="var(--color-surface-sunken)"
                  strokeWidth="10"
                />
                <motion.circle
                  cx="60"
                  cy="60"
                  r={GAUGE_R}
                  fill="none"
                  stroke={readinessTier.stroke}
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={GAUGE_C}
                  initial={{ strokeDashoffset: GAUGE_C }}
                  animate={{ strokeDashoffset: GAUGE_C * (1 - metrics.score / 100) }}
                  transition={{ duration: 0.8, ease: 'easeOut' }}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-3xl font-bold text-[#015989] tabular-nums font-display">
                  {metrics.score}
                  <span className="text-lg">%</span>
                </span>
              </div>
            </div>
            <p className="text-xs font-semibold text-ink-muted text-center">
              {copy.readinessLabel}
            </p>
          </div>

          {/* Counters + CTA */}
          <div className="md:col-span-8 space-y-4">
            <p className={`text-sm font-semibold ${readinessTier.textColor}`}>
              {readinessTier.label}
            </p>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-[3px] bg-[#efefef] border border-[#dcdcdc] p-4">
                <p className="text-xs text-ink-muted">{copy.mandatoryLabel}</p>
                <p className="mt-1 font-display text-2xl font-bold text-[#015989] tabular-nums">
                  {metrics.verifiedMandatory}
                  <span className="text-base text-ink-subtle font-medium">
                    {' '}
                    / {metrics.totalMandatory}
                  </span>
                </p>
              </div>
              <div className="rounded-[3px] bg-[#efefef] border border-[#dcdcdc] p-4">
                <p className="text-xs text-ink-muted">{copy.optionalLabel}</p>
                <p className="mt-1 font-display text-2xl font-bold text-[#015989] tabular-nums">
                  {optionalVerified}
                  <span className="text-base text-ink-subtle font-medium">
                    {' '}
                    / {optionalTotal}
                  </span>
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenChecklistModal}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-11 px-6 text-sm font-semibold text-white bg-[#FF6B35] hover:bg-[#e55824] active:bg-[#cc4a1b] rounded-[3px] transition whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0178ba] focus-visible:ring-offset-2"
            >
              <Printer className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{copy.printChecklistBtn}</span>
            </button>
          </div>
        </div>

        {/* Auto-match dropzone */}
        <div className="space-y-4">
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
            className={`w-full rounded-[3px] border-2 border-dashed p-5 transition-colors flex flex-col sm:flex-row items-center justify-between gap-4 text-left disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0178ba] ${
              isDraggingGeneral
                ? 'border-[#0178ba] bg-[#e6f3fa]'
                : 'border-[#cccccc] bg-[#fafafa] hover:border-[#015989] hover:bg-[#f2f8fc]'
            }`}
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-[3px] bg-[#015989] text-white flex items-center justify-center shrink-0">
                {oodValidatingTargetId === '__auto__' ||
                verifyingTargetId === '__auto__' ? (
                  <Loader2 className="w-5 h-5 animate-spin text-[#7accfc]" aria-hidden="true" />
                ) : (
                  <Upload className="w-5 h-5" aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#015989]">
                  {oodValidatingTargetId === '__auto__'
                    ? 'Verifying document relevance...'
                    : verifyingTargetId === '__auto__'
                      ? copy.inspectingDoc
                      : copy.autoMatchDropTitle}
                </p>
                <p className="text-xs text-ink-muted mt-0.5">{copy.autoMatchDropHint}</p>
              </div>
            </div>
            <span className="px-4 py-2 text-xs font-semibold text-[#015989] bg-white border border-[#015989] rounded-[3px] whitespace-nowrap shrink-0">
              {copy.selectPhotoPdf}
            </span>
          </button>

          {/* Sample document sandbox */}
          <div className="rounded-[3px] border border-dashed border-[#cccccc] bg-[#efefef]/60 px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted shrink-0">
              <FlaskConical className="w-3.5 h-3.5 text-[#0178ba]" aria-hidden="true" />
              {copy.tryWithSamples}
              <span className="px-1.5 py-0.5 rounded-[3px] bg-white border border-[#dcdcdc] text-[10px] font-mono uppercase text-ink-subtle">
                {copy.demoTag}
              </span>
            </span>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ['ceb-bill', copy.sampleCeb],
                  ['studio-receipt', copy.sampleStudio],
                  ['blurry-birth-cert', copy.sampleBirth],
                ] as const
              ).map(([kind, label]) => (
                <button
                  key={kind}
                  type="button"
                  disabled={isVerifyingAny}
                  onClick={() => void handleRunSample(kind)}
                  className="inline-flex items-center min-h-10 px-3.5 text-xs font-semibold text-[#015989] bg-white border border-[#cccccc] hover:bg-[#005180] hover:text-[#7accfc] hover:border-[#005180] rounded-[3px] transition disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0178ba]"
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Unmatched banner */}
        {unmatchedAlert && (
          <div
            role="alert"
            className="rounded-[3px] border border-rose-300 bg-rose-50 p-4 flex items-start justify-between gap-4"
          >
            <div className="flex items-start gap-3 min-w-0">
              <XCircle className="w-5 h-5 text-status-wrong mt-0.5 shrink-0" aria-hidden="true" />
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
              aria-label={copy.dismissMismatch}
              className="flex items-center justify-center w-9 h-9 text-rose-600 hover:text-rose-900 hover:bg-rose-100 rounded-[3px] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        </div>
      </div>

      {/* Cross-Document Consistency Alert / Consistent Badge */}
      {consistencyItems.length > 0 ? (
        <div
          role="alert"
          className={`rounded-2xl border p-5 sm:p-6 shadow-card space-y-4 ${
            hasHighConsistencyRisk
              ? 'border-rose-200 bg-rose-50/80'
              : 'border-amber-200 bg-amber-50/80'
          }`}
        >
          <div className="flex items-start gap-3">
            <div
              className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                hasHighConsistencyRisk
                  ? 'bg-rose-100 text-status-wrong'
                  : 'bg-amber-100 text-status-attention'
              }`}
            >
              <ShieldAlert className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3
                className={`text-base font-bold tracking-tight ${
                  hasHighConsistencyRisk ? 'text-rose-950' : 'text-amber-950'
                }`}
              >
                {copy.consistencyAlertTitle}
              </h3>
              <p
                className={`text-xs font-medium mt-0.5 ${
                  hasHighConsistencyRisk ? 'text-rose-800' : 'text-amber-800'
                }`}
              >
                {fmt(copy.consistencyAlertCount, {
                  count: consistencyItems.length,
                })}
              </p>
            </div>
          </div>

          <ul className="space-y-3">
            {consistencyItems.map(({ docId, docName, warning }, idx) => {
              const isHigh = warning.severity === 'HIGH';
              return (
                <li
                  key={`${docId}-${warning.field}-${idx}`}
                  className="rounded-xl bg-surface/95 ring-1 ring-border-subtle p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="px-2.5 py-0.5 rounded-full font-semibold bg-surface-sunken text-brand ring-1 ring-border-subtle">
                      {getFieldLabel(warning.field)}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full font-semibold ring-1 ${
                        isHigh
                          ? 'bg-rose-50 text-status-wrong ring-rose-200'
                          : 'bg-amber-50 text-status-attention ring-amber-200'
                      }`}
                    >
                      {isHigh
                        ? copy.consistencySeverityHigh
                        : copy.consistencySeverityMedium}
                    </span>
                  </div>

                  {/* Side-by-side comparison pill */}
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-sunken ring-1 ring-border-subtle text-ink max-w-full">
                      <span className="font-semibold text-brand shrink-0">
                        {warning.conflictingDocName}:
                      </span>
                      <span className="truncate">
                        &ldquo;{warning.previousValue}&rdquo;
                      </span>
                    </span>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-ink-subtle">
                      vs
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg ring-1 max-w-full ${
                        isHigh
                          ? 'bg-rose-50 ring-rose-200 text-rose-950'
                          : 'bg-amber-50 ring-amber-200 text-amber-950'
                      }`}
                    >
                      <span className="font-semibold shrink-0">{docName}:</span>
                      <span className="truncate">
                        &ldquo;{warning.currentValue}&rdquo;
                      </span>
                    </span>
                  </div>

                  <p className="text-sm text-ink leading-relaxed">
                    {warning.explanation}
                  </p>
                  <p className="text-xs font-medium text-ink-muted leading-relaxed">
                    {getFieldTip(warning.field)}
                  </p>
                </li>
              );
            })}
          </ul>
        </div>
      ) : (
        metrics.verifiedTotal >= 2 && (
          <div className="flex items-center">
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-emerald-50 text-status-verified ring-1 ring-emerald-200">
              <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{copy.consistencyConsistentBadge}</span>
            </span>
          </div>
        )
      )}

      {/* Checklist */}
      <ul className="space-y-3">
        {analysis.requiredDocuments.map((doc) => {
          const result = verifications[doc.id];
          const isValidatingRow = oodValidatingTargetId === doc.id;
          const isCheckingRow = verifyingTargetId === doc.id;

          const state: 'pending' | 'verifying' | 'VERIFIED' | 'NEEDS_ATTENTION' | 'WRONG_DOCUMENT' =
            isCheckingRow || isValidatingRow ? 'verifying' : (result?.status ?? 'pending');

          const meta = {
            pending: { label: copy.statusPending, icon: CircleDashed, text: 'text-ink-subtle', badge: 'bg-surface-sunken ring-border-subtle', card: 'border-border-subtle', bar: 'bg-border-strong' },
            verifying: { label: copy.verifyingLabel, icon: Loader2, text: 'text-brand', badge: 'bg-accent-soft ring-accent/30', card: 'border-accent/40', bar: 'bg-accent' },
            VERIFIED: { label: copy.statusVerified, icon: CheckCircle2, text: 'text-status-verified', badge: 'bg-emerald-50 ring-emerald-200', card: 'border-emerald-200', bar: 'bg-status-verified' },
            NEEDS_ATTENTION: { label: copy.statusAttention, icon: AlertTriangle, text: 'text-status-attention', badge: 'bg-amber-50 ring-amber-200', card: 'border-amber-200', bar: 'bg-accent' },
            WRONG_DOCUMENT: { label: copy.statusWrong, icon: XCircle, text: 'text-status-wrong', badge: 'bg-rose-50 ring-rose-200', card: 'border-rose-200', bar: 'bg-status-wrong' },
          }[state];

          const StatusIcon = meta.icon;

          return (
            <li
              key={doc.id}
              className={`relative bg-surface border rounded-[3px] shadow-card overflow-hidden transition-colors ${meta.card}`}
            >
              <span className={`absolute left-0 inset-y-0 w-1 ${meta.bar}`} aria-hidden="true" />
              {state === 'verifying' && (
                <span
                  className="shimmer absolute inset-x-0 top-0 h-1 opacity-80"
                  aria-hidden="true"
                />
              )}

              <div className="p-5 pl-6 sm:p-6 sm:pl-7 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-2 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-[3px] font-semibold ring-1 ${meta.badge} ${meta.text}`}
                      >
                        <StatusIcon
                          className={`w-3.5 h-3.5 shrink-0 ${state === 'verifying' ? 'animate-spin' : ''}`}
                          aria-hidden="true"
                        />
                        <span>{meta.label}</span>
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-[3px] text-[11px] font-semibold ${
                          doc.isMandatory
                            ? 'bg-[#015989] text-white'
                            : 'bg-[#efefef] text-ink-muted ring-1 ring-[#cccccc]'
                        }`}
                      >
                        {doc.isMandatory ? copy.mandatoryLabel : copy.optionalLabel}
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-[#015989]">{doc.docName}</h3>
                    <p className="text-sm text-ink-muted leading-relaxed">{doc.whyNeeded}</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    {result && (
                      <button
                        type="button"
                        disabled={isVerifyingAny}
                        onClick={() => onRemoveVerification(doc.id)}
                        aria-label={fmt(copy.removePhoto, { name: doc.docName })}
                        className="flex items-center justify-center w-10 h-10 text-ink-subtle hover:text-status-wrong hover:bg-rose-50 rounded-[3px] transition-colors disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0178ba]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}

                    {/* Camera capture (mobile) */}
                    <button
                      type="button"
                      disabled={isVerifyingAny}
                      onClick={() => openRowPicker(doc.id, true)}
                      aria-label={fmt(copy.takePhoto, { name: doc.docName })}
                      className="md:hidden flex items-center justify-center w-10 h-10 text-white bg-[#0178ba] hover:bg-[#015989] rounded-[3px] shadow-card transition disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#015989]"
                    >
                      <Camera className="w-5 h-5" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      disabled={isVerifyingAny}
                      onClick={() => openRowPicker(doc.id, false)}
                      className={`inline-flex items-center gap-2 min-h-10 px-4 text-sm font-semibold rounded-[3px] border transition whitespace-nowrap disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0178ba] ${
                        result
                          ? 'bg-white text-[#464646] border-[#cccccc] hover:bg-[#efefef]'
                          : 'bg-[#015989] text-white border-[#015989] hover:bg-[#005180]'
                      }`}
                    >
                      {isValidatingRow ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                          <span>Verifying document relevance...</span>
                        </>
                      ) : isCheckingRow ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                          <span>{copy.checkingLabel}</span>
                        </>
                      ) : (
                        <>
                          {result ? (
                            <RefreshCw className="w-4 h-4 shrink-0" aria-hidden="true" />
                          ) : (
                            <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
                          )}
                          <span>{result ? copy.reuploadDocBtn : copy.uploadDocBtn}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* AI feedback with thumbnail */}
                {result && (
                  <div className="rounded-xl bg-surface-sunken/70 ring-1 ring-border-subtle p-3.5 flex items-start gap-3.5">
                    {result.previewUrl ? (
                      <div className="w-16 h-16 rounded-lg overflow-hidden ring-1 ring-border-subtle bg-white shrink-0">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={result.previewUrl}
                          alt={result.fileName || doc.docName}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ) : (
                      <div className="w-16 h-16 rounded-lg ring-1 ring-border-subtle bg-white shrink-0 flex items-center justify-center text-ink-subtle">
                        <FileImage className="w-6 h-6" aria-hidden="true" />
                      </div>
                    )}

                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-xs text-ink-subtle font-medium truncate">
                        {result.fileName || copy.uploadedDocument}
                        {result.verifiedAt ? ` · ${fmt(copy.checkedAt, { time: result.verifiedAt })}` : ''}
                      </p>
                      <p className="text-sm text-ink leading-relaxed">{result.feedback}</p>
                    </div>
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

