'use client';

import { Landmark, Loader2, MessageSquareText, Trash2 } from 'lucide-react';
import { motion } from 'motion/react';
import { LANGUAGE_OPTIONS, UI_COPY } from '@/lib/presets';
import type { LanguageCode } from '@/lib/types';

interface HeaderProps {
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  onOpenHelper: () => void;
  onWipeSessionData: () => void;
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
      className={`relative flex items-center gap-0.5 p-0.5 bg-white/[0.08] border border-white/15 rounded-md ${className}`}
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
            className={`relative flex-1 sm:flex-none min-h-9 px-3.5 py-1.5 text-xs sm:text-[13px] font-medium rounded-[5px] whitespace-nowrap cursor-pointer transition-colors disabled:cursor-wait focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
              active ? 'text-brand font-semibold' : 'text-slate-200 hover:text-white'
            }`}
          >
            {active && (
              <motion.span
                layoutId={`lang-pill-${idSuffix}`}
                className="absolute inset-0 rounded-[5px] bg-white"
                transition={{ type: 'spring', stiffness: 460, damping: 36 }}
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
  onWipeSessionData,
  isReanalyzingLanguage,
}: HeaderProps) {
  const copy = UI_COPY[language];

  return (
    <header className="no-print sticky top-0 z-30 bg-[#071A33] text-white border-b border-white/10">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
        <div className="h-16 flex items-center justify-between gap-4">
          <a
            href="#top"
            className="flex items-center gap-2.5 text-[17px] font-bold tracking-tight text-white whitespace-nowrap shrink-0 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <Landmark className="w-5 h-5 text-amber-400 shrink-0" aria-hidden="true" />
            <span className="font-display">Gov-Copilot</span>
            <span className="hidden sm:inline-block text-[10px] font-mono font-medium uppercase tracking-widest text-amber-300/90 border-l border-white/20 pl-2.5">
              Sri Lanka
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

          <div className="flex items-center gap-2 shrink-0">
            <div className="relative group">
              <button
                type="button"
                onClick={onWipeSessionData}
                title={copy.wipeSessionTooltip}
                aria-label={copy.wipeSessionData}
                aria-describedby="wipe-session-tooltip"
                className="inline-flex items-center justify-center gap-1.5 min-h-10 px-2.5 lg:px-3 text-xs font-semibold text-slate-100 hover:text-white hover:bg-white/10 rounded-md transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="hidden lg:inline">{copy.wipeSessionData}</span>
              </button>
              <span
                id="wipe-session-tooltip"
                role="tooltip"
                className="pointer-events-none absolute right-0 top-full z-50 mt-2 hidden w-64 sm:w-72 rounded-lg border border-white/15 bg-[#071A33] p-3 text-left text-xs font-normal leading-relaxed text-white shadow-elevated group-hover:block group-focus-within:block"
              >
                {copy.wipeSessionTooltip}
              </span>
            </div>
            <button
              type="button"
              onClick={onOpenHelper}
              className="inline-flex items-center gap-2 min-h-10 px-4 text-xs sm:text-sm font-semibold text-[#071A33] bg-amber-400 hover:bg-amber-300 active:bg-amber-500 rounded-md transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#071A33]"
            >
              <MessageSquareText className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">{copy.askHelper}</span>
              <span className="sm:hidden">{copy.helperShort}</span>
            </button>
          </div>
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
