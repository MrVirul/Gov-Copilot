'use client';

import { useEffect } from 'react';
import { AlertTriangle, FileWarning, Upload, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { OodValidationResult } from '@/lib/types';

interface OodWarningModalProps {
  isOpen: boolean;
  result: OodValidationResult | null;
  fileName?: string;
  onUploadGovernmentDoc: () => void;
  onAnalyzeAnyway: () => void;
}

export default function OodWarningModal({
  isOpen,
  result,
  fileName,
  onUploadGovernmentDoc,
  onAnalyzeAnyway,
}: OodWarningModalProps) {
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onUploadGovernmentDoc();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onUploadGovernmentDoc]);

  return (
    <AnimatePresence>
      {isOpen && result && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ood-warning-title"
          aria-describedby="ood-warning-message"
          className="no-print fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onUploadGovernmentDoc}
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px]"
            aria-hidden="true"
          />

          {/* Modal Card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-2xl overflow-hidden"
          >
            {/* GOV.LK Portal Header with Warning Accent */}
            <div className="px-5 py-4 bg-[#015989] text-white flex items-center justify-between gap-3 border-b border-[#033f61]">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-[3px] bg-amber-400/20 border border-amber-300/40 flex items-center justify-center shrink-0">
                  <AlertTriangle
                    className="w-4 h-4 text-amber-300"
                    aria-hidden="true"
                  />
                </div>
                <span className="text-xs font-bold uppercase tracking-wider text-white truncate">
                  Document Relevance Check
                </span>
              </div>
              <button
                type="button"
                onClick={onUploadGovernmentDoc}
                aria-label="Close warning dialog"
                className="p-1.5 text-white/80 hover:text-white hover:bg-[#005180] rounded-[3px] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7accfc]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 space-y-4">
              <div className="flex items-start gap-3.5">
                <div className="w-11 h-11 rounded-full bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0 mt-0.5">
                  <AlertTriangle
                    className="w-5 h-5 text-[#D97706]"
                    aria-hidden="true"
                  />
                </div>
                <div className="space-y-1.5 min-w-0">
                  <h2
                    id="ood-warning-title"
                    className="text-lg font-bold text-[#015989] leading-snug"
                  >
                    {result.warningTitle}
                  </h2>
                  <p
                    id="ood-warning-message"
                    className="text-sm text-slate-600 leading-relaxed"
                  >
                    {result.warningMessage}
                  </p>
                </div>
              </div>

              {/* Detected Document Badge */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-900 border border-amber-200">
                  <FileWarning
                    className="w-3.5 h-3.5 text-[#D97706] shrink-0"
                    aria-hidden="true"
                  />
                  <span>Detected: {result.documentTypeDetected}</span>
                </span>
                {fileName && (
                  <span className="text-xs text-slate-500 truncate max-w-[200px]">
                    {fileName}
                  </span>
                )}
              </div>

              {/* Actions */}
              <div className="pt-3 border-t border-slate-100 flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={onUploadGovernmentDoc}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#015989] hover:bg-[#005180] active:bg-[#033f61] rounded-[3px] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0178ba]"
                >
                  <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Upload a Government Document</span>
                </button>

                <button
                  type="button"
                  onClick={onAnalyzeAnyway}
                  className="w-full inline-flex items-center justify-center px-4 py-2 text-xs font-medium text-[#464646] hover:text-[#015989] hover:bg-[#efefef] rounded-[3px] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0178ba]"
                >
                  Analyze Anyway
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
