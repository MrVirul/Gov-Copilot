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
  Sparkles,
  User,
  Landmark,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { FORM_PRESETS, LANGUAGE_OPTIONS, UI_COPY } from '@/lib/presets';
import { encodeUploadedFile, type EncodedFile } from '@/lib/sample-docs';
import { fmt } from '@/lib/ui-copy-extra';
import { useFocusTrap } from '@/hooks/use-focus-trap';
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
      onNotifyError(copy.voiceUnavailableTitle, copy.voiceUnavailableMsg);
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
        onNotifyError(copy.micBlockedTitle, copy.micBlockedMsg);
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
        throw new Error(data.error || 'Could not get a response from Gov-Copilot.');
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
        copy.helperFailTitle,
        err instanceof Error ? err.message : 'Please try again in a moment.'
      );
    } finally {
      setIsSending(false);
    }
  };


  const drawerRef = useRef<HTMLElement | null>(null);
  useFocusTrap(drawerRef, isOpen, handleCloseDrawer);

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="no-print fixed inset-0 z-40 flex justify-end">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={handleCloseDrawer}
            className="fixed inset-0 bg-brand/40 backdrop-blur-sm"
            aria-hidden="true"
          />

          {/* Slide-over panel */}
          <motion.aside
            ref={drawerRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="helper-drawer-title"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 34 }}
            className="relative z-10 w-full max-w-md bg-canvas h-full border-l border-border-subtle shadow-elevated flex flex-col"
          >
            {/* Header */}
            <div className="px-5 py-4 bg-brand text-white flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <span className="flex items-center justify-center w-10 h-10 rounded-xl bg-white/10 ring-1 ring-white/15 shrink-0">
                  <MessageSquareText className="w-5 h-5 text-amber-400" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h2
                    id="helper-drawer-title"
                    className="text-base font-bold truncate font-display"
                  >
                    {copy.helperTitle}
                  </h2>
                  <p className="text-xs text-slate-300 leading-snug">
                    {copy.helperSubtitle}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCloseDrawer}
                aria-label={copy.closeLabel}
                className="flex items-center justify-center w-11 h-11 text-slate-200 hover:text-white hover:bg-white/10 rounded-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Active Form Context Strip */}
            <div className="px-5 py-2.5 bg-surface border-b border-border-subtle text-xs text-ink-muted flex items-center gap-2 min-w-0">
              <span className="shrink-0 px-2 py-0.5 rounded-full bg-accent-soft text-accent-strong font-semibold">
                {copy.helperContext}
              </span>
              <span className="truncate">
                {analysis ? analysis.formTitle : copy.helperGeneralContext}
              </span>
            </div>

            {/* Conversation List */}
            <div
              className="flex-1 overflow-y-auto scrollbar-thin p-5 space-y-5"
              aria-live="polite"
            >
              {messages.length === 0 ? (
                <div className="space-y-5 py-2">
                  <p className="text-sm text-ink-muted leading-relaxed">
                    {copy.helperIntro}
                  </p>
                  <div className="space-y-2.5">
                    <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink-subtle">
                      <Sparkles className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                      {activePreset ? fmt(copy.helperSuggestedFor, { code: activePreset.code }) : copy.helperQuickTitle}
                    </p>
                    <div className="flex flex-col gap-2">
                      {suggestions.map((q, i) => (
                        <motion.button
                          key={q}
                          type="button"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: 0.08 * i }}
                          onClick={() => void handleSubmit(q)}
                          className="text-left text-[13px] px-4 py-3 rounded-2xl border border-border-subtle bg-surface shadow-card hover:border-accent hover:shadow-elevated text-brand transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                        >
                          {q}
                        </motion.button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  {messages.map((msg) => {
                    const isUser = msg.role === 'user';
                    return (
                      <motion.div
                        key={msg.id}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.18 }}
                        className={`flex gap-2.5 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}
                      >
                        <span
                          className={`mt-5 flex items-center justify-center w-7 h-7 rounded-full shrink-0 ${
                            isUser ? 'bg-accent text-white' : 'bg-brand text-amber-300'
                          }`}
                          aria-hidden="true"
                        >
                          {isUser ? (
                            <User className="w-3.5 h-3.5" />
                          ) : (
                            <Landmark className="w-3.5 h-3.5" />
                          )}
                        </span>

                        <div
                          className={`flex flex-col gap-1 max-w-[84%] ${
                            isUser ? 'items-end' : 'items-start'
                          }`}
                        >
                          <span className="px-1 text-[11px] font-semibold text-ink-subtle">
                            {isUser ? copy.you : 'Gov-Copilot'}
                          </span>
                          <div
                            className={`px-4 py-3 text-sm leading-relaxed shadow-card ${
                              isUser
                                ? 'bg-brand text-white rounded-2xl rounded-tr-md'
                                : 'bg-surface text-ink border border-border-subtle rounded-2xl rounded-tl-md'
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

                          <div className="flex items-center gap-2 px-1 text-[11px] text-ink-subtle font-mono tabular-nums">
                            <span>{msg.timestamp}</span>
                            {!isUser && (
                              <button
                                type="button"
                                onClick={() => handleSpeakMessage(msg)}
                                aria-label={copy.listenBtn}
                                className="inline-flex items-center gap-1 min-h-11 px-2.5 rounded-full text-ink-muted hover:text-brand hover:bg-surface-sunken cursor-pointer"
                              >
                                {speakingMessageId === msg.id ? (
                                  <>
                                    <VolumeX className="w-3.5 h-3.5 text-accent" />
                                    <span>{copy.stopBtn}</span>
                                  </>
                                ) : (
                                  <>
                                    <Volume2 className="w-3.5 h-3.5" />
                                    <span>{copy.listenBtn}</span>
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}

                  {isSending && (
                    <div className="flex items-center gap-2.5 pl-1" role="status">
                      <span className="flex items-center justify-center w-7 h-7 rounded-full bg-brand text-amber-300">
                        <Landmark className="w-3.5 h-3.5" aria-hidden="true" />
                      </span>
                      <span className="flex items-center gap-1 px-3.5 py-3 rounded-2xl rounded-tl-md bg-surface border border-border-subtle shadow-card">
                        {[0, 1, 2].map((d) => (
                          <motion.span
                            key={d}
                            className="w-1.5 h-1.5 rounded-full bg-accent"
                            animate={{ opacity: [0.3, 1, 0.3], y: [0, -2, 0] }}
                            transition={{ duration: 0.9, repeat: Infinity, delay: d * 0.15 }}
                          />
                        ))}
                      </span>
                      <span className="text-xs text-ink-subtle">Checking form rules…</span>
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
              className="p-4 border-t border-border-subtle bg-surface space-y-2.5"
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
                <div className="flex items-center gap-2.5 rounded-xl border border-border-subtle bg-surface-sunken px-3 py-2">
                  <FileText
                    className="h-4 w-4 shrink-0 text-brand"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium text-ink">
                      {completedForm.fileName}
                    </p>
                    <p className="text-[11px] text-ink-subtle">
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
                    className="flex items-center justify-center w-8 h-8 rounded-full text-ink-subtle hover:bg-slate-200/70 hover:text-ink disabled:opacity-50 cursor-pointer"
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
                  className="flex items-center justify-center w-11 h-11 rounded-full bg-surface-sunken text-brand ring-1 ring-border-strong hover:bg-slate-200/70 disabled:opacity-50 shrink-0 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <Paperclip className="h-4 w-4" aria-hidden="true" />
                </button>
                <div className="relative shrink-0">
                  {isListening && (
                    <>
                      <motion.span
                        aria-hidden="true"
                        className="absolute inset-0 rounded-full bg-status-wrong/40"
                        animate={{ scale: [1, 1.7], opacity: [0.6, 0] }}
                        transition={{ duration: 1.3, repeat: Infinity, ease: 'easeOut' }}
                      />
                      <motion.span
                        aria-hidden="true"
                        className="absolute inset-0 rounded-full bg-status-wrong/30"
                        animate={{ scale: [1, 2.1], opacity: [0.5, 0] }}
                        transition={{ duration: 1.3, repeat: Infinity, ease: 'easeOut', delay: 0.45 }}
                      />
                    </>
                  )}
                  <button
                    type="button"
                    onClick={handleToggleVoice}
                    aria-label={isListening ? copy.voiceStop : copy.voiceStart}
                    aria-pressed={isListening}
                    title={isListening ? copy.voiceStop : copy.voiceStart}
                    className={`relative flex items-center justify-center w-11 h-11 rounded-full transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                      isListening
                        ? 'bg-status-wrong text-white'
                        : 'bg-surface-sunken text-brand ring-1 ring-border-strong hover:bg-slate-200/70'
                    }`}
                  >
                    {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  </button>
                </div>

                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  aria-label={copy.helperPlaceholder}
                  placeholder={isListening ? 'Listening… speak now' : copy.helperPlaceholder}
                  className="flex-1 min-w-0 min-h-11 px-4 text-sm bg-surface-sunken border border-border-subtle rounded-full text-ink placeholder:text-slate-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-accent/40 focus:border-accent"
                />

                <button
                  type="submit"
                  disabled={
                    (!input.trim() &&
                      !(completedForm && !completedFormReview)) ||
                    isSending
                  }
                  aria-label={copy.sendLabel}
                  className="flex items-center justify-center w-11 h-11 rounded-full bg-accent hover:bg-accent-strong text-white disabled:opacity-40 disabled:cursor-not-allowed active:scale-95 transition shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                >
                  {isSending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                </button>
              </div>
              <p className="text-[11px] leading-relaxed text-ink-subtle">
                {copy.helperUploadDisclosure}
              </p>
              {isListening && (
                <p className="text-xs text-status-wrong font-medium pl-1">
                  {copy.helperMicActive}
                </p>
              )}
            </form>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}

