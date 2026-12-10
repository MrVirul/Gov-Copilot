'use client';

import { useRef, useState } from 'react';
import {
  ArrowRight,
  FileText,
  Loader2,
  Upload,
  X,
  FileCheck2,
} from 'lucide-react';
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
        'File could not be added',
        err instanceof Error ? err.message : 'Please select a valid JPG, PNG, WebP, or PDF file.'
      );
    }
  };

  return (
    <section aria-labelledby="step1-heading" className="space-y-8">
      {/* Hero introduction */}
      <div className="max-w-3xl space-y-3">
        <h1
          id="step1-heading"
          className="text-2xl sm:text-3xl lg:text-[2.25rem] font-bold tracking-tight text-[#0F2942] leading-tight text-balance"
        >
          {copy.heroTitle}
        </h1>
        <p className="text-base text-slate-600 leading-relaxed max-w-2xl">
          {copy.heroSubtitle}
        </p>
      </div>

      {/* 2-Column Balanced Grid: Left = Drag & Drop Uploader | Right = 3 Demo Presets */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Upload Form Card */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-6">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-[#0F2942]">
              {copy.uploadTitle}
            </h2>
            <p className="text-sm text-slate-600">{copy.uploadHint}</p>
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
              className={`flex-1 min-h-[220px] w-full rounded-lg border-2 border-dashed transition-colors flex flex-col items-center justify-center text-center p-6 gap-3 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2942] ${
                isDragging
                  ? 'border-[#D97706] bg-amber-50/50'
                  : 'border-slate-300 bg-slate-50/70 hover:border-[#0F2942] hover:bg-slate-50'
              }`}
            >
              <div className="w-12 h-12 rounded-full bg-[#0F2942]/8 flex items-center justify-center text-[#0F2942]">
                <Upload className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[#0F2942]">
                  Click to choose a file or drag and drop
                </p>
                <p className="text-xs text-slate-500">{copy.uploadFormats}</p>
              </div>
            </button>
          ) : (
            <div className="flex-1 min-h-[220px] rounded-lg border border-slate-200 bg-slate-50/70 p-4 flex flex-col justify-between gap-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-lg bg-[#0F2942]/10 text-[#0F2942] flex items-center justify-center shrink-0">
                    {uploadedForm.mimeType === 'application/pdf' ? (
                      <FileText className="w-5 h-5" aria-hidden="true" />
                    ) : (
                      <FileCheck2 className="w-5 h-5" aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {uploadedForm.fileName}
                    </p>
                    <p className="text-xs text-slate-500">
                      {isValidatingOod
                        ? 'Verifying document relevance...'
                        : uploadedForm.mimeType === 'application/pdf'
                          ? 'PDF Document · Ready for AI breakdown'
                          : 'Image Form · Ready for AI breakdown'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onSelectFile(null)}
                  aria-label="Remove uploaded form"
                  className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 rounded-md transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {uploadedForm.previewUrl ? (
                <div className="relative w-full h-40 rounded-md overflow-hidden border border-slate-200 bg-white flex items-center justify-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={uploadedForm.previewUrl}
                    alt={`Preview of ${uploadedForm.fileName}`}
                    className="max-h-full max-w-full object-contain"
                  />
                </div>
              ) : (
                <div className="h-36 rounded-md border border-slate-200 bg-white flex flex-col items-center justify-center text-slate-500 gap-2">
                  <FileText className="w-8 h-8 text-[#0F2942]" aria-hidden="true" />
                  <span className="text-xs font-medium text-slate-600">
                    PDF loaded securely in browser memory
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
                className="text-xs font-medium text-slate-600 hover:text-[#0F2942] underline underline-offset-4 disabled:opacity-50 cursor-pointer"
              >
                Choose another file
              </button>
            ) : (
              <span className="text-xs text-slate-500">
                No account or login needed
              </span>
            )}

            <button
              type="button"
              disabled={!uploadedForm || isBusy}
              onClick={onAnalyzeUploaded}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0F2942] hover:bg-[#163B5E] disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D97706]"
            >
              {isValidatingOod ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-[#F59E0B]" aria-hidden="true" />
                  <span>Verifying document relevance...</span>
                </>
              ) : isAnalyzing && !activePresetId ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>{copy.analyzingButton}</span>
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

        {/* Right: 3 One-Click Demo Presets */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-[#0F2942]">
              {copy.presetsHeading}
            </h2>
            <p className="text-sm text-slate-600">{copy.presetsSubheading}</p>
          </div>

          <div className="divide-y divide-slate-200 border-t border-b border-slate-200 flex-1 flex flex-col justify-between">
            {FORM_PRESETS.map((preset, idx) => {
              const isLoadingThis = isAnalyzing && activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  disabled={isBusy}
                  onClick={() => onAnalyzePreset(preset)}
                  className="group w-full py-4 text-left flex items-start justify-between gap-4 hover:bg-slate-50/90 -mx-2 px-2 rounded-lg transition-colors disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D97706]"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono tabular-nums font-medium text-[#D97706]">
                        0{idx + 1}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-slate-700">
                        {preset.code}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{preset.department}</span>
                    </div>
                    <h3 className="text-[15px] font-semibold text-[#0F2942] group-hover:text-[#D97706] transition-colors">
                      {preset.title}
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {preset.shortDescription}
                    </p>
                  </div>

                  <span className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F2942] group-hover:text-[#D97706] whitespace-nowrap shrink-0">
                    {isLoadingThis ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin text-[#D97706]" aria-hidden="true" />
                        <span>Loading…</span>
                      </>
                    ) : (
                      <>
                        <span>{copy.tryPreset}</span>
                        <ArrowRight
                          className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5"
                          aria-hidden="true"
                        />
                      </>
                    )}
                  </span>
                </button>
              );
            })}
          </div>

          <p className="text-xs text-slate-500">
            Powered by live structured analysis — every preset generates real
            multilingual guidance tailored to Sri Lankan office rules.
          </p>
        </div>
      </div>
    </section>
  );
}
