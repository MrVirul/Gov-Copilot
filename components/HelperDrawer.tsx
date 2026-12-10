'use client';

import { useEffect, useRef, useState } from 'react';
import Markdown from 'react-markdown';
import {
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  FileText,
  Loader2,
  Mic,
  MicOff,
  Paperclip,
  Send,
  ShieldCheck,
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
  HelperSource,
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
  sessionSignal: AbortSignal;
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

const MARKDOWN_LINK_SPLIT = /(\[[^\]]+\]\([^)]+\))/g;
const AUTO_LINK_PATTERN =
  /(https?:\/\/[^\s<>()[\]*]+|\b(?:[a-z0-9-]+\.)*gov\.lk(?:\/[^\s<>()[\]*]*)?|\bwww\.[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:\/[^\s<>()[\]*]*)?)/gi;

function linkifyMarkdown(text: string): string {
  return text
    .split(MARKDOWN_LINK_SPLIT)
    .map((segment, idx) => {
      // Odd indices are already valid markdown links [label](url)
      if (idx % 2 === 1) return segment;
      return segment.replace(AUTO_LINK_PATTERN, (rawMatch) => {
        const match = rawMatch.replace(/[.,;:!?]+$/, '');
        const trailing = rawMatch.slice(match.length);
        const href = /^https?:\/\//i.test(match) ? match : `https://${match}`;
        return `[${match}](${href})${trailing}`;
      });
    })
    .join('');
}

function getSafeExternalHref(href: string | undefined): string | null {
  if (!href) return null;
  try {
    const parsed = new URL(href);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export default function HelperDrawer({
  isOpen,
  onClose,
  language,
  sessionSignal,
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
        signal: sessionSignal,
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
          history: messages.slice(-4).map((m) => ({
            id: m.id,
            role: m.role,
            text: m.text,
            timestamp: m.timestamp,
          })),
        }),
      });

      const data = (await res.json()) as {
        answer?: string;
        sources?: HelperSource[];
        searchSuggestionsHtml?: string | null;
        reviewSummary?: string;
        error?: string;
      };
      if (sessionSignal.aborted) return;
      if (!res.ok || !data.answer) {
        throw new Error(data.error || 'Could not get a response from Gov-Copilot.');
      }

      if (formToReview) {
        setCompletedFormReview(data.reviewSummary || data.answer);
      }

      const normalizedSources = Array.isArray(data.sources)
        ? data.sources.filter(
            (s): s is HelperSource =>
              Boolean(s && typeof s.url === 'string' && typeof s.title === 'string')
          )
        : [];

      idCounterRef.current += 1;
      onAddMessage({
        id: `assistant-${idCounterRef.current}`,
        role: 'assistant',
        text: data.answer,
        timestamp: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
        sources: normalizedSources,
        searchSuggestionsHtml:
          typeof data.searchSuggestionsHtml === 'string' &&
          data.searchSuggestionsHtml.trim()
            ? data.searchSuggestionsHtml
            : null,
      });
    } catch (err) {
      if (sessionSignal.aborted) return;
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
            <div className="px-5 py-4 bg-[#015989] text-white flex items-start justify-between gap-3 border-b border-[#033f61]">
              <div className="flex items-start gap-3 min-w-0">
                <span className="flex items-center justify-center w-10 h-10 rounded-[3px] bg-[#0178ba] border border-white/20 shrink-0">
                  <MessageSquareText className="w-5 h-5 text-white" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h2
                    id="helper-drawer-title"
                    className="text-base font-bold truncate font-display"
                  >
                    {copy.helperTitle}
                  </h2>
                  <p className="text-xs text-[#e9ecef] leading-snug">
                    {copy.helperSubtitle}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCloseDrawer}
                aria-label={copy.closeLabel}
                className="flex items-center justify-center w-10 h-10 text-white/90 hover:text-white hover:bg-[#005180] rounded-[3px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7accfc]"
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
                          className={`mt-5 flex items-center justify-center w-7 h-7 rounded-[3px] shrink-0 ${
                            isUser ? 'bg-[#464646] text-white' : 'bg-[#015989] text-[#7accfc]'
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
                                ? 'bg-[#015989] text-white rounded-[3px]'
                                : 'bg-white text-ink border border-[#dcdcdc] rounded-[3px]'
                            }`}
                          >
                            {isUser ? (
                              <p className="whitespace-pre-wrap leading-relaxed">{msg.text}</p>
                            ) : (
                              <div className="max-w-none text-sm leading-7 text-ink">
                                <Markdown
                                  components={{
                                    p: ({ children }) => (
                                      <p className="mb-3 last:mb-0 leading-7">
                                        {children}
                                      </p>
                                    ),
                                    ul: ({ children }) => (
                                      <ul className="my-3 list-disc pl-5 space-y-2 marker:text-[#0178ba]">
                                        {children}
                                      </ul>
                                    ),
                                    ol: ({ children }) => (
                                      <ol className="my-3 list-decimal pl-5 space-y-2 marker:text-[#0178ba]">
                                        {children}
                                      </ol>
                                    ),
                                    li: ({ children }) => (
                                      <li className="leading-7 pl-0.5">
                                        {children}
                                      </li>
                                    ),
                                    strong: ({ children }) => (
                                      <strong className="font-semibold text-ink">
                                        {children}
                                      </strong>
                                    ),
                                    a: ({ href, children }) => {
                                      const safeHref = getSafeExternalHref(href);
                                      if (!safeHref) {
                                        return <span>{children}</span>;
                                      }
                                      return (
                                        <a
                                          href={safeHref}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="inline-flex items-baseline gap-0.5 font-medium text-[#015989] underline decoration-[#0178ba]/60 underline-offset-2 hover:text-[#0178ba] break-words"
                                        >
                                          <span>{children}</span>
                                          <ExternalLink
                                            className="inline w-3 h-3 shrink-0 self-center opacity-75"
                                            aria-hidden="true"
                                          />
                                        </a>
                                      );
                                    },
                                  }}
                                >
                                  {linkifyMarkdown(msg.text)}
                                </Markdown>
                              </div>
                            )}
                          </div>

                          {!isUser &&
                            ((msg.sources && msg.sources.length > 0) ||
                              msg.searchSuggestionsHtml) && (
                              <div className="w-full mt-1 rounded-xl border border-border-subtle bg-surface/90 px-3 py-2.5 space-y-2 shadow-card">
                                {msg.sources && msg.sources.length > 0 && (
                                  <div className="space-y-1.5">
                                    <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
                                      <ShieldCheck
                                        className="w-3.5 h-3.5 text-status-verified shrink-0"
                                        aria-hidden="true"
                                      />
                                      <span>Verified Official Sources</span>
                                    </div>
                                    <div className="flex flex-wrap gap-1.5">
                                      {msg.sources.map((source) => (
                                        <a
                                          key={source.url}
                                          href={source.url}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          title={source.title}
                                          className={`inline-flex items-center gap-1.5 max-w-full px-2.5 py-1 rounded-full border text-[11px] font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                                            source.isOfficialGov
                                              ? 'bg-emerald-50/95 text-emerald-950 border-emerald-200 ring-1 ring-amber-300/60 hover:bg-emerald-100/80 hover:border-amber-400'
                                              : 'bg-surface-sunken/80 text-ink-muted border-border-subtle hover:border-border-strong hover:text-ink'
                                          }`}
                                        >
                                          {source.isOfficialGov ? (
                                            <ShieldCheck
                                              className="w-3 h-3 text-status-verified shrink-0"
                                              aria-hidden="true"
                                            />
                                          ) : (
                                            <CheckCircle2
                                              className="w-3 h-3 text-ink-subtle shrink-0"
                                              aria-hidden="true"
                                            />
                                          )}
                                          <span className="truncate max-w-[190px]">
                                            {source.title}
                                          </span>
                                          {source.isOfficialGov && (
                                            <span className="shrink-0 rounded bg-amber-100 px-1 py-0.2 text-[9px] font-bold uppercase tracking-wide text-amber-900">
                                              .gov.lk
                                            </span>
                                          )}
                                          <ExternalLink
                                            className="w-2.5 h-2.5 shrink-0 opacity-70"
                                            aria-hidden="true"
                                          />
                                        </a>
                                      ))}
                                    </div>
                                  </div>
                                )}

                                {msg.searchSuggestionsHtml && (
                                  <details
                                    className={`group ${
                                      msg.sources && msg.sources.length > 0
                                        ? 'border-t border-border-subtle/70 pt-1.5'
                                        : ''
                                    }`}
                                  >
                                    <summary className="flex items-center justify-between gap-2 text-[11px] font-medium text-ink-subtle hover:text-ink cursor-pointer list-none select-none [&::-webkit-details-marker]:hidden">
                                      <span>Google Search suggestions</span>
                                      <ChevronDown
                                        className="w-3.5 h-3.5 transition-transform duration-150 group-open:rotate-180"
                                        aria-hidden="true"
                                      />
                                    </summary>
                                    <div
                                      className="mt-2 overflow-x-auto max-w-full rounded-lg bg-canvas/70 p-1.5"
                                      dangerouslySetInnerHTML={{
                                        __html: msg.searchSuggestionsHtml,
                                      }}
                                    />
                                  </details>
                                )}
                              </div>
                            )}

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
                      <span className="flex items-center justify-center w-7 h-7 rounded-[3px] bg-[#015989] text-[#7accfc]">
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
                  className="flex-1 min-w-0 min-h-10 px-3.5 text-sm bg-white border border-[#cccccc] rounded-[3px] text-ink placeholder:text-[#68a3cf] placeholder:italic focus:outline-none focus:ring-2 focus:ring-[#0178ba]/40 focus:border-[#0178ba]"
                />

                <button
                  type="submit"
                  disabled={
                    (!input.trim() &&
                      !(completedForm && !completedFormReview)) ||
                    isSending
                  }
                  aria-label={copy.sendLabel}
                  className="flex items-center justify-center w-10 h-10 rounded-[3px] bg-[#FF6B35] hover:bg-[#e55824] text-white disabled:opacity-40 disabled:cursor-not-allowed transition shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0178ba]"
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

