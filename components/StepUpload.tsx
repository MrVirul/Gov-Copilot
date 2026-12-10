'use client';

import { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  BookOpenCheck,
  Check,
  CreditCard,
  FileCheck2,
  FileText,
  Loader2,
  Printer,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Stamp,
  Upload,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { FORM_PRESETS, UI_COPY } from '@/lib/presets';
import { encodeUploadedFile, type EncodedFile } from '@/lib/sample-docs';
import type { FormPreset, LanguageCode } from '@/lib/types';

interface StepUploadProps {
  language: LanguageCode;
  isAnalyzing: boolean;
  isValidatingOod: boolean;
  activePresetId: FormPreset['id'] | null;
  uploadedForm: EncodedFile | null;
  onSelectFile: (file: EncodedFile | null) => void;
  onAnalyzeUploaded: () => void;
  onAnalyzePreset: (preset: FormPreset) => void;
  onNotifyError: (title: string, message: string) => void;
}

const LOCAL_COPY: Record<
  LanguageCode,
  {
    kicker: string;
    pillars: [
      { code: string; title: string; desc: string },
      { code: string; title: string; desc: string },
      { code: string; title: string; desc: string },
    ];
    dropCta: string;
    dropActive: string;
    dropSub: string;
    chooseAnother: string;
    noLogin: string;
    pdfLoaded: string;
    progressTitle: string;
    progressSub: string;
    stages: string[];
    uploadSection: string;
    presetsSection: string;
    verifyingRelevance: string;
    openPreset: string;
  }
> = {
  en: {
    kicker: 'Sri Lanka Civic AI · Zero Server Storage',
    pillars: [
      {
        code: '01',
        title: 'Plain-language breakdown',
        desc: 'Every confusing cage & box explained clearly',
      },
      {
        code: '02',
        title: 'Vision document check',
        desc: 'Catch blurry scans or wrong bills before you go',
      },
      {
        code: '03',
        title: 'Printable A4 office sheet',
        desc: 'Walk in with a verified checklist & reminders',
      },
    ],
    dropCta: 'Drop your government form here',
    dropActive: 'Release to scan document',
    dropSub: 'JPG, PNG, WebP, or PDF · max 10 MB',
    chooseAnother: 'Choose another file',
    noLogin: 'Processed in memory — no login required',
    pdfLoaded: 'PDF loaded securely in browser memory',
    progressTitle: 'Reading your form',
    progressSub: 'This usually takes 10–20 seconds.',
    stages: [
      'Reading form cages and instructions…',
      'Spotting the tricky, error-prone fields…',
      'Mapping required documents…',
      'Writing guidance in your language…',
    ],
    uploadSection: 'Document Scanner',
    presetsSection: 'Official Sri Lankan Presets',
    verifyingRelevance: 'Verifying document relevance…',
    openPreset: 'Open',
  },
  si: {
    kicker: 'ශ්‍රී ලංකා රජයේ පෝරම AI · දත්ත ගබඩා නොකෙරේ',
    pillars: [
      {
        code: '01',
        title: 'සරල භාෂා පැහැදිලි කිරීම',
        desc: 'සංකීර්ණ කොටු සහ උපදෙස් පැහැදිලිව තේරුම් ගන්න',
      },
      {
        code: '02',
        title: 'AI ලියකියවිලි පරීක්ෂාව',
        desc: 'කාර්යාලයට යන්න කලින් අඩුපාඩු හඳුනාගන්න',
      },
      {
        code: '03',
        title: 'මුද්‍රණය කළ හැකි A4 පත්‍රිකාව',
        desc: 'සම්පූර්ණ ලැයිස්තුවක් සමඟ විශ්වාසයෙන් යන්න',
      },
    ],
    dropCta: 'ඔබගේ රජයේ පෝරමය මෙතැනට දමන්න',
    dropActive: 'ස්කෑන් කිරීමට අතහරින්න',
    dropSub: 'JPG, PNG, WebP හෝ PDF · උපරිම 10 MB',
    chooseAnother: 'වෙනත් ගොනුවක් තෝරන්න',
    noLogin: 'ගිණුමක් අවශ්‍ය නැත · මතකයේ පමණක් සැකසේ',
    pdfLoaded: 'PDF ගොනුව ආරක්ෂිතව පූරණය විය',
    progressTitle: 'ඔබගේ පෝරමය කියවමින්',
    progressSub: 'සාමාන්‍යයෙන් තත්පර 10–20ක් ගතවේ.',
    stages: [
      'පෝරමයේ කොටස් සහ උපදෙස් කියවමින්…',
      'වැරදීමට ඉඩ ඇති කොටස් හඳුනාගනිමින්…',
      'අවශ්‍ය ලියකියවිලි සකසමින්…',
      'ඔබගේ භාෂාවෙන් මාර්ගෝපදේශ ලියමින්…',
    ],
    uploadSection: 'පෝරම ස්කෑනරය',
    presetsSection: 'නිල ශ්‍රී ලංකා පෝරම',
    verifyingRelevance: 'ලියකියවිල්ල පරීක්ෂා කරමින්…',
    openPreset: 'විවෘත කරන්න',
  },
  ta: {
    kicker: 'இலங்கை அரசுப் படிவ AI · தரவு சேமிக்கப்படாது',
    pillars: [
      {
        code: '01',
        title: 'எளிய மொழி விளக்கம்',
        desc: 'சிக்கலான படிவப் பெட்டிகள் தெளிவாக விளக்கப்படும்',
      },
      {
        code: '02',
        title: 'AI ஆவணச் சரிபார்ப்பு',
        desc: 'செல்லும் முன் மங்கலான அல்லது தவறான ஆவணங்களை அறியலாம்',
      },
      {
        code: '03',
        title: 'A4 அலுவலகப் பட்டியல்',
        desc: 'சரிபார்க்கப்பட்ட பட்டியலுடன் நம்பிக்கையுடன் செல்லுங்கள்',
      },
    ],
    dropCta: 'உங்கள் அரசுப் படிவத்தை இங்கே விடவும்',
    dropActive: 'ஸ்கேன் செய்ய விடுங்கள்',
    dropSub: 'JPG, PNG, WebP அல்லது PDF · அதிகபட்சம் 10 MB',
    chooseAnother: 'வேறு கோப்பைத் தேர்ந்தெடுக்கவும்',
    noLogin: 'கணக்கு தேவையில்லை · நினைவகத்தில் மட்டும் செயலாக்கம்',
    pdfLoaded: 'PDF பாதுகாப்பாக ஏற்றப்பட்டது',
    progressTitle: 'உங்கள் படிவத்தைப் படிக்கிறது',
    progressSub: 'இது பொதுவாக 10–20 விநாடிகள் ஆகும்.',
    stages: [
      'படிவப் பெட்டிகளையும் வழிமுறைகளையும் படிக்கிறது…',
      'தவறு நேரக்கூடிய பகுதிகளைக் கண்டறிகிறது…',
      'தேவையான ஆவணங்களைத் தொகுக்கிறது…',
      'உங்கள் மொழியில் வழிகாட்டுதல் எழுதுகிறது…',
    ],
    uploadSection: 'படிவ ஸ்கேனர்',
    presetsSection: 'அதிகாரப்பூர்வ இலங்கை படிவங்கள்',
    verifyingRelevance: 'ஆவணத்தைச் சரிபார்க்கிறது…',
    openPreset: 'திற',
  },
};

const PRESET_META: Record<
  FormPreset['id'],
  { icon: typeof BookOpenCheck; accentBar: string; iconTone: string }
> = {
  'passport-k35a': {
    icon: BookOpenCheck,
    accentBar: 'border-l-[#071A33]',
    iconTone: 'bg-[#071A33] text-amber-300',
  },
  'nic-renewal': {
    icon: CreditCard,
    accentBar: 'border-l-emerald-700',
    iconTone: 'bg-emerald-900 text-emerald-200',
  },
  'grama-niladhari': {
    icon: Stamp,
    accentBar: 'border-l-amber-600',
    iconTone: 'bg-amber-900 text-amber-200',
  },
};

const PILLAR_ICONS = [Sparkles, ScanLine, Printer] as const;

function AnalysisProgress({
  language,
  title,
}: {
  language: LanguageCode;
  title?: string;
}) {
  const local = LOCAL_COPY[language];
  const [stage, setStage] = useState(0);

  useEffect(() => {
    const id = setInterval(
      () => setStage((s) => Math.min(s + 1, local.stages.length - 1)),
      3200
    );
    return () => clearInterval(id);
  }, [local.stages.length]);

  return (
    <div
      role="status"
      aria-live="polite"
      className="bg-surface border border-border-subtle rounded-xl shadow-elevated p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8"
    >
      <div className="lg:col-span-5 space-y-5">
        <div className="flex items-center gap-3">
          <span className="flex items-center justify-center w-10 h-10 rounded-lg bg-brand text-amber-300">
            <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="text-base font-bold text-brand">{local.progressTitle}</h2>
            {title && <p className="text-xs text-ink-subtle truncate">{title}</p>}
          </div>
        </div>

        <ul className="space-y-3">
          {local.stages.map((label, i) => {
            const done = i < stage;
            const active = i === stage;
            return (
              <li
                key={label}
                className={`flex items-start gap-3 text-sm transition-colors ${
                  done
                    ? 'text-status-verified'
                    : active
                      ? 'text-brand font-semibold'
                      : 'text-slate-500'
                }`}
              >
                <span
                  className={`mt-0.5 flex items-center justify-center w-5 h-5 rounded text-[11px] shrink-0 ${
                    done
                      ? 'bg-status-verified text-white'
                      : active
                        ? 'bg-brand text-amber-300'
                        : 'bg-surface-sunken border border-border-subtle'
                  }`}
                >
                  {done ? (
                    <Check className="w-3 h-3" aria-hidden="true" />
                  ) : active ? (
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-300 animate-pulse" />
                  ) : null}
                </span>
                <span>{label}</span>
              </li>
            );
          })}
        </ul>
        <p className="text-xs text-ink-subtle">{local.progressSub}</p>
      </div>

      <div className="lg:col-span-7 space-y-4" aria-hidden="true">
        <div className="shimmer h-5 w-2/3 rounded" />
        <div className="shimmer h-3 w-1/3 rounded" />
        <div className="space-y-2 pt-2">
          <div className="shimmer h-3 w-full rounded" />
          <div className="shimmer h-3 w-11/12 rounded" />
          <div className="shimmer h-3 w-4/5 rounded" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          {[0, 1, 2, 3].map((n) => (
            <div
              key={n}
              className="rounded-lg border border-border-subtle p-4 space-y-2"
            >
              <div className="shimmer h-3 w-1/2 rounded" />
              <div className="shimmer h-3 w-full rounded" />
              <div className="shimmer h-3 w-3/4 rounded" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function StepUpload({
  language,
  isAnalyzing,
  isValidatingOod,
  activePresetId,
  uploadedForm,
  onSelectFile,
  onAnalyzeUploaded,
  onAnalyzePreset,
  onNotifyError,
}: StepUploadProps) {
  const copy = UI_COPY[language];
  const local = LOCAL_COPY[language];
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const isBusy = isAnalyzing || isValidatingOod;
  const isIndic = language === 'si' || language === 'ta';

  const handleFiles = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    try {
      const encoded = await encodeUploadedFile(file);
      onSelectFile(encoded);
    } catch (err) {
      onNotifyError(
        copy.fileAddFailed,
        err instanceof Error
          ? err.message
          : 'Please select a valid JPG, PNG, WebP, or PDF file.'
      );
    }
  };

  const activePreset = FORM_PRESETS.find((p) => p.id === activePresetId);
  const activePresetTitle = activePreset?.localized[language].title;

  return (
    <section aria-labelledby="step1-heading" className="space-y-0">
      {/* Dark Ceylon Sapphire Editorial Masthead */}
      <div className="relative bg-civic-hero text-white rounded-xl overflow-hidden border border-white/10 shadow-elevated">
        {/* Top subtle gold accent line */}
        <div
          aria-hidden="true"
          className="h-[2px] w-full bg-gradient-to-r from-amber-400/80 via-amber-300/30 to-transparent"
        />

        <div className="px-6 sm:px-10 pt-8 sm:pt-11 pb-16 sm:pb-20 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-end">
          {/* Left: Authoritative Headline + Subtitle */}
          <div className="lg:col-span-7 space-y-4">
            <p className="inline-flex items-center gap-2 text-[11px] font-mono font-medium uppercase tracking-[0.14em] text-amber-300">
              <span className="w-1.5 h-1.5 bg-amber-400 inline-block" aria-hidden="true" />
              <span>{local.kicker}</span>
            </p>

            <h1
              id="step1-heading"
              className={`font-bold text-white text-balance ${
                isIndic
                  ? 'text-2xl sm:text-[1.9rem] lg:text-[2.15rem] leading-[1.42]'
                  : 'font-[family-name:var(--font-serif)] text-3xl sm:text-4xl lg:text-[2.85rem] leading-[1.1] tracking-[-0.02em]'
              }`}
            >
              {copy.heroTitle}
            </h1>

            <p
              className={`text-slate-300 max-w-xl ${
                isIndic ? 'text-sm sm:text-[15px] leading-[1.75]' : 'text-[15px] sm:text-base leading-relaxed'
              }`}
            >
              {copy.heroSubtitle}
            </p>
          </div>

          {/* Right: 3 Architectural Capability Rows (100% localized in en/si/ta) */}
          <div className="lg:col-span-5 divide-y divide-white/10 border-t border-b border-white/10">
            {local.pillars.map((p, idx) => {
              const Icon = PILLAR_ICONS[idx];
              return (
                <div key={p.code} className="py-3.5 flex items-start gap-3.5">
                  <span className="mt-0.5 flex items-center justify-center w-8 h-8 rounded-md bg-white/[0.07] border border-white/10 text-amber-300 shrink-0">
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white leading-snug">
                      {p.title}
                    </p>
                    <p className="text-xs text-slate-300/90 mt-0.5 leading-relaxed">
                      {p.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Elevated Overlapping Workspace Surface */}
      <div className="-mt-10 sm:-mt-12 relative z-10 px-0 sm:px-4">
        <AnimatePresence mode="wait">
          {isAnalyzing ? (
            <motion.div
              key="progress"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
            >
              <AnalysisProgress
                language={language}
                title={activePresetTitle ?? uploadedForm?.fileName}
              />
            </motion.div>
          ) : (
            <motion.div
              key="inputs"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="bg-surface border border-border-subtle rounded-xl shadow-[0_20px_50px_-15px_rgba(7,26,51,0.16)] overflow-hidden"
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-border-subtle">
                {/* Left: Document Scanner Dropzone */}
                <div className="lg:col-span-6 p-6 sm:p-8 flex flex-col justify-between gap-5">
                  <div className="space-y-1">
                    <p className="text-[11px] font-mono font-semibold uppercase tracking-wider text-accent-strong">
                      01 · {local.uploadSection}
                    </p>
                    <h2 className="text-lg sm:text-xl font-bold text-brand">
                      {copy.uploadTitle}
                    </h2>
                    <p className="text-sm text-ink-muted">{copy.uploadHint}</p>
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    className="hidden"
                    onChange={(e) => {
                      void handleFiles(e.target.files);
                      e.target.value = '';
                    }}
                  />

                  {!uploadedForm ? (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDragging(true);
                      }}
                      onDragLeave={() => setIsDragging(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setIsDragging(false);
                        void handleFiles(e.dataTransfer.files);
                      }}
                      className={`group relative flex-1 min-h-[250px] w-full rounded-lg border flex flex-col items-center justify-center text-center p-6 gap-4 cursor-pointer transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                        isDragging
                          ? 'border-amber-500 bg-amber-50/70'
                          : 'border-border-subtle bg-canvas/70 hover:border-brand/40 hover:bg-canvas'
                      }`}
                    >
                      {/* Viewfinder corner brackets */}
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute top-3 left-3 w-4 h-4 border-t-2 border-l-2 border-brand/25 group-hover:border-amber-500 transition-colors"
                      />
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute top-3 right-3 w-4 h-4 border-t-2 border-r-2 border-brand/25 group-hover:border-amber-500 transition-colors"
                      />
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute bottom-3 left-3 w-4 h-4 border-b-2 border-l-2 border-brand/25 group-hover:border-amber-500 transition-colors"
                      />
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute bottom-3 right-3 w-4 h-4 border-b-2 border-r-2 border-brand/25 group-hover:border-amber-500 transition-colors"
                      />

                      <span
                        className={`flex items-center justify-center w-12 h-12 rounded-lg transition-all duration-200 shadow-card ${
                          isDragging
                            ? 'bg-amber-400 text-[#071A33] scale-105'
                            : 'bg-brand text-amber-300 group-hover:-translate-y-0.5'
                        }`}
                      >
                        <Upload className="w-5 h-5" aria-hidden="true" />
                      </span>

                      <div className="space-y-1">
                        <p className="text-sm sm:text-[15px] font-bold text-brand">
                          {isDragging ? local.dropActive : local.dropCta}
                        </p>
                        <p className="text-xs font-mono text-ink-subtle">
                          {local.dropSub}
                        </p>
                      </div>
                    </button>
                  ) : (
                    <div className="flex-1 min-h-[250px] rounded-lg border border-border-subtle bg-canvas/60 p-4 flex flex-col gap-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-9 h-9 rounded-md bg-brand text-amber-300 flex items-center justify-center shrink-0">
                            {uploadedForm.mimeType === 'application/pdf' ? (
                              <FileText className="w-4 h-4" aria-hidden="true" />
                            ) : (
                              <FileCheck2 className="w-4 h-4" aria-hidden="true" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-ink truncate">
                              {uploadedForm.fileName}
                            </p>
                            <p className="text-xs text-ink-subtle">
                              {isValidatingOod
                                ? local.verifyingRelevance
                                : copy.readyForBreakdown}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onSelectFile(null)}
                          aria-label={copy.removeFormLabel}
                          className="flex items-center justify-center w-10 h-10 text-ink-subtle hover:text-ink hover:bg-surface-sunken rounded-md transition-colors disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      {uploadedForm.previewUrl ? (
                        <div className="relative w-full h-44 rounded-md overflow-hidden border border-border-subtle bg-white flex items-center justify-center">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={uploadedForm.previewUrl}
                            alt={`Preview of ${uploadedForm.fileName}`}
                            className="max-h-full max-w-full object-contain"
                          />
                        </div>
                      ) : (
                        <div className="h-44 rounded-md border border-border-subtle bg-white flex flex-col items-center justify-center gap-2">
                          <FileText className="w-8 h-8 text-brand" aria-hidden="true" />
                          <span className="text-xs font-medium text-ink-muted">
                            {local.pdfLoaded}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    {uploadedForm ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center min-h-10 text-xs font-semibold text-ink-muted hover:text-brand underline underline-offset-4 disabled:opacity-50 cursor-pointer"
                      >
                        {local.chooseAnother}
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs text-ink-subtle">
                        <ShieldCheck
                          className="w-3.5 h-3.5 text-status-verified shrink-0"
                          aria-hidden="true"
                        />
                        <span>{local.noLogin}</span>
                      </span>
                    )}

                    <button
                      type="button"
                      disabled={!uploadedForm || isBusy}
                      onClick={onAnalyzeUploaded}
                      className="inline-flex items-center justify-center gap-2 min-h-11 px-5 text-sm font-semibold text-white bg-brand hover:bg-brand-soft disabled:opacity-40 disabled:cursor-not-allowed rounded-md shadow-card transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    >
                      {isValidatingOod ? (
                        <>
                          <Loader2
                            className="w-4 h-4 animate-spin text-amber-300"
                            aria-hidden="true"
                          />
                          <span>{local.verifyingRelevance}</span>
                        </>
                      ) : (
                        <>
                          <span>{copy.analyzeButton}</span>
                          <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Right: Official Sri Lankan Form Presets (100% localized) */}
                <div className="lg:col-span-6 p-6 sm:p-8 bg-canvas/35 flex flex-col gap-5">
                  <div className="space-y-1">
                    <p className="text-[11px] font-mono font-semibold uppercase tracking-wider text-accent-strong">
                      02 · {local.presetsSection}
                    </p>
                    <h2 className="text-lg sm:text-xl font-bold text-brand">
                      {copy.presetsHeading}
                    </h2>
                    <p className="text-sm text-ink-muted">{copy.presetsSubheading}</p>
                  </div>

                  <div className="flex flex-col gap-3 flex-1">
                    {FORM_PRESETS.map((preset) => {
                      const isActive = activePresetId === preset.id;
                      const t = preset.localized[language];
                      const meta = PRESET_META[preset.id];
                      const PresetIcon = meta.icon;

                      return (
                        <div
                          key={preset.id}
                          className={`group w-full flex-1 rounded-lg border border-l-[3px] p-4 transition-all duration-150 hover:shadow-card ${
                            meta.accentBar
                          } ${
                            isActive
                              ? 'bg-amber-50/70 border-amber-400 shadow-card'
                              : 'bg-surface border-border-subtle hover:border-border-strong'
                          }`}
                        >
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => onAnalyzePreset(preset)}
                            className="w-full text-left flex items-start gap-3.5 disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded"
                          >
                            <span
                              className={`mt-0.5 flex items-center justify-center w-9 h-9 rounded-md shrink-0 ${meta.iconTone}`}
                              aria-hidden="true"
                            >
                              <PresetIcon className="w-4.5 h-4.5" />
                            </span>

                            <div className="space-y-1 min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-[11px] font-semibold text-brand bg-surface-sunken px-1.5 py-0.5 rounded border border-border-subtle">
                                  {preset.code}
                                </span>
                                <span className="text-[11px] text-ink-subtle truncate">
                                  {t.department}
                                </span>
                              </div>
                              <h3 className="text-[15px] font-bold text-brand group-hover:text-accent-strong transition-colors leading-snug">
                                {t.title}
                              </h3>
                              <p className="text-xs text-ink-muted leading-relaxed line-clamp-2">
                                {t.shortDescription}
                              </p>
                            </div>

                            <span className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-ink-subtle group-hover:text-brand shrink-0 transition-colors">
                              {isActive ? (
                                <Loader2
                                  className="w-4 h-4 animate-spin text-accent-strong"
                                  aria-hidden="true"
                                />
                              ) : (
                                <ArrowUpRight
                                  className="w-4 h-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                                  aria-hidden="true"
                                />
                              )}
                              <span className="sr-only">{local.openPreset}</span>
                            </span>
                          </button>

                          <a
                            href={preset.officialResourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-2.5 ml-[50px] inline-flex items-center gap-1.5 text-xs font-semibold text-accent-strong underline underline-offset-4 hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-sm"
                          >
                            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                            {preset.officialResourceType === 'form'
                              ? copy.officialFormDownload
                              : copy.officialGuidanceDownload}
                          </a>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
