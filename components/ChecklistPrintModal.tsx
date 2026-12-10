'use client';

import { useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Circle,
  Copy,
  Download,
  Landmark,
  Printer,
  X,
  XCircle,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { QRCodeSVG } from 'qrcode.react';
import { computeReadinessScore } from './StepVerification';
import { UI_COPY } from '@/lib/presets';
import { fmt } from '@/lib/ui-copy-extra';
import { useFocusTrap } from '@/hooks/use-focus-trap';
import type {
  DocumentVerificationResult,
  FormAnalysis,
  LanguageCode,
} from '@/lib/types';

interface ChecklistPrintModalProps {
  isOpen: boolean;
  language: LanguageCode;
  onClose: () => void;
  analysis: FormAnalysis;
  verifications: Record<string, DocumentVerificationResult>;
}

export default function ChecklistPrintModal({
  isOpen,
  language,
  onClose,
  analysis,
  verifications,
}: ChecklistPrintModalProps) {
  const [copied, setCopied] = useState(false);
  const copy = UI_COPY[language];
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useFocusTrap(dialogRef, isOpen, onClose);

  const metrics = computeReadinessScore(analysis, verifications);
  const mismatchCount = analysis.requiredDocuments.filter(
    (doc) => verifications[doc.id]?.status === 'WRONG_DOCUMENT'
  ).length;
  const readyForCounter =
    metrics.verifiedMandatory === metrics.totalMandatory && mismatchCount === 0;
  const counterSummary = JSON.stringify({
    v: 1,
    mandatory: [metrics.verifiedMandatory, metrics.totalMandatory],
    mismatches: mismatchCount,
    ready: readyForCounter,
  });
  const generatedDate = new Date().toLocaleDateString('en-LK', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const buildPlainTextSummary = () => {
    const lines: string[] = [
      'GOV-COPILOT — OFFICE VISIT CHECKLIST',
      `Generated: ${generatedDate}`,
      '========================================',
      `Form: ${analysis.formTitle}`,
      `Department: ${analysis.issuingDepartment}`,
      `Estimated Office Time: ${analysis.estimatedOfficeTime}`,
      `Trip Readiness Score: ${metrics.score}% (${metrics.verifiedMandatory}/${metrics.totalMandatory} Mandatory Verified)`,
      '',
      'SUMMARY:',
      analysis.plainLanguageSummary,
      '',
      'SUPPORTING DOCUMENTS TO BRING:',
    ];

    analysis.requiredDocuments.forEach((doc, idx) => {
      const v = verifications[doc.id];
      const tag = v ? v.status : 'NOT CHECKED YET';
      lines.push(
        `${idx + 1}. [${tag}] ${doc.docName} (${doc.isMandatory ? copy.mandatoryLabel : copy.optionalLabel})`
      );
      lines.push(`   Why needed: ${doc.whyNeeded}`);
      if (v?.feedback) {
        lines.push(`   AI Note: ${v.feedback}`);
      }
    });

    lines.push('', 'KEY FORM FILLING REMINDERS:');
    analysis.fieldsExplained.forEach((field, idx) => {
      lines.push(`${idx + 1}. ${field.fieldName}`);
      lines.push(`   Write: ${field.whatToWrite}`);
      lines.push(`   Avoid: ${field.commonMistake}`);
    });

    lines.push(
      '',
      'Privacy Note: Prepared in-memory with Gov-Copilot. Bring originals + clear photocopies and a black pen.'
    );

    return lines.join('\n');
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(buildPlainTextSummary());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored gracefully
    }
  };

  const handleDownloadTxt = () => {
    const content = buildPlainTextSummary();
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `gov-copilot-checklist-${analysis.formTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .slice(0, 32)}.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    window.print();
  };


  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          ref={dialogRef}
          tabIndex={-1}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="checklist-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-brand/50 backdrop-blur-sm print:static print:block print:p-0 print:bg-white print:backdrop-blur-none"
        >
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 340, damping: 32 }}
            className="bg-surface-sunken rounded-[3px] shadow-elevated max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden print:max-w-none print:max-h-none print:overflow-visible print:shadow-none print:rounded-none print:bg-white"
          >
            {/* Toolbar (hidden in print) */}
            <div className="no-print px-4 sm:px-6 py-3.5 bg-[#015989] text-white flex items-center justify-between gap-3 border-b border-[#033f61]">
              <div className="flex items-center gap-2.5 min-w-0">
                <Landmark className="w-5 h-5 text-[#7accfc] shrink-0" aria-hidden="true" />
                <h2
                  id="checklist-modal-title"
                  className="text-base font-bold truncate font-display"
                >
                  {copy.printTitle}
                  <span className="hidden sm:inline text-xs font-normal text-[#e9ecef] ml-2">
                    {copy.a4Preview}
                  </span>
                </h2>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  className="inline-flex items-center gap-1.5 min-h-10 px-3 text-xs font-semibold text-white bg-white/10 hover:bg-[#005180] border border-white/20 rounded-[3px] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7accfc]"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-300" />
                      <span>{copy.copiedBtn}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">{copy.copyBtn}</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleDownloadTxt}
                  className="inline-flex items-center gap-1.5 min-h-10 px-3 text-xs font-semibold text-white bg-white/10 hover:bg-[#005180] border border-white/20 rounded-[3px] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7accfc]"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{copy.saveTxtBtn}</span>
                </button>

                <button
                  type="button"
                  onClick={handlePrint}
                  className="inline-flex items-center gap-1.5 min-h-10 px-4 text-xs font-bold text-[#015989] bg-white hover:bg-[#e6f3fa] rounded-[3px] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7accfc]"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{copy.printPdfBtn}</span>
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label={copy.closeLabel}
                  className="flex items-center justify-center w-10 h-10 text-white/90 hover:text-white hover:bg-[#005180] rounded-[3px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7accfc]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Paper preview area */}
            <div className="overflow-y-auto scrollbar-thin p-3 sm:p-8 print:p-0 print:overflow-visible">
              <article className="mx-auto w-full max-w-[210mm] bg-white text-ink shadow-elevated ring-1 ring-border-subtle p-6 sm:p-[14mm] space-y-6 print:max-w-none print:shadow-none print:ring-0 print:p-0">
                {/* Counter triage uses counts only; its QR contains no form or document details. */}
                <section
                  aria-label={copy.counterTriageTitle}
                  className={`flex items-center justify-between gap-4 rounded-lg border-2 p-3 print-break-inside-avoid ${
                    readyForCounter
                      ? 'border-status-verified bg-emerald-50'
                      : 'border-status-attention bg-amber-50'
                  }`}
                >
                  <div className="min-w-0 space-y-1">
                    <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink-subtle">
                      {copy.counterTriageTitle}
                    </p>
                    <p className="text-sm font-bold text-brand">
                      {copy.precheckedBundle}
                    </p>
                    <div className="flex flex-wrap gap-x-3 text-xs font-semibold text-ink">
                      <span>
                        {fmt(copy.counterMandatoryProgress, {
                          verified: metrics.verifiedMandatory,
                          total: metrics.totalMandatory,
                        })}
                      </span>
                      <span>
                        {fmt(copy.counterMismatchCount, { count: mismatchCount })}
                      </span>
                      <span
                        className={
                          readyForCounter
                            ? 'text-status-verified'
                            : 'text-status-attention'
                        }
                      >
                        {readyForCounter
                          ? copy.readyForCounter
                          : copy.counterReviewRequired}
                      </span>
                    </div>
                  </div>
                  <div className="shrink-0 rounded bg-white p-1.5 text-center">
                    <QRCodeSVG
                      value={counterSummary}
                      size={72}
                      level="M"
                      title={copy.counterQrDescription}
                    />
                    <p className="max-w-[72px] text-[8px] leading-tight text-ink-subtle">
                      {copy.counterQrDescription}
                    </p>
                  </div>
                </section>

                {/* Letterhead */}
                <header className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b-2 border-brand">
                  <div className="space-y-1.5 min-w-0">
                    <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-accent-strong">
                      <Landmark className="w-3.5 h-3.5" aria-hidden="true" />
                      {copy.sheetTitle}
                    </p>
                    <h3 className="text-xl sm:text-2xl font-extrabold text-brand leading-tight">
                      {analysis.formTitle}
                    </h3>
                    <p className="text-sm text-ink-muted">{analysis.issuingDepartment}</p>
                    <p className="text-xs text-ink-subtle font-mono">
                      {fmt(copy.preparedOn, { date: generatedDate })}
                    </p>
                  </div>

                  <div
                    className={`shrink-0 self-start rounded-xl border-2 px-4 py-2.5 text-center ${
                      metrics.score >= 85
                        ? 'border-status-verified text-status-verified'
                        : metrics.score >= 40
                          ? 'border-accent text-status-attention'
                          : 'border-brand text-brand'
                    }`}
                  >
                    <p className="text-[10px] font-bold uppercase tracking-wider">
                      {copy.tripReadiness}
                    </p>
                    <p className="font-display text-3xl font-extrabold tabular-nums leading-none mt-1">
                      {metrics.score}%
                    </p>
                    <p className="text-[10px] font-mono mt-1 text-ink-muted">
                      {metrics.verifiedMandatory}/{metrics.totalMandatory} {copy.mandatoryShort}
                    </p>
                  </div>
                </header>

                {/* Summary strip */}
                <section className="grid grid-cols-1 sm:grid-cols-3 gap-4 print-break-inside-avoid">
                  <div className="sm:col-span-2 space-y-1">
                    <h4 className="text-[11px] font-bold uppercase tracking-wider text-ink-subtle">
                      {copy.overviewLabel}
                    </h4>
                    <p className="text-sm text-ink leading-relaxed">
                      {analysis.plainLanguageSummary}
                    </p>
                  </div>
                  <div className="rounded-lg bg-accent-soft/60 ring-1 ring-accent/20 p-3 space-y-0.5 self-start">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-accent-strong">
                      {copy.estimatedVisit}
                    </p>
                    <p className="text-sm font-semibold font-mono text-brand">
                      {analysis.estimatedOfficeTime}
                    </p>
                  </div>
                </section>

                {/* Documents */}
                <section className="space-y-2.5">
                  <h4 className="flex items-center justify-between text-sm font-bold text-brand">
                    <span>{copy.docsToCarry}</span>
                    <span className="text-xs font-mono font-medium text-ink-muted">
                      {fmt(copy.verifiedCount, { a: metrics.verifiedTotal, b: metrics.totalDocs })}
                    </span>
                  </h4>
                  <ul className="border border-border-strong rounded-lg divide-y divide-border-subtle overflow-hidden">
                    {analysis.requiredDocuments.map((doc) => {
                      const v = verifications[doc.id];
                      const stamp = !v
                        ? { label: copy.stampPending, cls: 'text-ink-subtle border-border-strong', Icon: Circle }
                        : v.status === 'VERIFIED'
                          ? { label: copy.stampVerified, cls: 'text-status-verified border-status-verified', Icon: CheckCircle2 }
                          : v.status === 'NEEDS_ATTENTION'
                            ? { label: copy.stampAttention, cls: 'text-status-attention border-status-attention', Icon: AlertTriangle }
                            : { label: copy.stampWrong, cls: 'text-status-wrong border-status-wrong', Icon: XCircle };
                      const StampIcon = stamp.Icon;

                      return (
                        <li
                          key={doc.id}
                          className="p-3.5 flex items-start gap-3 print-break-inside-avoid"
                        >
                          {/* Tick box */}
                          <span
                            className="mt-0.5 flex items-center justify-center w-5 h-5 rounded border-2 border-brand shrink-0"
                            aria-hidden="true"
                          >
                            {v?.status === 'VERIFIED' && (
                              <Check className="w-3.5 h-3.5 text-status-verified" strokeWidth={3} />
                            )}
                          </span>

                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                              <span className="text-sm font-semibold text-ink">
                                {doc.docName}
                              </span>
                              <span className="text-[10px] font-bold uppercase tracking-wider text-ink-subtle">
                                {doc.isMandatory ? copy.mandatoryLabel : copy.optionalLabel}
                              </span>
                            </div>
                            <p className="text-xs text-ink-muted">{doc.whyNeeded}</p>
                            {v?.feedback && (
                              <p className="text-xs text-ink font-medium pt-1">
                                {copy.noteLabel}: {v.feedback}
                              </p>
                            )}
                          </div>

                          {/* Status stamp */}
                          <span
                            className={`shrink-0 inline-flex items-center gap-1 px-2 py-1 border-2 rounded-md text-[10px] font-extrabold uppercase tracking-wider -rotate-2 ${stamp.cls}`}
                          >
                            <StampIcon className="w-3 h-3" aria-hidden="true" />
                            {stamp.label}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </section>

                {/* Field reminders */}
                <section className="space-y-2.5">
                  <h4 className="text-sm font-bold text-brand">{copy.formReminders}</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {analysis.fieldsExplained.map((field, idx) => (
                      <div
                        key={`${field.fieldName}-${idx}`}
                        className="p-3 border border-border-strong rounded-lg space-y-1 print-break-inside-avoid"
                      >
                        <p className="text-xs font-bold text-brand">
                          <span className="font-mono text-accent-strong mr-1">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          {field.fieldName}
                        </p>
                        <p className="text-xs text-ink">
                          <span className="font-semibold text-status-verified">{copy.writeLabel}: </span>
                          {field.whatToWrite}
                        </p>
                        <p className="text-[11px] text-ink-muted">
                          <span className="font-semibold text-status-attention">{copy.avoidLabel}: </span>
                          {field.commonMistake}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>

                {/* Bring list + footer */}
                <footer className="pt-4 border-t border-border-strong space-y-3 print-break-inside-avoid">
                  <ul className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs text-ink">
                    {[
                      copy.bringPen,
                      copy.bringOriginals,
                      copy.bringCopies,
                    ].map((item) => (
                      <li key={item} className="flex items-center gap-2">
                        <span
                          className="w-3.5 h-3.5 rounded-sm border-2 border-brand shrink-0"
                          aria-hidden="true"
                        />
                        {item}
                      </li>
                    ))}
                  </ul>
                  <p className="text-[11px] text-ink-subtle leading-relaxed">
                    {copy.disclaimer}
                  </p>
                </footer>
              </article>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

