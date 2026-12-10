'use client';

import { Landmark, MessageSquareText } from 'lucide-react';
import { LANGUAGE_OPTIONS, UI_COPY } from '@/lib/presets';
import type { LanguageCode } from '@/lib/types';

interface HeaderProps {
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  onOpenHelper: () => void;
  isReanalyzingLanguage: boolean;
}

export default function Header({
  language,
  onLanguageChange,
  onOpenHelper,
  isReanalyzingLanguage,
}: HeaderProps) {
  const copy = UI_COPY[language];

  return (
    <header className="no-print sticky top-0 z-30 bg-[#0F2942] text-white border-b border-white/10">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Brand wordmark (single line, clean) */}
        <a
          href="#top"
          className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D97706] rounded"
        >
          <Landmark className="w-5 h-5 text-[#F59E0B] shrink-0" aria-hidden="true" />
          <span>RajaSeva</span>
        </a>

        {/* Zone 2: Interactive Language Segmented Control */}
        <nav
          aria-label="Language selection"
          className="flex items-center gap-1 p-1 bg-white/10 rounded-lg overflow-x-auto"
        >
          {LANGUAGE_OPTIONS.map((opt) => {
            const active = language === opt.code;
            return (
              <button
                key={opt.code}
                type="button"
                disabled={isReanalyzingLanguage}
                onClick={() => onLanguageChange(opt.code)}
                aria-pressed={active}
                className={`px-2.5 sm:px-3 py-1.5 text-xs sm:text-[13px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F59E0B] ${
                  active
                    ? 'bg-white text-[#0F2942] shadow-xs'
                    : 'text-slate-200 hover:text-white hover:bg-white/10'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Primary Header Action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenHelper}
            className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#D97706] hover:bg-[#B45309] active:bg-[#92400E] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <MessageSquareText className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">{copy.askHelper}</span>
            <span className="sm:hidden">Helper</span>
          </button>
        </div>
      </div>
    </header>
  );
}
