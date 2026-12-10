'use client';

import { Check } from 'lucide-react';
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
    <div className="no-print bg-surface border-b border-border-subtle">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 flex items-center justify-between gap-4">
        <ol
          aria-label={copy.progressLabel}
          className="flex items-center gap-4 sm:gap-8 overflow-x-auto scrollbar-none"
        >
          {steps.map((s) => {
            const done = hasAnalysis && s.n < currentStep;
            const active = s.n === currentStep;
            return (
              <li key={s.n} className="shrink-0">
                <button
                  type="button"
                  disabled={!s.enabled}
                  onClick={s.onClick}
                  aria-current={active ? 'step' : undefined}
                  className={`relative inline-flex items-center gap-2.5 min-h-11 py-3 text-xs sm:text-[13px] whitespace-nowrap transition-colors border-b-2 -mb-px focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                    s.enabled ? 'cursor-pointer' : 'cursor-not-allowed'
                  } ${
                    active
                      ? 'border-[#071A33] text-brand font-semibold'
                      : done
                        ? 'border-transparent text-status-verified font-medium hover:text-brand'
                        : s.enabled
                          ? 'border-transparent text-ink-muted hover:text-brand'
                          : 'border-transparent text-slate-400'
                  }`}
                >
                  <span
                    className={`font-mono text-[11px] font-semibold tabular-nums ${
                      active
                        ? 'text-accent-strong'
                        : done
                          ? 'text-status-verified'
                          : 'text-slate-400'
                    }`}
                  >
                    {done ? (
                      <Check className="w-3.5 h-3.5 inline" aria-hidden="true" />
                    ) : (
                      `0${s.n}`
                    )}
                  </span>
                  <span>{s.label}</span>
                </button>
              </li>
            );
          })}
        </ol>

        {hasAnalysis && currentStep >= 2 && readinessScore !== null && (
          <span
            className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-mono font-semibold tabular-nums border ${
              readinessScore >= 85
                ? 'bg-emerald-50 text-status-verified border-emerald-200'
                : readinessScore >= 40
                  ? 'bg-amber-50 text-status-attention border-amber-200'
                  : 'bg-surface-sunken text-ink-muted border-border-subtle'
            }`}
            aria-label={`Readiness ${readinessScore} percent`}
          >
            {readinessScore}%
          </span>
        )}
      </div>
    </div>
  );
}
