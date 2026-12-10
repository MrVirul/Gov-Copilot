'use client';

import { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  BookOpenCheck,
  Check,
  ChevronRight,
  CreditCard,
  ExternalLink,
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
    breadcrumbHome: string;
    breadcrumbCurrent: string;
    sectionBannerTitle: string;
    linkboxItems: [string, string, string];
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
    importantLinksHeading: string;
  }
> = {
  en: {
    breadcrumbHome: 'Home',
    breadcrumbCurrent: 'Form Assistant',
    sectionBannerTitle: 'SERVICES & FORM ASSISTANCE',
    linkboxItems: ['DOCUMENT SCANNER', 'OFFICIAL PRESETS', 'ZERO SERVER STORAGE'],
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
    dropCta: 'Drop your government form here or click to browse',
    dropActive: 'Release to scan document',
    dropSub: 'JPG, PNG, WebP, or PDF · max 10 MB',
    chooseAnother: 'Choose another file',
    noLogin: 'Processed in browser memory — no login required',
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
    presetsSection: 'Official Sri Lankan Form Presets',
    verifyingRelevance: 'Verifying document relevance…',
    openPreset: 'Open',
    importantLinksHeading: 'IMPORTANT GOVERNMENT LINKS',
  },
  si: {
    breadcrumbHome: 'මුල් පිටුව',
    breadcrumbCurrent: 'පෝරම සහායකයා',
    sectionBannerTitle: 'සේවා සහ පෝරම සහාය',
    linkboxItems: ['පෝරම ස්කෑනරය', 'නිල පෝරම', 'දත්ත ගබඩා නොකෙරේ'],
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
    dropCta: 'ඔබගේ රජයේ පෝරමය මෙතැනට දමන්න හෝ තෝරන්න',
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
    importantLinksHeading: 'වැදගත් රජයේ සබැඳි',
  },
  ta: {
    breadcrumbHome: 'முகப்பு',
    breadcrumbCurrent: 'படிவ உதவியாளர்',
    sectionBannerTitle: 'சேவைகள் மற்றும் படிவ உதவி',
    linkboxItems: ['படிவ ஸ்கேனர்', 'அதிகாரப்பூர்வ படிவங்கள்', 'தரவு சேமிக்கப்படாது'],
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
    dropCta: 'உங்கள் அரசுப் படிவத்தை இங்கே விடவும் அல்லது தேர்ந்தெடுக்கவும்',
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
    importantLinksHeading: 'முக்கிய அரசு இணைப்புகள்',
  },
};

const PRESET_ICONS: Record<FormPreset['id'], typeof BookOpenCheck> = {
  'passport-k35a': BookOpenCheck,
  'nic-renewal': CreditCard,
  'grama-niladhari': Stamp,
};

const PILLAR_ICONS = [Sparkles, ScanLine, Printer] as const;

const IMPORTANT_GOV_LINKS = [
  {
    title: 'GOV.LK National Portal',
    desc: 'Official electronic information & eServices gateway of Sri Lanka',
    href: 'https://www.gov.lk/',
  },
  {
    title: 'Dept. of Immigration',
    desc: 'Passports, visas, dual citizenship & travel documents',
    href: 'https://www.immigration.gov.lk/',
  },
  {
    title: 'Registration of Persons',
    desc: 'National Identity Card (NIC) applications & renewals',
    href: 'https://drp.gov.lk/',
  },
  {
    title: 'GIC - 1919',
    desc: 'Government Information Center hotline & citizen services',
    href: 'https://www.gic.gov.lk/',
  },
  {
    title: 'Parliament of Sri Lanka',
    desc: 'Acts, gazettes, and legislative directory of Sri Lanka',
    href: 'https://www.parliament.lk/',
  },
];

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
      className="bg-white border border-[#dcdcdc] rounded-[3px] shadow-card p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8"
    >
      <div className="lg:col-span-5 space-y-5">
        <div className="flex items-center gap-3">
          <span className="flex items-center justify-center w-10 h-10 rounded-[3px] bg-[#015989] text-white">
            <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="text-base font-bold text-[#015989]">{local.progressTitle}</h2>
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
                      ? 'text-[#015989] font-semibold'
                      : 'text-[#6e6e6e]'
                }`}
              >
                <span
                  className={`mt-0.5 flex items-center justify-center w-5 h-5 rounded-[3px] text-[11px] shrink-0 ${
                    done
                      ? 'bg-status-verified text-white'
                      : active
                        ? 'bg-[#0178ba] text-white'
                        : 'bg-[#efefef] border border-[#cccccc]'
                  }`}
                >
                  {done ? (
                    <Check className="w-3 h-3" aria-hidden="true" />
                  ) : active ? (
                    <span className="w-1.5 h-1.5 rounded-full bg-[#7accfc] animate-pulse" />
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
        <div className="shimmer h-5 w-2/3 rounded-[3px]" />
        <div className="shimmer h-3 w-1/3 rounded-[3px]" />
        <div className="space-y-2 pt-2">
          <div className="shimmer h-3 w-full rounded-[3px]" />
          <div className="shimmer h-3 w-11/12 rounded-[3px]" />
          <div className="shimmer h-3 w-4/5 rounded-[3px]" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          {[0, 1, 2, 3].map((n) => (
            <div
              key={n}
              className="rounded-[3px] border border-[#dcdcdc] p-4 space-y-2"
            >
              <div className="shimmer h-3 w-1/2 rounded-[3px]" />
              <div className="shimmer h-3 w-full rounded-[3px]" />
              <div className="shimmer h-3 w-3/4 rounded-[3px]" />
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
    <section aria-labelledby="step1-heading" className="space-y-5">
      {/* Official GOV.LK .header-bar Cerulean Banner (#0178ba) */}
      <div className="bg-[#0178ba] text-white rounded-[3px] border border-[#015989]/25 overflow-hidden">
        <div className="px-5 sm:px-8 py-6 sm:py-7 space-y-4">
          {/* Breadcrumb matching GOV.LK .breadcrumb */}
          <nav aria-label="Breadcrumb">
            <ol className="flex items-center gap-1.5 text-xs text-[#e9ecef]">
              <li>{local.breadcrumbHome}</li>
              <li aria-hidden="true">
                <ChevronRight className="w-3.5 h-3.5 opacity-80" />
              </li>
              <li className="font-semibold text-white">{local.breadcrumbCurrent}</li>
            </ol>
          </nav>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
            <div className="lg:col-span-7 space-y-2">
              <h1
                id="step1-heading"
                className={`font-display font-bold text-white ${
                  isIndic
                    ? 'text-2xl sm:text-[1.75rem] leading-[1.35]'
                    : 'text-2xl sm:text-[32px] leading-[1.2]'
                }`}
              >
                {copy.heroTitle}
              </h1>
              <div aria-hidden="true" className="h-[3px] w-12 bg-[#FF6B35]" />
              <p
                className={`text-white/95 max-w-2xl ${
                  isIndic
                    ? 'text-sm sm:text-[15px] leading-[1.7]'
                    : 'text-[15px] sm:text-[17px] leading-snug'
                }`}
              >
                {copy.heroSubtitle}
              </p>
            </div>

            {/* Compact 3-pillar strip inside banner */}
            <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-2">
              {local.pillars.map((p, idx) => {
                const Icon = PILLAR_ICONS[idx];
                return (
                  <div
                    key={p.code}
                    className="flex items-start gap-2.5 px-3 py-2 rounded-[3px] bg-[#015989]/60 border border-white/15"
                  >
                    <Icon
                      className="w-4 h-4 text-[#7accfc] mt-0.5 shrink-0"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white leading-snug">
                        {p.title}
                      </p>
                      <p className="text-[11px] text-white/85 leading-snug mt-0.5">
                        {p.desc}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Main White Content Container (#body-content .white-background) */}
      <AnimatePresence mode="wait">
        {isAnalyzing ? (
          <motion.div
            key="progress"
            initial={{ opacity: 0, y: 6 }}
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
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="space-y-5"
          >
            {/* Section 1: Document Scanner inside GOV.LK white container */}
            <div className="bg-white border border-[#dcdcdc] rounded-[3px] overflow-hidden">
              {/* GOV.LK #topic-bg header strip */}
              <div className="bg-[#efefef] border-b border-[#dcdcdc] px-5 sm:px-6 py-3.5">
                <h2 className="font-display text-[17px] sm:text-[19px] font-bold uppercase tracking-wide text-[#015989]">
                  {local.sectionBannerTitle}
                </h2>
                <div className="mt-1.5 flex flex-wrap items-center gap-y-1 text-[12px] sm:text-[13px] font-bold text-[#015989]">
                  <a
                    href="#scanner-panel"
                    className="hover:underline underline-offset-4"
                  >
                    {local.linkboxItems[0]}
                  </a>
                  <span className="px-2.5 text-[#FF6B35] font-bold" aria-hidden="true">
                    |
                  </span>
                  <a
                    href="#presets-grid"
                    className="hover:underline underline-offset-4"
                  >
                    {local.linkboxItems[1]}
                  </a>
                  <span className="px-2.5 text-[#FF6B35] font-bold" aria-hidden="true">
                    |
                  </span>
                  <span className="text-[#464646] font-semibold">
                    {local.linkboxItems[2]}
                  </span>
                </div>
              </div>

              {/* Scanner Body */}
              <div id="scanner-panel" className="p-5 sm:p-7 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-[#015989]">
                      {copy.uploadTitle}
                    </h3>
                    <p className="text-sm text-[#464646] mt-0.5">{copy.uploadHint}</p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-xs text-ink-subtle">
                    <ShieldCheck
                      className="w-4 h-4 text-status-verified shrink-0"
                      aria-hidden="true"
                    />
                    <span>{local.noLogin}</span>
                  </span>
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
                    className={`group w-full min-h-[190px] rounded-[3px] border-2 border-dashed flex flex-col items-center justify-center text-center p-6 gap-3.5 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0178ba] ${
                      isDragging
                        ? 'border-[#FF6B35] bg-[#fff2ec]'
                        : 'border-[#cccccc] bg-[#fafafa] hover:border-[#015989] hover:bg-[#f2f8fc]'
                    }`}
                  >
                    <span
                      className={`flex items-center justify-center w-12 h-12 rounded-[3px] transition-colors ${
                        isDragging
                          ? 'bg-[#FF6B35] text-white'
                          : 'bg-[#015989] text-white group-hover:bg-[#005180]'
                      }`}
                    >
                      <Upload className="w-5 h-5" aria-hidden="true" />
                    </span>

                    <div className="space-y-1">
                      <p className="text-sm sm:text-[15px] font-bold text-[#015989]">
                        {isDragging ? local.dropActive : local.dropCta}
                      </p>
                      <p className="text-xs font-mono text-ink-subtle">
                        {local.dropSub}
                      </p>
                    </div>
                  </button>
                ) : (
                  <div className="rounded-[3px] border border-[#cccccc] bg-[#fafafa] p-4 flex flex-col gap-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-9 h-9 rounded-[3px] bg-[#015989] text-white flex items-center justify-center shrink-0">
                          {uploadedForm.mimeType === 'application/pdf' ? (
                            <FileText className="w-4 h-4" aria-hidden="true" />
                          ) : (
                            <FileCheck2 className="w-4 h-4" aria-hidden="true" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-black truncate">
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
                        className="flex items-center justify-center w-9 h-9 text-[#595959] hover:text-black hover:bg-[#ededed] rounded-[3px] transition-colors disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0178ba]"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {uploadedForm.previewUrl ? (
                      <div className="relative w-full h-44 rounded-[3px] overflow-hidden border border-[#dcdcdc] bg-white flex items-center justify-center">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={uploadedForm.previewUrl}
                          alt={`Preview of ${uploadedForm.fileName}`}
                          className="max-h-full max-w-full object-contain"
                        />
                      </div>
                    ) : (
                      <div className="h-44 rounded-[3px] border border-[#dcdcdc] bg-white flex flex-col items-center justify-center gap-2">
                        <FileText className="w-8 h-8 text-[#015989]" aria-hidden="true" />
                        <span className="text-xs font-medium text-[#464646]">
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
                      className="inline-flex items-center min-h-10 text-xs font-semibold text-[#015989] hover:underline underline-offset-4 disabled:opacity-50 cursor-pointer"
                    >
                      {local.chooseAnother}
                    </button>
                  ) : (
                    <span className="text-xs text-ink-subtle">
                      {copy.presetsSubheading}
                    </span>
                  )}

                  <button
                    type="button"
                    disabled={!uploadedForm || isBusy}
                    onClick={onAnalyzeUploaded}
                    className="inline-flex items-center justify-center gap-2 min-h-11 px-5 text-sm font-semibold text-white bg-[#015989] hover:bg-[#005180] active:bg-[#033f61] disabled:opacity-40 disabled:cursor-not-allowed rounded-[3px] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0178ba]"
                  >
                    {isValidatingOod ? (
                      <>
                        <Loader2
                          className="w-4 h-4 animate-spin text-[#7accfc]"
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
            </div>

            {/* Section 2: Official Sri Lankan Presets — Iconic GOV.LK .row-boxes .col-3 Tile Grid */}
            <div
              id="presets-grid"
              className="bg-white border border-[#dcdcdc] rounded-[3px] overflow-hidden"
            >
              <div className="bg-[#efefef] border-b border-[#dcdcdc] px-5 sm:px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <h2 className="font-display text-[17px] sm:text-[19px] font-bold uppercase tracking-wide text-[#015989]">
                  {copy.presetsHeading}
                </h2>
                <span className="text-xs font-semibold text-[#464646]">
                  {local.presetsSection}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#ededed]">
                {FORM_PRESETS.map((preset) => {
                  const isActive = activePresetId === preset.id;
                  const t = preset.localized[language];
                  const PresetIcon = PRESET_ICONS[preset.id];

                  return (
                    <div
                      key={preset.id}
                      className={`group flex flex-col justify-between transition-colors duration-150 ${
                        isActive
                          ? 'bg-[#005180]'
                          : 'bg-white hover:bg-[#005180]'
                      }`}
                    >
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onAnalyzePreset(preset)}
                        className="flex-1 w-full px-6 pt-7 pb-5 text-center flex flex-col items-center gap-3 disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#7accfc]"
                      >
                        {/* Centered GOV.LK Service Icon */}
                        <span
                          className={`flex items-center justify-center w-14 h-14 transition-colors ${
                            isActive
                              ? 'text-[#7accfc]'
                              : 'text-[#015989] group-hover:text-[#7accfc]'
                          }`}
                          aria-hidden="true"
                        >
                          {isActive ? (
                            <Loader2 className="w-10 h-10 animate-spin" />
                          ) : (
                            <PresetIcon className="w-11 h-11" strokeWidth={1.6} />
                          )}
                        </span>

                        <span
                          className={`font-mono text-[11px] font-semibold px-2 py-0.5 rounded-[3px] border transition-colors ${
                            isActive
                              ? 'bg-[#033f61] text-[#7accfc] border-[#7accfc]/40'
                              : 'bg-[#efefef] text-[#015989] border-[#dcdcdc] group-hover:bg-[#033f61] group-hover:text-[#7accfc] group-hover:border-[#7accfc]/40'
                          }`}
                        >
                          {preset.code}
                        </span>

                        <h3
                          className={`text-[13.5px] font-bold uppercase tracking-wide leading-snug transition-colors ${
                            isActive
                              ? 'text-[#7accfc]'
                              : 'text-black group-hover:text-[#7accfc]'
                          }`}
                        >
                          {t.title}
                        </h3>

                        <p
                          className={`text-[13.5px] leading-relaxed transition-colors ${
                            isActive
                              ? 'text-[#7accfc]/90'
                              : 'text-[#333333] group-hover:text-[#7accfc]'
                          }`}
                        >
                          {t.shortDescription}
                        </p>

                        <p
                          className={`text-[11px] font-medium transition-colors ${
                            isActive
                              ? 'text-white/80'
                              : 'text-[#595959] group-hover:text-white/80'
                          }`}
                        >
                          {t.department}
                        </p>
                      </button>

                      {/* Bottom Official Link Strip */}
                      <div
                        className={`px-5 py-2.5 border-t text-center transition-colors ${
                          isActive
                            ? 'border-white/15 bg-[#033f61]/40'
                            : 'border-[#ededed] bg-[#fafafa] group-hover:border-white/15 group-hover:bg-[#033f61]/40'
                        }`}
                      >
                        <a
                          href={preset.officialResourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`inline-flex items-center justify-center gap-1.5 text-xs font-semibold underline underline-offset-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7accfc] rounded-[2px] ${
                            isActive
                              ? 'text-white hover:text-[#7accfc]'
                              : 'text-[#015989] group-hover:text-white hover:text-[#7accfc]'
                          }`}
                        >
                          <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>
                            {preset.officialResourceType === 'form'
                              ? copy.officialFormDownload
                              : copy.officialGuidanceDownload}
                          </span>
                          <ExternalLink className="w-3 h-3 opacity-75" aria-hidden="true" />
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Section 3: GOV.LK Important Links 5-column Institutional Strip */}
            <div className="bg-white border border-[#dcdcdc] rounded-[3px] overflow-hidden">
              <div className="bg-[#efefef] border-b border-[#dcdcdc] px-5 sm:px-6 py-3">
                <h2 className="font-display text-[15px] sm:text-[17px] font-bold uppercase tracking-wide text-[#015989]">
                  {local.importantLinksHeading}
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-[#ededed]">
                {IMPORTANT_GOV_LINKS.map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-4 sm:p-5 text-center flex flex-col items-center justify-start gap-1.5 hover:bg-[#f2f8fc] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0178ba]"
                  >
                    <span className="font-display text-[15px] font-bold text-[#015989] hover:underline">
                      {item.title}
                    </span>
                    <span className="text-xs text-[#464646] leading-relaxed">
                      {item.desc}
                    </span>
                  </a>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
