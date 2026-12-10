'use client';

import { Check } from 'lucide-react';
import { motion } from 'motion/react';
import { UI_COPY } from '@/lib/presets';
import type { LanguageCode } from '@/lib/types';

interface ProgressRailProps {
  language: LanguageCode;
  hasAnalysis: boolean;
  currentStep: 1 | 2 | 3;
  readinessScore: number | null;
  onGoStep1: () => void;
  onGoStep2: () => void;
  onGoStep3: () => void;
}

const stripPrefix = (label: string) => label.replace(/^\s*\d+\.\s*/, '');

export default function ProgressRail({
  language,
  hasAnalysis,
  currentStep,
  readinessScore,
  onGoStep1,
  onGoStep2,
  onGoStep3,
}: ProgressRailProps) {
  const copy = UI_COPY[language];

  const steps = [
    { n: 1, label: stripPrefix(copy.step1Label), onClick: onGoStep1, enabled: true },
    { n: 2, label: stripPrefix(copy.step2Label), onClick: onGoStep2, enabled: hasAnalysis },
    { n: 3, label: stripPrefix(copy.step3Label), onClick: onGoStep3, enabled: hasAnalysis },
  ];

  return (
    <div className="no-print bg-surface/85 backdrop-blur-md border-b border-border-subtle">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-center gap-3">
        <ol
          aria-label={copy.progressLabel}
          className="flex items-center justify-center gap-1.5 sm:gap-3 overflow-x-auto scrollbar-none"
        >
          {steps.map((s, i) => {
            const done = hasAnalysis && s.n < currentStep;
            const active = s.n === currentStep;
            return (
              <li key={s.n} className="flex items-center gap-1.5 sm:gap-3 shrink-0">
                <button
                  type="button"
                  disabled={!s.enabled}
                  onClick={s.onClick}
                  aria-current={active ? 'step' : undefined}
                  className={`group relative inline-flex items-center gap-2 min-h-10 pl-1.5 pr-3.5 rounded-full text-xs sm:text-[13px] font-semibold whitespace-nowrap transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                    s.enabled ? 'cursor-pointer' : 'cursor-not-allowed'
                  } ${
                    active
                      ? 'text-brand bg-brand/[0.06] ring-1 ring-brand/15'
                      : done
                        ? 'text-status-verified hover:bg-emerald-50/80'
                        : s.enabled
                          ? 'text-ink-muted hover:bg-surface-sunken'
                          : 'text-slate-500 opacity-75'
                  }`}
                >
                  <span
                    className={`flex items-center justify-center w-6 h-6 rounded-full text-[11px] font-bold shrink-0 transition-colors ${
                      active
                        ? 'bg-brand text-amber-300 shadow-xs'
                        : done
                          ? 'bg-status-verified text-white'
                          : 'bg-surface-sunken text-ink-subtle ring-1 ring-border-strong'
                    }`}
                  >
                    {done ? (
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      s.n
                    )}
                  </span>
                  <span className={active ? 'inline' : 'hidden sm:inline'}>{s.label}</span>
                </button>
                {i < steps.length - 1 && (
                  <span
                    aria-hidden="true"
                    className={`w-5 sm:w-10 h-[1.5px] rounded-full shrink-0 transition-colors ${
                      s.n < currentStep ? 'bg-status-verified/60' : 'bg-border-strong/80'
                    }`}
                  />
                )}
              </li>
            );
          })}
        </ol>

        {hasAnalysis && currentStep >= 2 && readinessScore !== null && (
          <motion.span
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold tabular-nums ring-1 ${
              readinessScore >= 85
                ? 'bg-emerald-50 text-status-verified ring-emerald-200'
                : readinessScore >= 40
                  ? 'bg-amber-50 text-status-attention ring-amber-200'
                  : 'bg-surface-sunken text-ink-muted ring-border-subtle'
            }`}
            aria-label={`Readiness ${readinessScore} percent`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-current" aria-hidden="true" />
            {readinessScore}%
          </motion.span>
        )}
      </div>
    </div>
  );
}
