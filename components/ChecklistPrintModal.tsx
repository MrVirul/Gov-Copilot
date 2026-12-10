'use client';

import { useState } from 'react';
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
import { computeReadinessScore } from './StepVerification';
import type {
  DocumentVerificationResult,
  FormAnalysis,
} from '@/lib/types';

interface ChecklistPrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  analysis: FormAnalysis;
  verifications: Record<string, DocumentVerificationResult>;
}

export default function ChecklistPrintModal({
  isOpen,
  onClose,
  analysis,
  verifications,
}: ChecklistPrintModalProps) {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const metrics = computeReadinessScore(analysis, verifications);
  const generatedDate = new Date().toLocaleDateString('en-LK', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const buildPlainTextSummary = () => {
    const lines: string[] = [
      'RAJASEVA — OFFICE VISIT CHECKLIST',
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
        `${idx + 1}. [${tag}] ${doc.docName} (${doc.isMandatory ? 'Mandatory' : 'Optional'})`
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
      'Privacy Note: Prepared in-memory with RajaSeva. Bring originals + clear photocopies and a black pen.'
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
    link.download = `rajaseva-checklist-${analysis.formTitle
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
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="checklist-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-900/50 backdrop-blur-[2px] print:static print:p-0 print:bg-white"
    >
      <div className="bg-white border border-slate-200 rounded-xl shadow-2xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden print:max-w-none print:max-h-none print:shadow-none print:border-none">
        {/* Modal Header (hidden in print) */}
        <div className="no-print px-6 py-4 bg-[#0F2942] text-white flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <Landmark className="w-5 h-5 text-[#F59E0B] shrink-0" aria-hidden="true" />
            <h2
              id="checklist-modal-title"
              className="text-base font-semibold truncate"
            >
              Office Visit Checklist
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-100 bg-white/10 hover:bg-white/20 rounded-md transition-colors cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-300" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleDownloadTxt}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-100 bg-white/10 hover:bg-white/20 rounded-md transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Save .txt</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#D97706] hover:bg-[#B45309] rounded-md transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / PDF</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close checklist modal"
              className="p-1.5 text-slate-300 hover:text-white rounded-md cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Document Body */}
        <div className="p-6 sm:p-8 overflow-y-auto space-y-6 text-slate-900">
          {/* Print Header */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-slate-200">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-[#D97706]">
                RajaSeva — Sri Lankan GovForm Copilot
              </p>
              <h3 className="text-xl font-bold text-[#0F2942]">
                {analysis.formTitle}
              </h3>
              <p className="text-sm text-slate-600">
                {analysis.issuingDepartment} · Prepared {generatedDate}
              </p>
            </div>

            <div className="sm:text-right font-mono tabular-nums shrink-0">
              <p className="text-xs text-slate-500">Trip Readiness Score</p>
              <p className="text-2xl font-bold text-[#0F2942]">{metrics.score}%</p>
              <p className="text-xs text-slate-600">
                Est. Visit: {analysis.estimatedOfficeTime}
              </p>
            </div>
          </div>

          {/* Summary */}
          <div className="space-y-1.5">
            <h4 className="text-xs font-semibold text-slate-500">
              Overview
            </h4>
            <p className="text-sm text-slate-700 leading-relaxed">
              {analysis.plainLanguageSummary}
            </p>
          </div>

          {/* Documents Checklist */}
          <div className="space-y-3">
            <h4 className="text-sm font-bold text-[#0F2942]">
              Documents to Carry ({metrics.verifiedTotal}/{metrics.totalDocs} Verified)
            </h4>
            <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
              {analysis.requiredDocuments.map((doc) => {
                const v = verifications[doc.id];
                const Icon =
                  v?.status === 'VERIFIED'
                    ? CheckCircle2
                    : v?.status === 'NEEDS_ATTENTION'
                      ? AlertTriangle
                      : v?.status === 'WRONG_DOCUMENT'
                        ? XCircle
                        : Circle;

                const iconColor =
                  v?.status === 'VERIFIED'
                    ? 'text-emerald-600'
                    : v?.status === 'NEEDS_ATTENTION'
                      ? 'text-amber-600'
                      : v?.status === 'WRONG_DOCUMENT'
                        ? 'text-rose-600'
                        : 'text-slate-400';

                return (
                  <div
                    key={doc.id}
                    className="p-3.5 flex items-start gap-3 print-break-inside-avoid"
                  >
                    <Icon
                      className={`w-4 h-4 mt-0.5 shrink-0 ${iconColor}`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-900">
                          {doc.docName}
                        </span>
                        <span className="text-xs text-slate-500 font-mono">
                          {doc.isMandatory ? 'Mandatory' : 'Optional'} ·{' '}
                          {v ? v.status.replace('_', ' ') : 'Pending'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600">{doc.whyNeeded}</p>
                      {v?.feedback && (
                        <p className="text-xs text-slate-800 font-medium pt-1">
                          Note: {v.feedback}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Field Reminders */}
          <div className="space-y-3">
            <h4 className="text-sm font-bold text-[#0F2942]">
              Form Filling Reminders
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {analysis.fieldsExplained.map((field, idx) => (
                <div
                  key={`${field.fieldName}-${idx}`}
                  className="p-3 border border-slate-200 rounded-lg space-y-1 print-break-inside-avoid"
                >
                  <p className="text-xs font-semibold text-[#0F2942]">
                    {String(idx + 1).padStart(2, '0')}. {field.fieldName}
                  </p>
                  <p className="text-xs text-slate-700">{field.whatToWrite}</p>
                  <p className="text-[11px] text-amber-800">
                    Avoid: {field.commonMistake}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <p className="text-xs text-slate-500 pt-3 border-t border-slate-200">
            Reminder: Carry a black ink pen, original certificates, and at least one
            clear photocopy of each document. Generated in-memory by RajaSeva without
            storing personal files.
          </p>
        </div>
      </div>
    </div>
  );
}
