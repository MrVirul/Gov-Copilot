'use client';

import { useEffect, useRef, useState } from 'react';
import Markdown from 'react-markdown';
import {
  FileText,
  Loader2,
  Mic,
  MicOff,
  Paperclip,
  Send,
  Volume2,
  VolumeX,
  X,
  MessageSquareText,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { FORM_PRESETS, LANGUAGE_OPTIONS, UI_COPY } from '@/lib/presets';
import { encodeUploadedFile, type EncodedFile } from '@/lib/sample-docs';
import type {
  DocumentVerificationResult,
  FormAnalysis,
  FormPreset,
  HelperMessage,
  LanguageCode,
} from '@/lib/types';

interface SpeechRecognitionResultLike {
  transcript: string;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<ArrayLike<SpeechRecognitionResultLike>>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface HelperDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  language: LanguageCode;
  analysis: FormAnalysis | null;
  activePresetId: FormPreset['id'] | null;
  verifications: Record<string, DocumentVerificationResult>;
  messages: HelperMessage[];
  onAddMessage: (msg: HelperMessage) => void;
  onNotifyError: (title: string, message: string) => void;
}

const DEFAULT_SUGGESTIONS: Record<LanguageCode, string[]> = {
  en: [
    'Which forms need a Grama Niladhari signature?',
    'What proof of residence is accepted in Sri Lanka?',
    'Should I bring originals or photocopies to the office?',
  ],
  si: [
    'ග්‍රාම නිලධාරී අත්සන අවශ්‍ය වෙන්නේ මොන පෝරම වලටද?',
    'ලිපිනය තහවුරු කිරීමට පිළිගන්නා ලියකියවිලි මොනවාද?',
    'මුල් පිටපත් සමග ඡායාපිටපත් ගෙන යා යුතුද?',
  ],
  ta: [
    'எந்தப் படிவங்களுக்கு கிராம சேவகர் கையொப்பம் தேவை?',
    'முகவரி சான்றுக்கு எந்த ஆவணங்கள் ஏற்றுக்கொள்ளப்படும்?',
    'அசல் ஆவணங்களுடன் நகல்களும் கொண்டு செல்ல வேண்டுமா?',
  ],
  singlish: [
    'Mekata Grama Niladhari sign eka oneda?',
    'Address proof walata utility bill ekak athi da?',
    'Original ekath ekka photocopy aran yanna oneda?',
  ],
};

export default function HelperDrawer({
  isOpen,
  onClose,
  language,
  analysis,
  activePresetId,
  verifications,
  messages,
  onAddMessage,
  onNotifyError,
}: HelperDrawerProps) {
  const copy = UI_COPY[language];
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [completedForm, setCompletedForm] = useState<EncodedFile | null>(null);
  const [completedFormReview, setCompletedFormReview] = useState<string | null>(
    null
  );
  const completedFormInputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const idCounterRef = useRef(0);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isSending]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const handleCloseDrawer = () => {
    recognitionRef.current?.stop();
    setIsListening(false);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingMessageId(null);
    onClose();
  };

  const activePreset = activePresetId
    ? FORM_PRESETS.find((p) => p.id === activePresetId)
    : null;

  const suggestions =
    activePreset?.suggestedQuestions[language] ?? DEFAULT_SUGGESTIONS[language];

  const handleCompletedFormSelection = async (file: File | undefined) => {
    if (!file) return;

    try {
      const encodedFile = await encodeUploadedFile(file);
      setCompletedForm(encodedFile);
      setCompletedFormReview(null);
    } catch (err) {
      onNotifyError(
        'Could not add completed form',
        err instanceof Error
          ? err.message
          : 'Please select a valid JPG, PNG, WebP, or PDF file.'
      );
    }
  };

  const handleToggleVoice = () => {
    if (typeof window === 'undefined') return;

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      onNotifyError(
        'Voice input unavailable',
        'Your browser does not support Web Speech voice recognition. You can still type your question below.'
      );
      return;
    }

    const langMeta =
      LANGUAGE_OPTIONS.find((l) => l.code === language) ?? LANGUAGE_OPTIONS[0];
    const recognition = new SpeechRec();
    recognition.lang = langMeta.speechLang;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript ?? '';
      if (transcript.trim()) {
        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };

    recognition.onerror = (event) => {
      setIsListening(false);
      if (event.error === 'not-allowed') {
        onNotifyError(
          'Microphone permission blocked',
          'Allow microphone access in your browser to ask questions by voice.'
        );
      }
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    setIsListening(true);
    recognition.start();
  };

  const handleSpeakMessage = (msg: HelperMessage) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    if (speakingMessageId === msg.id) {
      window.speechSynthesis.cancel();
      setSpeakingMessageId(null);
      return;
    }

    window.speechSynthesis.cancel();
    const langMeta =
      LANGUAGE_OPTIONS.find((l) => l.code === language) ?? LANGUAGE_OPTIONS[0];
    const utterance = new SpeechSynthesisUtterance(
      msg.text.replace(/[*#_`]/g, '')
    );
    utterance.lang = langMeta.speechLang;
    utterance.onend = () => setSpeakingMessageId(null);
    utterance.onerror = () => setSpeakingMessageId(null);
    setSpeakingMessageId(msg.id);
    window.speechSynthesis.speak(utterance);
  };

  const handleSubmit = async (questionOverride?: string) => {
    const questionText =
      (questionOverride ?? input).trim() ||
      (completedForm && !completedFormReview
        ? copy.helperReviewPrompt
        : '');
    if (!questionText || isSending) return;
    const formToReview =
      completedForm && !completedFormReview ? completedForm : null;

    idCounterRef.current += 1;
    const userMsg: HelperMessage = {
      id: `user-${idCounterRef.current}`,
      role: 'user',
      text: questionText,
      timestamp: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };

    onAddMessage(userMsg);
    setInput('');
    setIsSending(true);

    try {
      const res = await fetch('/api/ask-helper', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: questionText,
          language,
          formContext: analysis,
          verifications,
          completedForm: formToReview
            ? {
                fileData: formToReview.base64Data,
                mimeType: formToReview.mimeType,
              }
            : undefined,
          completedFormReview: completedFormReview ?? undefined,
          history: [...messages, userMsg].slice(-6),
        }),
      });

      const data = (await res.json()) as {
        answer?: string;
        reviewSummary?: string;
        error?: string;
      };
      if (!res.ok || !data.answer) {
        throw new Error(data.error || 'Could not get a response from RajaSeva.');
      }

      if (formToReview) {
        setCompletedFormReview(data.reviewSummary || data.answer);
      }

      idCounterRef.current += 1;
      onAddMessage({
        id: `assistant-${idCounterRef.current}`,
        role: 'assistant',
        text: data.answer,
        timestamp: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
      });
    } catch (err) {
      onNotifyError(
        'Helper could not answer',
        err instanceof Error ? err.message : 'Please try again in a moment.'
      );
    } finally {
      setIsSending(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="no-print fixed inset-0 z-40 flex justify-end">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={handleCloseDrawer}
            className="fixed inset-0 bg-slate-900/35"
            aria-hidden="true"
          />

          {/* Slide-over panel */}
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-labelledby="helper-drawer-title"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-md bg-white h-full border-l border-slate-200 shadow-2xl flex flex-col"
          >
            {/* Header */}
            <div className="px-5 py-4 bg-[#0F2942] text-white flex items-start justify-between gap-3">
              <div className="space-y-0.5 min-w-0">
                <div className="flex items-center gap-2">
                  <MessageSquareText
                    className="w-4 h-4 text-[#F59E0B] shrink-0"
                    aria-hidden="true"
                  />
                  <h2
                    id="helper-drawer-title"
                    className="text-base font-semibold truncate"
                  >
                    {copy.helperTitle}
                  </h2>
                </div>
                <p className="text-xs text-slate-300 leading-snug">
                  {copy.helperSubtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={handleCloseDrawer}
                aria-label="Close helper drawer"
                className="p-1.5 text-slate-300 hover:text-white rounded-md cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F59E0B]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Active Form Context Strip */}
            <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 text-xs text-slate-600 truncate">
              <span className="font-semibold text-[#0F2942]">Context: </span>
              {analysis ? analysis.formTitle : 'General Sri Lankan Gov Forms'}
            </div>

            {/* Conversation List */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {messages.length === 0 ? (
                <div className="space-y-4 py-2">
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Ask anything about filling out this form, required stamps,
                    Grama Niladhari signatures, or supporting documents.
                  </p>
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-slate-500">
                      Quick questions to try
                    </p>
                    <div className="flex flex-col gap-2">
                      {suggestions.map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => void handleSubmit(q)}
                          className="text-left text-xs sm:text-[13px] px-3.5 py-2.5 rounded-lg border border-slate-200 bg-slate-50/70 hover:bg-amber-50/60 hover:border-[#D97706]/50 text-[#0F2942] transition-colors cursor-pointer"
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  {messages.map((msg) => {
                    const isUser = msg.role === 'user';
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col gap-1 ${
                          isUser ? 'items-end' : 'items-start'
                        }`}
                      >
                        <div
                          className={`max-w-[88%] rounded-xl px-4 py-3 text-sm leading-relaxed ${
                            isUser
                              ? 'bg-[#0F2942] text-white'
                              : 'bg-slate-100 text-slate-800 border border-slate-200/80'
                          }`}
                        >
                          {isUser ? (
                            <p>{msg.text}</p>
                          ) : (
                            <div className="prose prose-sm prose-slate max-w-none [&>p]:my-1 [&>ul]:my-1.5 [&>ul]:pl-4">
                              <Markdown>{msg.text}</Markdown>
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-2 px-1 text-[11px] text-slate-400 font-mono tabular-nums">
                          <span>{msg.timestamp}</span>
                          {!isUser && (
                            <button
                              type="button"
                              onClick={() => handleSpeakMessage(msg)}
                              aria-label="Read answer aloud"
                              className="inline-flex items-center gap-1 text-slate-500 hover:text-[#0F2942] cursor-pointer"
                            >
                              {speakingMessageId === msg.id ? (
                                <>
                                  <VolumeX className="w-3.5 h-3.5 text-[#D97706]" />
                                  <span>Stop</span>
                                </>
                              ) : (
                                <>
                                  <Volume2 className="w-3.5 h-3.5" />
                                  <span>Listen</span>
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {isSending && (
                    <div className="flex items-center gap-2 text-xs text-slate-500 py-1">
                      <Loader2 className="w-4 h-4 animate-spin text-[#D97706]" />
                      <span>Checking form rules…</span>
                    </div>
                  )}
                </>
              )}
              <div ref={scrollEndRef} />
            </div>

            {/* Composer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSubmit();
              }}
              className="p-4 border-t border-slate-200 bg-white space-y-2"
            >
              <input
                ref={completedFormInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                className="hidden"
                onChange={(e) => {
                  void handleCompletedFormSelection(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              {completedForm && (
                <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                  <FileText
                    className="h-4 w-4 shrink-0 text-[#0F2942]"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium text-slate-800">
                      {completedForm.fileName}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {completedFormReview
                        ? copy.helperReviewComplete
                        : copy.helperReviewReady}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isSending}
                    onClick={() => {
                      setCompletedForm(null);
                      setCompletedFormReview(null);
                    }}
                    aria-label={copy.helperRemoveForm}
                    className="rounded p-1 text-slate-500 hover:bg-slate-200 hover:text-slate-900 disabled:opacity-50"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              )}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isSending}
                  onClick={() => completedFormInputRef.current?.click()}
                  aria-label={copy.helperAttachForm}
                  title={copy.helperAttachForm}
                  className="rounded-lg border border-slate-300 bg-slate-50 p-2.5 text-[#0F2942] transition-colors hover:bg-slate-100 disabled:opacity-50"
                >
                  <Paperclip className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={handleToggleVoice}
                  aria-label={isListening ? copy.voiceStop : copy.voiceStart}
                  title={isListening ? copy.voiceStop : copy.voiceStart}
                  className={`p-2.5 rounded-lg border transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2942] ${
                    isListening
                      ? 'bg-rose-600 text-white border-rose-600'
                      : 'bg-slate-50 text-[#0F2942] border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  {isListening ? (
                    <MicOff className="w-4 h-4" />
                  ) : (
                    <Mic className="w-4 h-4" />
                  )}
                </button>

                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={
                    isListening ? 'Listening… speak now' : copy.helperPlaceholder
                  }
                  className="flex-1 min-w-0 px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0F2942]/20 focus:border-[#0F2942]"
                />

                <button
                  type="submit"
                  disabled={
                    (!input.trim() &&
                      !(completedForm && !completedFormReview)) ||
                    isSending
                  }
                  aria-label="Send question"
                  className="p-2.5 rounded-lg bg-[#D97706] hover:bg-[#B45309] text-white disabled:opacity-45 disabled:cursor-not-allowed transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2942]"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
              <p className="text-[11px] leading-relaxed text-slate-500">
                {copy.helperUploadDisclosure}
              </p>
              {isListening && (
                <p className="text-xs text-rose-600 font-medium">
                  Microphone active — speak clearly in English, Sinhala, Tamil, or Singlish.
                </p>
              )}
            </form>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
