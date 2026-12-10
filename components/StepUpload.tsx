'use client';

import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  FileCheck2,
  FileText,
  Loader2,
  Sparkles,
  Upload,
  X,
  ShieldCheck,
  Languages,
  Zap,
  Check,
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
    trust: [string, string, string];
    dropCta: string;
    dropActive: string;
    chooseAnother: string;
    noLogin: string;
    pdfLoaded: string;
    loading: string;
    presetBadge: string;
    progressTitle: string;
    progressSub: string;
    stages: string[];
  }
> = {
  en: {
    trust: ['Zero storage', 'English · සිංහල · தமிழ்', 'Instant AI check'],
    dropCta: 'Click to choose a file or drag and drop',
    dropActive: 'Drop your form here',
    chooseAnother: 'Choose another file',
    noLogin: 'No account or login needed',
    pdfLoaded: 'PDF loaded securely in browser memory',
    loading: 'Loading…',
    presetBadge: 'Instant preset',
    progressTitle: 'Reading your form',
    progressSub: 'This usually takes 10–20 seconds.',
    stages: [
      'Reading form cages and instructions…',
      'Spotting the tricky, error-prone fields…',
      'Mapping required documents…',
      'Writing guidance in your language…',
    ],
  },
  si: {
    trust: ['දත්ත ගබඩා නැත', 'English · සිංහල · தமிழ்', 'ක්ෂණික AI පරීක්ෂාව'],
    dropCta: 'ගොනුවක් තෝරන්න හෝ මෙතැනට ඇද දමන්න',
    dropActive: 'පෝරමය මෙතැනට දමන්න',
    chooseAnother: 'වෙනත් ගොනුවක් තෝරන්න',
    noLogin: 'ගිණුමක් හෝ ලොගින් අවශ්‍ය නැත',
    pdfLoaded: 'PDF ගොනුව බ්‍රවුසර මතකයේ ආරක්ෂිතව පූරණය විය',
    loading: 'පූරණය වෙමින්…',
    presetBadge: 'ක්ෂණික ආදර්ශය',
    progressTitle: 'ඔබගේ පෝරමය කියවමින්',
    progressSub: 'සාමාන්‍යයෙන් තත්පර 10–20ක් ගතවේ.',
    stages: [
      'පෝරමයේ කොටස් සහ උපදෙස් කියවමින්…',
      'වැරදීමට ඉඩ ඇති කොටස් හඳුනාගනිමින්…',
      'අවශ්‍ය ලියකියවිලි සකසමින්…',
      'ඔබගේ භාෂාවෙන් මාර්ගෝපදේශ ලියමින්…',
    ],
  },
  ta: {
    trust: ['தரவு சேமிப்பு இல்லை', 'English · සිංහල · தமிழ்', 'உடனடி AI சரிபார்ப்பு'],
    dropCta: 'கோப்பைத் தேர்ந்தெடுக்கவும் அல்லது இழுத்து விடவும்',
    dropActive: 'படிவத்தை இங்கே விடவும்',
    chooseAnother: 'வேறு கோப்பைத் தேர்ந்தெடுக்கவும்',
    noLogin: 'கணக்கு அல்லது உள்நுழைவு தேவையில்லை',
    pdfLoaded: 'PDF உலாவி நினைவகத்தில் பாதுகாப்பாக ஏற்றப்பட்டது',
    loading: 'ஏற்றுகிறது…',
    presetBadge: 'உடனடி மாதிரி',
    progressTitle: 'உங்கள் படிவத்தைப் படிக்கிறது',
    progressSub: 'இது பொதுவாக 10–20 விநாடிகள் ஆகும்.',
    stages: [
      'படிவப் பெட்டிகளையும் வழிமுறைகளையும் படிக்கிறது…',
      'தவறு நேரக்கூடிய பகுதிகளைக் கண்டறிகிறது…',
      'தேவையான ஆவணங்களைத் தொகுக்கிறது…',
      'உங்கள் மொழியில் வழிகாட்டுதல் எழுதுகிறது…',
    ],
  },
};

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
      className="bg-surface border border-border-subtle rounded-2xl shadow-card p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8"
    >
      <div className="lg:col-span-5 space-y-5">
        <div className="flex items-center gap-3">
          <span className="flex items-center justify-center w-10 h-10 rounded-full bg-accent-soft text-accent">
            <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-lg font-bold text-brand">{local.progressTitle}</h2>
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
                      ? 'text-brand font-medium'
                      : 'text-slate-500'
                }`}
              >
                <span
                  className={`mt-0.5 flex items-center justify-center w-5 h-5 rounded-full shrink-0 ${
                    done
                      ? 'bg-status-verified text-white'
                      : active
                        ? 'bg-accent text-white'
                        : 'bg-surface-sunken ring-1 ring-border-subtle'
                  }`}
                >
                  {done ? (
                    <Check className="w-3 h-3" aria-hidden="true" />
                  ) : active ? (
                    <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                  ) : null}
                </span>
                <span>{label}</span>
              </li>
            );
          })}
        </ul>
        <p className="text-xs text-ink-subtle">{local.progressSub}</p>
      </div>

      {/* Skeleton of the upcoming breakdown */}
      <div className="lg:col-span-7 space-y-4" aria-hidden="true">
        <div className="shimmer h-6 w-2/3 rounded-md" />
        <div className="shimmer h-3 w-1/3 rounded-md" />
        <div className="space-y-2 pt-2">
          <div className="shimmer h-3 w-full rounded" />
          <div className="shimmer h-3 w-11/12 rounded" />
          <div className="shimmer h-3 w-4/5 rounded" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          {[0, 1, 2, 3].map((n) => (
            <div
              key={n}
              className="rounded-xl border border-border-subtle p-4 space-y-2"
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

  const trustIcons = [ShieldCheck, Languages, Zap];
  const activePreset = FORM_PRESETS.find((p) => p.id === activePresetId);

  return (
    <section aria-labelledby="step1-heading" className="space-y-8 sm:space-y-10">
      {/* Editorial hero */}
      <div className="max-w-4xl space-y-5">
        <ul className="flex flex-wrap items-center gap-2" aria-label={copy.highlightsLabel}>
          {local.trust.map((t, i) => {
            const Icon = trustIcons[i];
            return (
              <li
                key={t}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface ring-1 ring-border-subtle text-xs font-medium text-ink-muted shadow-card"
              >
                <Icon className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                {t}
              </li>
            );
          })}
        </ul>
        <h1
          id="step1-heading"
          className="text-3xl sm:text-4xl lg:text-[3.25rem] font-extrabold tracking-tight text-brand leading-[1.1] text-balance"
        >
          {copy.heroTitle}
        </h1>
        <p className="text-base sm:text-lg text-ink-muted leading-relaxed max-w-2xl">
          {copy.heroSubtitle}
        </p>
      </div>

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
              title={activePreset?.title ?? uploadedForm?.fileName}
            />
          </motion.div>
        ) : (
          <motion.div
            key="inputs"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch"
          >
            {/* Upload card */}
            <div className="lg:col-span-6 bg-surface border border-border-subtle rounded-2xl shadow-card p-6 flex flex-col gap-5">
              <div className="space-y-1">
                <h2 className="text-xl font-bold text-brand">{copy.uploadTitle}</h2>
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
                  className={`group flex-1 min-h-[240px] w-full rounded-xl border-2 border-dashed flex flex-col items-center justify-center text-center p-6 gap-4 cursor-pointer transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                    isDragging
                      ? 'border-accent bg-accent-soft/60 shadow-[0_0_0_6px_rgb(217_119_6/0.12)] scale-[1.01]'
                      : 'border-border-strong bg-surface-sunken/60 hover:border-brand hover:bg-surface-sunken'
                  }`}
                >
                  <span
                    className={`flex items-center justify-center w-14 h-14 rounded-full transition-all ${
                      isDragging
                        ? 'bg-accent text-white -translate-y-1'
                        : 'bg-brand/10 text-brand group-hover:-translate-y-0.5'
                    }`}
                  >
                    <Upload className="w-6 h-6" aria-hidden="true" />
                  </span>
                  <span className="text-sm font-semibold text-brand">
                    {isDragging ? local.dropActive : local.dropCta}
                  </span>
                  <span className="flex flex-wrap items-center justify-center gap-1.5">
                    {['JPG', 'PNG', 'WebP', 'PDF'].map((t) => (
                      <span
                        key={t}
                        className="px-2 py-0.5 rounded-md bg-surface ring-1 ring-border-subtle text-[11px] font-mono font-medium text-ink-muted"
                      >
                        {t}
                      </span>
                    ))}
                    <span className="text-[11px] text-ink-subtle">· 10 MB</span>
                  </span>
                </button>
              ) : (
                <div className="flex-1 min-h-[240px] rounded-xl border border-border-subtle bg-surface-sunken/60 p-4 flex flex-col gap-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-10 h-10 rounded-lg bg-brand/10 text-brand flex items-center justify-center shrink-0">
                        {uploadedForm.mimeType === 'application/pdf' ? (
                          <FileText className="w-5 h-5" aria-hidden="true" />
                        ) : (
                          <FileCheck2 className="w-5 h-5" aria-hidden="true" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-ink truncate">
                          {uploadedForm.fileName}
                        </p>
                        <p className="text-xs text-ink-subtle">
                          {isValidatingOod
                            ? 'Verifying document relevance...'
                            : copy.readyForBreakdown}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onSelectFile(null)}
                      aria-label={copy.removeFormLabel}
                      className="flex items-center justify-center w-11 h-11 text-ink-subtle hover:text-ink hover:bg-slate-200/70 rounded-full transition-colors disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {uploadedForm.previewUrl ? (
                    <div className="relative w-full h-44 rounded-lg overflow-hidden ring-1 ring-border-subtle bg-white flex items-center justify-center">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={uploadedForm.previewUrl}
                        alt={`Preview of ${uploadedForm.fileName}`}
                        className="max-h-full max-w-full object-contain"
                      />
                    </div>
                  ) : (
                    <div className="h-44 rounded-lg ring-1 ring-border-subtle bg-white flex flex-col items-center justify-center gap-2">
                      <FileText className="w-9 h-9 text-brand" aria-hidden="true" />
                      <span className="text-xs font-medium text-ink-muted">
                        {local.pdfLoaded}
                      </span>
                    </div>
                  )}
                </div>
              )}

              <div className="flex items-center justify-between gap-3">
                {uploadedForm ? (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center min-h-11 text-xs font-medium text-ink-muted hover:text-brand underline underline-offset-4 disabled:opacity-50 cursor-pointer"
                  >
                    {local.chooseAnother}
                  </button>
                ) : (
                  <span className="text-xs text-ink-subtle">{local.noLogin}</span>
                )}

                <button
                  type="button"
                  disabled={!uploadedForm || isBusy}
                  onClick={onAnalyzeUploaded}
                  className="inline-flex items-center justify-center gap-2 min-h-11 px-5 text-sm font-semibold text-white bg-brand hover:bg-brand-soft active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed rounded-full shadow-card transition whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  {isValidatingOod ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-amber-400" aria-hidden="true" />
                      <span>Verifying document relevance...</span>
                    </>
                  ) : (
                    <>
                      <span>{copy.analyzeButton}</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Preset cards */}
            <div className="lg:col-span-6 flex flex-col gap-4">
              <div className="space-y-1 px-1">
                <h2 className="text-xl font-bold text-brand">{copy.presetsHeading}</h2>
                <p className="text-sm text-ink-muted">{copy.presetsSubheading}</p>
              </div>

              <div className="flex flex-col gap-3 flex-1">
                {FORM_PRESETS.map((preset) => {
                  const isActive = activePresetId === preset.id;
                  return (
                    <div
                      key={preset.id}
                      className={`group relative w-full flex-1 rounded-2xl border p-4 sm:p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-elevated ${
                        isActive
                          ? 'bg-accent-soft/50 border-accent shadow-elevated'
                          : 'bg-surface border-border-subtle shadow-card hover:border-accent/60'
                      }`}
                    >
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onAnalyzePreset(preset)}
                        className="w-full text-left flex items-start justify-between gap-4 disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-lg"
                      >
                        <div className="space-y-2 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="px-2 py-0.5 rounded-md bg-brand text-white text-[11px] font-mono font-medium tracking-tight">
                              {preset.code}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-surface-sunken ring-1 ring-border-subtle text-[11px] font-medium text-ink-muted truncate max-w-full">
                              {preset.department}
                            </span>
                          </div>
                          <h3 className="text-[15px] sm:text-base font-semibold text-brand group-hover:text-accent-strong transition-colors">
                            {preset.title}
                          </h3>
                          <p className="text-xs sm:text-[13px] text-ink-muted leading-relaxed">
                            {preset.shortDescription}
                          </p>
                        </div>

                        <span className="mt-1 flex items-center justify-center w-9 h-9 rounded-full bg-surface-sunken text-brand group-hover:bg-accent group-hover:text-white transition-colors shrink-0">
                          {isActive ? (
                            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                          ) : (
                            <ArrowRight
                              className="w-4 h-4 transition-transform group-hover:translate-x-0.5"
                              aria-hidden="true"
                            />
                          )}
                          <span className="sr-only">{copy.tryPreset}</span>
                        </span>
                      </button>

                      <a
                        href={preset.officialResourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-accent-strong underline underline-offset-4 hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-sm"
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

              <p className="flex items-center gap-1.5 text-xs text-ink-subtle px-1">
                <Sparkles className="w-3.5 h-3.5 text-accent shrink-0" aria-hidden="true" />
                {local.presetBadge}
                {' — '}
                {copy.tryPreset}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
