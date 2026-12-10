'use client';

import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpenCheck,
  Check,
  CheckCircle2,
  CreditCard,
  FileCheck2,
  FileText,
  Languages,
  Loader2,
  ShieldCheck,
  Sparkles,
  Stamp,
  Upload,
  X,
  Zap,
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
    dropSub: string;
    chooseAnother: string;
    noLogin: string;
    pdfLoaded: string;
    progressTitle: string;
    progressSub: string;
    stages: string[];
    uploadBadge: string;
    presetsBadge: string;
    previewLabel: string;
    previewReady: string;
    previewMistake: string;
  }
> = {
  en: {
    trust: ['Zero storage', 'English · සිංහල · தமிழ்', 'Instant AI check'],
    dropCta: 'Drop your government form here',
    dropActive: 'Release to scan your form',
    dropSub: 'or click to browse from your phone or computer',
    chooseAnother: 'Choose another file',
    noLogin: 'No account or login needed',
    pdfLoaded: 'PDF loaded securely in browser memory',
    progressTitle: 'Reading your form',
    progressSub: 'This usually takes 10–20 seconds.',
    stages: [
      'Reading form cages and instructions…',
      'Spotting the tricky, error-prone fields…',
      'Mapping required documents…',
      'Writing guidance in your language…',
    ],
    uploadBadge: 'Your Form',
    presetsBadge: 'Instant Try',
    previewLabel: 'Sample Output Preview',
    previewReady: 'Office Ready',
    previewMistake: 'Box 4: Use BLOCK CAPITALS — cursive gets rejected',
  },
  si: {
    trust: ['දත්ත ගබඩා නැත', 'English · සිංහල · தமிழ்', 'ක්ෂණික AI පරීක්ෂාව'],
    dropCta: 'ඔබගේ රජයේ පෝරමය මෙතැනට දමන්න',
    dropActive: 'පෝරමය ස්කෑන් කිරීමට අතහරින්න',
    dropSub: 'නැතහොත් ඔබගේ දුරකථනයෙන් හෝ පරිගණකයෙන් තෝරන්න',
    chooseAnother: 'වෙනත් ගොනුවක් තෝරන්න',
    noLogin: 'ගිණුමක් හෝ ලොගින් අවශ්‍ය නැත',
    pdfLoaded: 'PDF ගොනුව බ්‍රවුසර මතකයේ ආරක්ෂිතව පූරණය විය',
    progressTitle: 'ඔබගේ පෝරමය කියවමින්',
    progressSub: 'සාමාන්‍යයෙන් තත්පර 10–20ක් ගතවේ.',
    stages: [
      'පෝරමයේ කොටස් සහ උපදෙස් කියවමින්…',
      'වැරදීමට ඉඩ ඇති කොටස් හඳුනාගනිමින්…',
      'අවශ්‍ය ලියකියවිලි සකසමින්…',
      'ඔබගේ භාෂාවෙන් මාර්ගෝපදේශ ලියමින්…',
    ],
    uploadBadge: 'ඔබගේ පෝරමය',
    presetsBadge: 'ක්ෂණික පරීක්ෂාව',
    previewLabel: 'ආදර්ශ පෙරදසුන',
    previewReady: 'කාර්යාලයට සූදානම්',
    previewMistake: 'කොටුව 4: ඉංග්‍රීසි කැපිටල් අකුරෙන් පමණක් ලියන්න',
  },
  ta: {
    trust: ['தரவு சேமிப்பு இல்லை', 'English · සිංහල · தமிழ்', 'உடனடி AI சரிபார்ப்பு'],
    dropCta: 'உங்கள் அரசுப் படிவத்தை இங்கே விடவும்',
    dropActive: 'ஸ்கேன் செய்ய கோப்பை விடுங்கள்',
    dropSub: 'அல்லது உங்கள் சாதனத்திலிருந்து தேர்வு செய்யவும்',
    chooseAnother: 'வேறு கோப்பைத் தேர்ந்தெடுக்கவும்',
    noLogin: 'கணக்கு அல்லது உள்நுழைவு தேவையில்லை',
    pdfLoaded: 'PDF உலாவி நினைவகத்தில் பாதுகாப்பாக ஏற்றப்பட்டது',
    progressTitle: 'உங்கள் படிவத்தைப் படிக்கிறது',
    progressSub: 'இது பொதுவாக 10–20 விநாடிகள் ஆகும்.',
    stages: [
      'படிவப் பெட்டிகளையும் வழிமுறைகளையும் படிக்கிறது…',
      'தவறு நேரக்கூடிய பகுதிகளைக் கண்டறிகிறது…',
      'தேவையான ஆவணங்களைத் தொகுக்கிறது…',
      'உங்கள் மொழியில் வழிகாட்டுதல் எழுதுகிறது…',
    ],
    uploadBadge: 'உங்கள் படிவம்',
    presetsBadge: 'உடனடி முயற்சி',
    previewLabel: 'மாதிரி முன்னோட்டம்',
    previewReady: 'அலுவலகத்திற்குத் தயார்',
    previewMistake: 'பெட்டி 4: பெரிய எழுத்துக்களில் (BLOCK) மட்டும் எழுதவும்',
  },
};

const PRESET_VISUALS: Record<
  FormPreset['id'],
  { icon: typeof BookOpenCheck; iconBg: string; iconColor: string; ringHover: string }
> = {
  'passport-k35a': {
    icon: BookOpenCheck,
    iconBg: 'bg-[#071A33] text-amber-300',
    iconColor: 'text-amber-300',
    ringHover: 'hover:border-[#071A33]/40',
  },
  'nic-renewal': {
    icon: CreditCard,
    iconBg: 'bg-emerald-900 text-emerald-200',
    iconColor: 'text-emerald-200',
    ringHover: 'hover:border-emerald-700/40',
  },
  'grama-niladhari': {
    icon: Stamp,
    iconBg: 'bg-amber-900 text-amber-200',
    iconColor: 'text-amber-200',
    ringHover: 'hover:border-amber-700/40',
  },
};

function HeroPreviewCard({ language }: { language: LanguageCode }) {
  const local = LOCAL_COPY[language];
  return (
    <div
      aria-hidden="true"
      className="relative hidden lg:block select-none"
    >
      {/* Subtle ambient glow behind preview */}
      <div className="absolute -inset-4 rounded-3xl bg-gradient-to-tr from-[#071A33]/10 via-amber-400/15 to-emerald-500/10 blur-2xl" />

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: 'easeOut' }}
        className="relative rounded-3xl bg-surface border border-border-subtle shadow-elevated overflow-hidden"
      >
        {/* Mini dark sapphire card header */}
        <div className="bg-brand px-5 py-4 text-white flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-amber-300">
              <Sparkles className="w-3 h-3" />
              {local.previewLabel}
            </span>
            <p className="text-sm font-bold truncate mt-0.5">
              Passport Application · Form K - 35A
            </p>
          </div>
          {/* Mini circular readiness badge */}
          <div className="shrink-0 flex items-center gap-2 px-2.5 py-1 rounded-full bg-emerald-500/20 ring-1 ring-emerald-400/40">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span className="text-xs font-mono font-bold text-emerald-200">92%</span>
          </div>
        </div>

        {/* Mini body */}
        <div className="p-5 space-y-3.5">
          {/* Verified doc rows */}
          <div className="space-y-2">
            {[
              { name: 'Original Birth Certificate', tag: 'Verified' },
              { name: 'CEB Utility Bill (Address)', tag: 'Verified' },
            ].map((item) => (
              <div
                key={item.name}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-emerald-50/70 ring-1 ring-emerald-200/70"
              >
                <span className="flex items-center gap-2 text-xs font-semibold text-ink truncate">
                  <CheckCircle2 className="w-4 h-4 text-status-verified shrink-0" />
                  <span className="truncate">{item.name}</span>
                </span>
                <span className="text-[10px] font-mono font-bold uppercase text-status-verified shrink-0">
                  {item.tag}
                </span>
              </div>
            ))}
          </div>

          {/* Mistake callout */}
          <div className="flex items-start gap-2.5 px-3 py-2.5 rounded-xl bg-amber-50 ring-1 ring-amber-200/80 border-l-3 border-amber-500">
            <AlertTriangle className="w-4 h-4 text-amber-700 mt-0.5 shrink-0" />
            <p className="text-xs font-medium text-amber-950 leading-snug">
              {local.previewMistake}
            </p>
          </div>

          {/* Footer pill */}
          <div className="flex items-center justify-between pt-1 text-[11px] text-ink-subtle font-mono">
            <span className="inline-flex items-center gap-1.5 text-status-verified font-semibold">
              <ShieldCheck className="w-3.5 h-3.5" />
              {local.previewReady}
            </span>
            <span>A4 Checklist · Voice Q&amp;A</span>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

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
      className="bg-surface border border-border-subtle rounded-3xl shadow-elevated p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8"
    >
      <div className="lg:col-span-5 space-y-5">
        <div className="flex items-center gap-3">
          <span className="flex items-center justify-center w-11 h-11 rounded-2xl bg-brand text-amber-300 shadow-card">
            <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
          </span>
          <div className="min-w-0">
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
                      ? 'text-brand font-semibold'
                      : 'text-slate-500'
                }`}
              >
                <span
                  className={`mt-0.5 flex items-center justify-center w-5 h-5 rounded-full shrink-0 ${
                    done
                      ? 'bg-status-verified text-white'
                      : active
                        ? 'bg-brand text-amber-300'
                        : 'bg-surface-sunken ring-1 ring-border-subtle'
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
              className="rounded-2xl border border-border-subtle p-4 space-y-2"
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
      {/* Split Editorial Hero with Atmospheric Backdrop */}
      <div className="relative rounded-3xl bg-civic-hero border border-border-subtle/80 p-6 sm:p-9 lg:p-11 overflow-hidden shadow-card">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          <div className="lg:col-span-7 space-y-5">
            <ul
              className="flex flex-wrap items-center gap-2"
              aria-label={copy.highlightsLabel}
            >
              {local.trust.map((t, i) => {
                const Icon = trustIcons[i];
                return (
                  <li
                    key={t}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface/95 ring-1 ring-border-subtle text-xs font-semibold text-brand shadow-xs"
                  >
                    <Icon className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                    {t}
                  </li>
                );
              })}
            </ul>

            <h1
              id="step1-heading"
              className="text-3xl sm:text-4xl lg:text-[3.1rem] font-extrabold tracking-tight text-brand leading-[1.08] text-balance"
            >
              {copy.heroTitle}
            </h1>

            <p className="text-base sm:text-[17px] text-ink-muted leading-relaxed max-w-xl">
              {copy.heroSubtitle}
            </p>
          </div>

          <div className="lg:col-span-5">
            <HeroPreviewCard language={language} />
          </div>
        </div>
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
            {/* Left Card: Upload Studio */}
            <div className="lg:col-span-6 bg-surface border border-border-subtle rounded-3xl shadow-card p-6 sm:p-7 flex flex-col gap-5">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold uppercase tracking-wider text-accent-strong">
                    01 · {local.uploadBadge}
                  </span>
                  <h2 className="text-xl font-bold text-brand tracking-tight">
                    {copy.uploadTitle}
                  </h2>
                  <p className="text-sm text-ink-muted">{copy.uploadHint}</p>
                </div>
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
                  className={`group relative flex-1 min-h-[268px] w-full rounded-2xl border-2 border-dashed flex flex-col items-center justify-center text-center p-6 gap-4 cursor-pointer transition-all duration-200 overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                    isDragging
                      ? 'border-amber-500 bg-amber-50/70 shadow-[0_0_0_6px_rgb(245_158_11/0.14)] scale-[1.01]'
                      : 'border-border-strong bg-gradient-to-b from-surface-sunken/40 to-surface-sunken/80 hover:border-brand/50 hover:from-surface-sunken/60 hover:to-amber-50/30'
                  }`}
                >
                  {/* Layered document icon visual */}
                  <div className="relative flex items-center justify-center">
                    <span
                      aria-hidden="true"
                      className="absolute -left-5 -rotate-12 w-10 h-12 rounded-lg bg-surface ring-1 ring-border-subtle shadow-xs transition-transform duration-200 group-hover:-rotate-16 group-hover:-translate-x-1"
                    />
                    <span
                      aria-hidden="true"
                      className="absolute -right-5 rotate-12 w-10 h-12 rounded-lg bg-surface ring-1 ring-border-subtle shadow-xs transition-transform duration-200 group-hover:rotate-16 group-hover:translate-x-1"
                    />
                    <span
                      className={`relative z-10 flex items-center justify-center w-14 h-14 rounded-2xl shadow-card transition-all duration-200 ${
                        isDragging
                          ? 'bg-amber-400 text-[#071A33] -translate-y-1 scale-105'
                          : 'bg-brand text-amber-300 group-hover:-translate-y-1'
                      }`}
                    >
                      <Upload className="w-6 h-6" aria-hidden="true" />
                    </span>
                  </div>

                  <div className="space-y-1">
                    <p className="text-base font-bold text-brand">
                      {isDragging ? local.dropActive : local.dropCta}
                    </p>
                    <p className="text-xs text-ink-muted">{local.dropSub}</p>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
                    {['JPG', 'PNG', 'WebP', 'PDF'].map((t) => (
                      <span
                        key={t}
                        className="px-2.5 py-0.5 rounded-full bg-surface ring-1 ring-border-subtle text-[11px] font-mono font-semibold text-ink-muted shadow-2xs"
                      >
                        {t}
                      </span>
                    ))}
                    <span className="text-[11px] font-mono text-ink-subtle pl-1">
                      max 10 MB
                    </span>
                  </div>
                </button>
              ) : (
                <div className="flex-1 min-h-[268px] rounded-2xl border border-border-subtle bg-surface-sunken/60 p-4 flex flex-col gap-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-10 h-10 rounded-xl bg-brand text-amber-300 flex items-center justify-center shrink-0 shadow-xs">
                        {uploadedForm.mimeType === 'application/pdf' ? (
                          <FileText className="w-5 h-5" aria-hidden="true" />
                        ) : (
                          <FileCheck2 className="w-5 h-5" aria-hidden="true" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-ink truncate">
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
                    <div className="relative w-full h-44 rounded-xl overflow-hidden ring-1 ring-border-subtle bg-white flex items-center justify-center">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={uploadedForm.previewUrl}
                        alt={`Preview of ${uploadedForm.fileName}`}
                        className="max-h-full max-w-full object-contain"
                      />
                    </div>
                  ) : (
                    <div className="h-44 rounded-xl ring-1 ring-border-subtle bg-white flex flex-col items-center justify-center gap-2">
                      <FileText className="w-9 h-9 text-brand" aria-hidden="true" />
                      <span className="text-xs font-medium text-ink-muted">
                        {local.pdfLoaded}
                      </span>
                    </div>
                  )}
                </div>
              )}

              <div className="flex items-center justify-between gap-3 pt-1">
                {uploadedForm ? (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center min-h-11 text-xs font-semibold text-ink-muted hover:text-brand underline underline-offset-4 disabled:opacity-50 cursor-pointer"
                  >
                    {local.chooseAnother}
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-xs text-ink-subtle">
                    <ShieldCheck className="w-3.5 h-3.5 text-status-verified" aria-hidden="true" />
                    {local.noLogin}
                  </span>
                )}

                <button
                  type="button"
                  disabled={!uploadedForm || isBusy}
                  onClick={onAnalyzeUploaded}
                  className="inline-flex items-center justify-center gap-2 min-h-11 px-5 text-sm font-bold text-white bg-brand hover:bg-brand-soft active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed rounded-full shadow-card transition whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  {isValidatingOod ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-amber-300" aria-hidden="true" />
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

            {/* Right Card: Instant Sri Lankan Presets (visually balanced container) */}
            <div className="lg:col-span-6 bg-surface border border-border-subtle rounded-3xl shadow-card p-6 sm:p-7 flex flex-col gap-5">
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold uppercase tracking-wider text-accent-strong">
                  02 · {local.presetsBadge}
                </span>
                <h2 className="text-xl font-bold text-brand tracking-tight">
                  {copy.presetsHeading}
                </h2>
                <p className="text-sm text-ink-muted">{copy.presetsSubheading}</p>
              </div>

              <div className="flex flex-col gap-3 flex-1">
                {FORM_PRESETS.map((preset) => {
                  const isActive = activePresetId === preset.id;
                  const visual = PRESET_VISUALS[preset.id];
                  const PresetIcon = visual.icon;
                  return (
                    <div
                      key={preset.id}
                      className={`group relative w-full flex-1 rounded-2xl border p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-card ${
                        isActive
                          ? 'bg-amber-50/70 border-amber-500 shadow-card'
                          : `bg-surface-sunken/45 border-border-subtle hover:bg-surface ${visual.ringHover}`
                      }`}
                    >
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onAnalyzePreset(preset)}
                        className="w-full text-left flex items-start gap-3.5 disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-lg"
                      >
                        <span
                          className={`mt-0.5 flex items-center justify-center w-10 h-10 rounded-xl shrink-0 shadow-xs ${visual.iconBg}`}
                          aria-hidden="true"
                        >
                          <PresetIcon className="w-5 h-5" />
                        </span>

                        <div className="space-y-1.5 min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="px-2 py-0.5 rounded-md bg-brand text-white text-[10px] font-mono font-semibold tracking-tight">
                              {preset.code}
                            </span>
                            <span className="text-[11px] font-medium text-ink-subtle truncate">
                              {preset.department}
                            </span>
                          </div>
                          <h3 className="text-[15px] font-bold text-brand group-hover:text-accent-strong transition-colors leading-snug">
                            {preset.title}
                          </h3>
                          <p className="text-xs text-ink-muted leading-relaxed line-clamp-2">
                            {preset.shortDescription}
                          </p>
                        </div>

                        <span className="mt-1 flex items-center justify-center w-8 h-8 rounded-full bg-surface ring-1 ring-border-subtle text-brand group-hover:bg-brand group-hover:text-amber-300 group-hover:ring-brand transition-colors shrink-0">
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
                        className="mt-2.5 ml-[54px] inline-flex items-center gap-1.5 text-xs font-semibold text-accent-strong underline underline-offset-4 hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-sm"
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
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
