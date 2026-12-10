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
      className={`relative flex items-center gap-0.5 p-1 bg-white/10 ring-1 ring-white/10 rounded-full ${className}`}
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
            className={`relative flex-1 sm:flex-none min-h-11 sm:min-h-10 px-3 sm:px-3.5 py-1.5 text-xs sm:text-[13px] font-medium rounded-full whitespace-nowrap cursor-pointer transition-colors disabled:cursor-wait focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
              active ? 'text-brand' : 'text-slate-200 hover:text-white'
            }`}
          >
            {active && (
              <motion.span
                layoutId={`lang-pill-${idSuffix}`}
                className="absolute inset-0 rounded-full bg-white shadow-card"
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
    <header className="no-print sticky top-0 z-30 glass-dark text-white shadow-card">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
        <div className="h-16 sm:h-[72px] flex items-center justify-between gap-4">
          <a
            href="#top"
            className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <span className="flex items-center justify-center w-9 h-9 rounded-xl bg-white/10 ring-1 ring-white/15">
              <Landmark className="w-5 h-5 text-amber-400" aria-hidden="true" />
            </span>
            <span className="font-display">Gov-Copilot</span>
          </a>

          {/* Desktop / tablet language switcher */}
          <div className="hidden md:flex items-center gap-2">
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
            className="inline-flex items-center gap-2 min-h-11 px-4 text-sm font-semibold text-white bg-accent hover:bg-accent-strong active:scale-[0.98] rounded-full shadow-card transition shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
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
    </header>
  );
}
