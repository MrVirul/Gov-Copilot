'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Clock,
  Search,
  Volume2,
  VolumeX,
  RotateCcw,
} from 'lucide-react';
import { LANGUAGE_OPTIONS, UI_COPY } from '@/lib/presets';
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
      className={`space-y-6 transition-opacity duration-200 ${
        isReanalyzing ? 'opacity-60 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Form Overview Surface */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-7 space-y-5">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-semibold text-[#D97706]">
                {copy.step2Label}
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-slate-700 font-medium">
                {analysis.issuingDepartment}
              </span>
            </div>
            <h2
              id="step2-heading"
              className="text-xl sm:text-2xl font-bold text-[#0F2942] tracking-tight text-balance"
            >
              {analysis.formTitle}
            </h2>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
            {speechSupported && (
              <button
                type="button"
                onClick={handleToggleSpeak}
                className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2942] ${
                  isSpeaking
                    ? 'bg-[#D97706] text-white border-[#D97706]'
                    : 'bg-white text-[#0F2942] border-slate-300 hover:bg-slate-50'
                }`}
              >
                {isSpeaking ? (
                  <>
                    <VolumeX className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{copy.stopReading}</span>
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
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200/80 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2942]"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{copy.startOverBtn}</span>
            </button>
          </div>
        </div>

        {/* Summary & Key Office Metrics separated by hairline divider */}
        <div className="pt-4 border-t border-slate-200 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 space-y-1.5">
            <h3 className="text-xs font-semibold text-slate-500">
              {copy.summaryHeading}
            </h3>
            <p className="text-[15px] text-slate-700 leading-relaxed">
              {analysis.plainLanguageSummary}
            </p>
          </div>

          <div className="lg:col-span-4 lg:border-l lg:border-slate-200 lg:pl-6 flex flex-col justify-center gap-3">
            <div className="flex items-start gap-2.5">
              <Clock
                className="w-4 h-4 text-[#D97706] mt-0.5 shrink-0"
                aria-hidden="true"
              />
              <div>
                <p className="text-xs text-slate-500">{copy.officeTimeLabel}</p>
                <p className="text-sm font-semibold text-[#0F2942] font-mono tabular-nums mt-0.5">
                  {analysis.estimatedOfficeTime}
                </p>
              </div>
            </div>
            <div className="text-xs text-slate-500 flex items-center gap-2 font-mono tabular-nums">
              <span>{analysis.fieldsExplained.length} tricky fields</span>
              <span aria-hidden="true">·</span>
              <span>{analysis.requiredDocuments.length} supporting docs</span>
            </div>
          </div>
        </div>
      </div>

      {/* Tricky Fields Explained */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold text-[#0F2942]">
              {copy.trickyFieldsHeading}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Review these high-error sections carefully before writing on your form.
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={copy.searchFieldsPlaceholder}
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F2942]/20 focus:border-[#0F2942]"
            />
          </div>
        </div>

        {filteredFields.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
            No form fields match “{searchQuery}”.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredFields.map((field, idx) => (
              <article
                key={`${field.fieldName}-${idx}`}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <h4 className="text-[15px] font-semibold text-[#0F2942] flex items-baseline gap-2">
                    <span className="font-mono tabular-nums text-xs font-semibold text-[#D97706] shrink-0">
                      {String(idx + 1).padStart(2, '0')}.
                    </span>
                    <span>{field.fieldName}</span>
                  </h4>

                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-slate-500">
                      {copy.whatToWrite}
                    </p>
                    <p className="text-sm text-slate-700 leading-relaxed">
                      {field.whatToWrite}
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-start gap-2.5">
                  <AlertTriangle
                    className="w-4 h-4 text-[#D97706] mt-0.5 shrink-0"
                    aria-hidden="true"
                  />
                  <div className="space-y-0.5 text-xs leading-relaxed">
                    <span className="font-semibold text-amber-900">
                      {copy.commonMistake}:{' '}
                    </span>
                    <span className="text-slate-700">{field.commonMistake}</span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
