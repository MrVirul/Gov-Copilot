'use client';

import { Loader2, MessageSquareText, Trash2 } from 'lucide-react';
import { LANGUAGE_OPTIONS, UI_COPY } from '@/lib/presets';
import type { LanguageCode } from '@/lib/types';

interface HeaderProps {
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  onOpenHelper: () => void;
  onWipeSessionData: () => void;
  isReanalyzingLanguage: boolean;
}

const PORTAL_TAGLINE: Record<LanguageCode, string> = {
  en: 'Smart Gateway to Sri Lankan Government Forms',
  si: 'ශ්‍රී ලංකා රජයේ පෝරම සඳහා ස්මාර්ට් පිවිසුම',
  ta: 'இலங்கை அரசுப் படிவங்களுக்கான ஸ்மார்ட் நுழைவாயில்',
};

const TOP_BAR_LINKS: Record<
  LanguageCode,
  { about: string; services: string; gic: string; portal: string }
> = {
  en: {
    about: 'About Sri Lanka',
    services: 'Online Services',
    gic: 'GIC - 1919',
    portal: 'GOV.LK',
  },
  si: {
    about: 'ශ්‍රී ලංකාව පිළිබඳව',
    services: 'මාර්ගගත සේවා',
    gic: 'GIC - 1919',
    portal: 'GOV.LK',
  },
  ta: {
    about: 'இலங்கை பற்றி',
    services: 'இணைய சேவைகள்',
    gic: 'GIC - 1919',
    portal: 'GOV.LK',
  },
};

function LanguageSwitcher({
  language,
  onLanguageChange,
  disabled,
  label,
}: {
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  disabled: boolean;
  label: string;
}) {
  return (
    <nav aria-label={label} className="flex items-center">
      <ul className="flex items-center">
        {LANGUAGE_OPTIONS.map((opt, idx) => {
          const active = language === opt.code;
          const isLast = idx === LANGUAGE_OPTIONS.length - 1;
          return (
            <li
              key={opt.code}
              className={!isLast ? 'border-r border-[#aaaaaa]' : ''}
            >
              <button
                type="button"
                disabled={disabled}
                onClick={() => onLanguageChange(opt.code)}
                aria-pressed={active}
                className={`min-h-9 px-3 sm:px-3.5 py-1.5 text-xs sm:text-[13px] leading-none whitespace-nowrap cursor-pointer transition-colors disabled:cursor-wait focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B35] ${
                  active
                    ? 'text-white font-bold underline decoration-[#FF6B35] decoration-2 underline-offset-4'
                    : 'text-[#d4d4d4] hover:text-white hover:bg-[#111111]'
                }`}
              >
                {opt.label}
              </button>
            </li>
          );
        })}
      </ul>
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
  const topLinks = TOP_BAR_LINKS[language];

  return (
    <header className="no-print sticky top-0 z-30 bg-[#ededed] border-b border-[#dcdcdc]">
      {/* Subtle 3px third-color brand accent bar */}
      <div aria-hidden="true" className="h-[3px] w-full bg-[#FF6B35]" />

      {/* Tier 1: Official GOV.LK Charcoal Top Utility Bar (#464646) */}
      <div className="bg-[#464646] text-white">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 flex items-center justify-between gap-3 min-h-[44px]">
          <ul className="hidden md:flex items-center text-[13px]">
            <li>
              <a
                href="https://www.gov.lk/sri-lanka/country-overview"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center min-h-[44px] px-3.5 text-white hover:bg-[#111111] transition-colors"
              >
                {topLinks.about}
              </a>
            </li>
            <li>
              <a
                href="https://www.gov.lk/government/eservices"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center min-h-[44px] px-3.5 text-white hover:bg-[#111111] transition-colors"
              >
                {topLinks.services}
              </a>
            </li>
            <li>
              <a
                href="https://www.gic.gov.lk/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center min-h-[44px] px-3.5 text-white hover:bg-[#111111] transition-colors"
              >
                {topLinks.gic}
              </a>
            </li>
            <li>
              <a
                href="https://www.gov.lk/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center min-h-[44px] px-3.5 text-white hover:bg-[#111111] transition-colors"
              >
                {topLinks.portal}
              </a>
            </li>
          </ul>

          <div className="flex items-center justify-between md:justify-end gap-2.5 w-full md:w-auto">
            <span className="md:hidden text-xs font-semibold text-[#e5e5e5] tracking-wide">
              GOV.LK · Copilot
            </span>
            <div className="flex items-center gap-2">
              {isReanalyzingLanguage && (
                <Loader2
                  className="w-3.5 h-3.5 animate-spin text-[#7accfc]"
                  aria-label={copy.translatingLabel}
                />
              )}
              <LanguageSwitcher
                language={language}
                onLanguageChange={onLanguageChange}
                disabled={isReanalyzingLanguage}
                label={copy.languageNavLabel}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Tier 2: Official GOV.LK Logo & Action Identity Strip (#ededed) */}
      <div className="bg-[#ededed]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-3 sm:py-3.5 flex items-center justify-between gap-4">
          <a
            href="#top"
            className="flex items-center gap-3 min-w-0 rounded-[3px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0178ba]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/sri-lanka-emblem.svg"
              alt="Government of Sri Lanka Emblem"
              width={36}
              height={51}
              className="h-11 sm:h-12 w-auto object-contain shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-baseline gap-1.5">
                <span className="font-display text-lg sm:text-[21px] font-bold tracking-tight text-[#015989] leading-none">
                  GOV-COPILOT
                </span>
                <span className="hidden sm:inline text-xs font-mono font-semibold text-[#464646]">
                  .lk
                </span>
              </div>
              <p className="text-xs sm:text-[13px] font-medium text-black leading-snug mt-0.5 truncate">
                {PORTAL_TAGLINE[language]}
              </p>
            </div>
          </a>

          <div className="flex items-center gap-2 shrink-0">
            <div className="relative group">
              <button
                type="button"
                onClick={onWipeSessionData}
                title={copy.wipeSessionTooltip}
                aria-label={copy.wipeSessionData}
                aria-describedby="wipe-session-tooltip"
                className="inline-flex items-center justify-center gap-1.5 min-h-10 px-3 text-xs font-semibold text-[#464646] bg-white border border-[#cccccc] hover:bg-[#464646] hover:text-white hover:border-[#464646] rounded-[3px] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0178ba]"
              >
                <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="hidden lg:inline">{copy.wipeSessionData}</span>
              </button>
              <span
                id="wipe-session-tooltip"
                role="tooltip"
                className="pointer-events-none absolute right-0 top-full z-50 mt-2 hidden w-64 sm:w-72 rounded-[3px] border border-[#033f61] bg-[#015989] p-3 text-left text-xs font-normal leading-relaxed text-white shadow-elevated group-hover:block group-focus-within:block"
              >
                {copy.wipeSessionTooltip}
              </span>
            </div>

            <button
              type="button"
              onClick={onOpenHelper}
              className="inline-flex items-center gap-2 min-h-10 px-4 text-xs sm:text-[13px] font-semibold text-white bg-[#FF6B35] hover:bg-[#e55824] active:bg-[#cc4a1b] rounded-[3px] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0178ba] focus-visible:ring-offset-2"
            >
              <MessageSquareText className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">{copy.askHelper}</span>
              <span className="sm:hidden">{copy.helperShort}</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
