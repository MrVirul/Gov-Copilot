'use client';

import { Landmark, Loader2, MessageSquareText } from 'lucide-react';
import { motion } from 'motion/react';
import { LANGUAGE_OPTIONS, UI_COPY } from '@/lib/presets';
import type { LanguageCode } from '@/lib/types';

interface HeaderProps {
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  onOpenHelper: () => void;
  isReanalyzingLanguage: boolean;
}

function LanguageSwitcher({
  language,
  onLanguageChange,
  disabled,
  idSuffix,
  label,
  className = '',
}: {
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  disabled: boolean;
  idSuffix: string;
  label: string;
  className?: string;
}) {
  return (
    <nav
      aria-label={label}
      className={`relative flex items-center gap-0.5 p-1 bg-white/[0.08] ring-1 ring-white/12 rounded-full ${className}`}
    >
      {LANGUAGE_OPTIONS.map((opt) => {
        const active = language === opt.code;
        return (
          <button
            key={opt.code}
            type="button"
            disabled={disabled}
            onClick={() => onLanguageChange(opt.code)}
            aria-pressed={active}
            className={`relative flex-1 sm:flex-none min-h-10 sm:min-h-9 px-3.5 sm:px-4 py-1.5 text-xs sm:text-[13px] font-semibold rounded-full whitespace-nowrap cursor-pointer transition-colors disabled:cursor-wait focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
              active ? 'text-brand' : 'text-slate-200 hover:text-white'
            }`}
          >
            {active && (
              <motion.span
                layoutId={`lang-pill-${idSuffix}`}
                className="absolute inset-0 rounded-full bg-white shadow-sm"
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
              />
            )}
            <span className="relative z-10">{opt.label}</span>
          </button>
        );
      })}
    </nav>
  );
}

export default function Header({
  language,
  onLanguageChange,
  onOpenHelper,
  isReanalyzingLanguage,
}: HeaderProps) {
  const copy = UI_COPY[language];

  return (
    <header className="no-print sticky top-0 z-30 glass-dark text-white">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
        <div className="h-16 sm:h-[72px] flex items-center justify-between gap-4">
          <a
            href="#top"
            className="group flex items-center gap-3 text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <span className="flex items-center justify-center w-9 h-9 rounded-xl bg-gradient-to-br from-amber-400/25 to-amber-500/10 ring-1 ring-amber-400/40 shadow-inner transition-transform group-hover:scale-105">
              <Landmark className="w-5 h-5 text-amber-400" aria-hidden="true" />
            </span>
            <span className="flex items-center gap-2">
              <span className="font-display tracking-tight">Gov-Copilot</span>
              <span className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded-md bg-white/10 ring-1 ring-white/15 text-[10px] font-mono font-semibold uppercase tracking-wider text-amber-300">
                LK
              </span>
            </span>
          </a>

          {/* Desktop / tablet language switcher */}
          <div className="hidden md:flex items-center gap-2.5">
            {isReanalyzingLanguage && (
              <Loader2
                className="w-4 h-4 animate-spin text-amber-400"
                aria-label={copy.translatingLabel}
              />
            )}
            <LanguageSwitcher
              language={language}
              onLanguageChange={onLanguageChange}
              disabled={isReanalyzingLanguage}
              idSuffix="desktop"
              label={copy.languageNavLabel}
            />
          </div>

          <button
            type="button"
            onClick={onOpenHelper}
            className="inline-flex items-center gap-2 min-h-11 px-4 sm:px-5 text-sm font-bold text-[#071A33] bg-amber-400 hover:bg-amber-300 active:scale-[0.98] rounded-full shadow-[0_2px_12px_rgb(245_158_11/0.35)] transition shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#071A33]"
          >
            <MessageSquareText className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">{copy.askHelper}</span>
            <span className="sm:hidden">{copy.helperShort}</span>
          </button>
        </div>

        {/* Mobile compact sub-row */}
        <div className="md:hidden pb-3 flex items-center gap-2">
          <LanguageSwitcher
            language={language}
            onLanguageChange={onLanguageChange}
            disabled={isReanalyzingLanguage}
            idSuffix="mobile"
            label={copy.languageNavLabel}
            className="w-full"
          />
          {isReanalyzingLanguage && (
            <Loader2
              className="w-4 h-4 animate-spin text-amber-400 shrink-0"
              aria-label={copy.translatingLabel}
            />
          )}
        </div>
      </div>
      {/* Subtle Ceylon gold hairline accent */}
      <div
        aria-hidden="true"
        className="h-px w-full bg-gradient-to-r from-transparent via-amber-400/35 to-transparent"
      />
    </header>
  );
}
