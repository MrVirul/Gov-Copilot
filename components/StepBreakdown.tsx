'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  PenLine,
  Clock,
  Search,
  Volume2,
  VolumeX,
  RotateCcw,
} from 'lucide-react';
import { motion } from 'motion/react';
import { LANGUAGE_OPTIONS, UI_COPY } from '@/lib/presets';
import { fmt } from '@/lib/ui-copy-extra';
import type { FormAnalysis, LanguageCode } from '@/lib/types';

interface StepBreakdownProps {
  analysis: FormAnalysis;
  language: LanguageCode;
  isReanalyzing: boolean;
  onSwitchForm: () => void;
}

export default function StepBreakdown({
  analysis,
  language,
  isReanalyzing,
  onSwitchForm,
}: StepBreakdownProps) {
  const copy = UI_COPY[language];
  const [searchQuery, setSearchQuery] = useState('');
  const [isSpeaking, setIsSpeaking] = useState(false);

  // Stop speech when unmounting or when analysis/language changes
  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [analysis.formTitle, language]);

  const handleToggleSpeak = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }

    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }

    window.speechSynthesis.cancel();
    const langMeta =
      LANGUAGE_OPTIONS.find((l) => l.code === language) ?? LANGUAGE_OPTIONS[0];

    const spokenText = [
      analysis.formTitle,
      analysis.issuingDepartment,
      analysis.plainLanguageSummary,
      `${copy.officeTimeLabel}: ${analysis.estimatedOfficeTime}`,
    ].join('. ');

    const utterance = new SpeechSynthesisUtterance(spokenText);
    utterance.lang = langMeta.speechLang;
    utterance.rate = 0.96;

    // Pick best matching voice if installed
    const voices = window.speechSynthesis.getVoices();
    const langPrefix = langMeta.speechLang.split('-')[0].toLowerCase();
    const matchedVoice =
      voices.find((v) => v.lang.toLowerCase() === langMeta.speechLang.toLowerCase()) ??
      voices.find((v) => v.lang.toLowerCase().startsWith(langPrefix));
    if (matchedVoice) {
      utterance.voice = matchedVoice;
    }

    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  const filteredFields = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return analysis.fieldsExplained;
    return analysis.fieldsExplained.filter(
      (f) =>
        f.fieldName.toLowerCase().includes(q) ||
        f.whatToWrite.toLowerCase().includes(q) ||
        f.commonMistake.toLowerCase().includes(q)
    );
  }, [analysis.fieldsExplained, searchQuery]);

  const speechSupported =
    typeof window !== 'undefined' && 'speechSynthesis' in window;


  return (
    <section
      aria-labelledby="step2-heading"
      className={`space-y-8 transition-opacity duration-200 ${
        isReanalyzing ? 'opacity-60 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Form Overview — GOV.LK official institutional card */}
      <div className="bg-surface border border-border-subtle rounded-[3px] shadow-card overflow-hidden">
        {/* Zone 1: GOV.LK cerulean banner header */}
        <div className="bg-[#0178ba] text-white px-5 sm:px-7 py-5 flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[3px] bg-[#015989] border border-white/20 text-xs font-medium">
                <Building2 className="w-3.5 h-3.5 text-[#7accfc]" aria-hidden="true" />
                <span className="truncate">{analysis.issuingDepartment}</span>
              </span>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#e9ecef]">
                {copy.step2Label}
              </span>
            </div>
            <h2
              id="step2-heading"
              className="text-2xl sm:text-[28px] font-bold tracking-tight text-balance leading-tight"
            >
              {analysis.formTitle}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {speechSupported && (
              <button
                type="button"
                onClick={handleToggleSpeak}
                aria-pressed={isSpeaking}
                className={`inline-flex items-center gap-2 min-h-10 px-4 text-sm font-semibold rounded-[3px] transition whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                  isSpeaking
                    ? 'bg-[#7accfc] text-[#033f61]'
                    : 'bg-white text-[#015989] hover:bg-[#e6f3fa]'
                }`}
              >
                {isSpeaking ? (
                  <>
                    <span className="flex items-end gap-0.5 h-4" aria-hidden="true">
                      {[0, 1, 2, 3].map((b) => (
                        <motion.span
                          key={b}
                          className="w-0.5 rounded-full bg-[#033f61]"
                          animate={{ height: ['30%', '100%', '45%', '85%', '30%'] }}
                          transition={{
                            duration: 1.1,
                            repeat: Infinity,
                            delay: b * 0.12,
                            ease: 'easeInOut',
                          }}
                          style={{ height: '40%' }}
                        />
                      ))}
                    </span>
                    <span>{copy.stopReading}</span>
                    <VolumeX className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </>
                ) : (
                  <>
                    <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{copy.readAloud}</span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={onSwitchForm}
              className="inline-flex items-center gap-1.5 min-h-10 px-4 text-sm font-semibold text-white bg-[#015989] hover:bg-[#005180] border border-white/20 rounded-[3px] transition whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{copy.startOverBtn}</span>
            </button>
          </div>
        </div>

        {/* Zone 2: summary + key metrics */}
        <div className="p-5 sm:p-7 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#015989]">
              {copy.summaryHeading}
            </h3>
            <p className="text-[15px] text-ink leading-relaxed">
              {analysis.plainLanguageSummary}
            </p>
          </div>

          <div className="lg:col-span-4 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-3">
            <div className="rounded-[3px] bg-[#e6f3fa] border border-[#0178ba]/25 p-4 flex items-start gap-3 sm:col-span-3 lg:col-span-1">
              <Clock className="w-5 h-5 text-[#015989] mt-0.5 shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-xs text-ink-muted">{copy.officeTimeLabel}</p>
                <p className="text-sm font-bold text-[#015989] font-mono tabular-nums mt-0.5">
                  {analysis.estimatedOfficeTime}
                </p>
              </div>
            </div>
            <div className="rounded-[3px] bg-[#efefef] border border-[#dcdcdc] p-3 sm:col-span-3 flex items-center gap-2 text-xs text-ink-muted font-mono tabular-nums lg:col-span-1">
              <span className="font-bold text-[#015989] text-base">
                {analysis.fieldsExplained.length}
              </span>
              <span>{copy.trickyCount}</span>
              <span aria-hidden="true">·</span>
              <span className="font-bold text-[#015989] text-base">
                {analysis.requiredDocuments.length}
              </span>
              <span>{copy.docsCount}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Tricky Fields Explained */}
      <div className="bg-surface border border-border-subtle rounded-[3px] overflow-hidden">
        <div className="bg-[#efefef] border-b border-[#dcdcdc] px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-[17px] sm:text-[19px] font-bold uppercase tracking-wide text-[#015989]">
              {copy.trickyFieldsHeading}
            </h3>
            <p className="text-xs sm:text-sm text-ink-muted mt-0.5">
              {copy.trickyFieldsSub}
            </p>
          </div>

          <div className="relative w-full sm:w-72 flex items-center">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={copy.searchFieldsPlaceholder}
              aria-label={copy.searchFieldsPlaceholder}
              className="w-full min-h-10 pl-3 pr-10 text-sm bg-white border border-[#cccccc] rounded-[3px] text-ink placeholder:text-[#68a3cf] placeholder:italic focus:outline-none focus:ring-2 focus:ring-[#0178ba]/40 focus:border-[#0178ba]"
            />
            <span
              className="pointer-events-none absolute right-0 inset-y-0 w-9 bg-[#464646] text-white rounded-r-[3px] flex items-center justify-center"
              aria-hidden="true"
            >
              <Search className="w-4 h-4" />
            </span>
          </div>
        </div>

        <div className="p-5 sm:p-6">
          {filteredFields.length === 0 ? (
            <div className="bg-[#fafafa] border border-[#dcdcdc] rounded-[3px] p-8 text-center text-sm text-ink-muted">
              {fmt(copy.noFieldsMatch, { q: searchQuery })}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredFields.map((field, idx) => (
                <article
                  key={`${field.fieldName}-${idx}`}
                  className="bg-white border border-[#dcdcdc] rounded-[3px] shadow-card overflow-hidden flex flex-col transition hover:border-[#0178ba]"
                >
                  <header className="px-4 pt-4 pb-3 flex items-start gap-3 border-b border-[#ededed] bg-[#fafafa]">
                    <span className="flex items-center justify-center w-7 h-7 rounded-[3px] bg-[#015989] text-white font-mono text-xs font-bold shrink-0">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <h4 className="text-[15px] font-bold text-[#015989] leading-snug pt-0.5">
                      {field.fieldName}
                    </h4>
                  </header>

                  <div className="px-4 pt-4 pb-3 flex-1">
                    <div className="rounded-[3px] bg-emerald-50/80 border border-emerald-200 border-l-4 border-l-status-verified p-3 space-y-1">
                      <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-status-verified">
                        <PenLine className="w-3.5 h-3.5" aria-hidden="true" />
                        {copy.whatToWrite}
                      </p>
                      <p className="text-sm text-ink leading-relaxed">{field.whatToWrite}</p>
                    </div>
                  </div>

                  <div className="px-4 pb-4">
                    <div className="rounded-[3px] bg-amber-50 border border-amber-200 border-l-4 border-l-status-attention p-3 space-y-1">
                      <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-status-attention">
                        <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                        {copy.commonMistake}
                      </p>
                      <p className="text-sm text-ink leading-relaxed">{field.commonMistake}</p>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

