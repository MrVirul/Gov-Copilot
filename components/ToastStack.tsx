'use client';

import { useEffect } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { ToastItem } from '@/lib/types';

interface ToastStackProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
  dismissLabel?: string;
}

const TOAST_DURATION_MS = 5500;

const TONES = {
  error: {
    icon: AlertCircle,
    iconColor: 'text-status-wrong',
    iconBg: 'bg-rose-50',
    border: 'border-rose-200',
    bar: 'bg-status-wrong',
  },
  success: {
    icon: CheckCircle2,
    iconColor: 'text-status-verified',
    iconBg: 'bg-emerald-50',
    border: 'border-emerald-200',
    bar: 'bg-status-verified',
  },
  info: {
    icon: Info,
    iconColor: 'text-brand',
    iconBg: 'bg-slate-100',
    border: 'border-border-strong',
    bar: 'bg-brand',
  },
} as const;

export default function ToastStack({
  toasts,
  onDismiss,
  dismissLabel = 'Dismiss notification',
}: ToastStackProps) {
  // Allow Escape to dismiss the newest toast
  useEffect(() => {
    if (toasts.length === 0) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onDismiss(toasts[toasts.length - 1].id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toasts, onDismiss]);

  return (
    <div
      aria-live="polite"
      className="no-print fixed bottom-24 md:bottom-4 right-4 z-[60] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
    >
      <AnimatePresence initial={false}>
        {toasts.map((toast) => {
          const tone = TONES[toast.type];
          const Icon = tone.icon;

          return (
            <motion.div
              key={toast.id}
              layout
              initial={{ opacity: 0, y: 24, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 40, scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              role={toast.type === 'error' ? 'alert' : 'status'}
              className={`pointer-events-auto relative overflow-hidden flex items-start gap-3 p-4 rounded-[3px] border bg-white shadow-elevated ${tone.border}`}
            >
              <span
                className={`flex items-center justify-center w-8 h-8 rounded-[3px] shrink-0 ${tone.iconBg}`}
              >
                <Icon className={`w-4.5 h-4.5 ${tone.iconColor}`} aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-ink">{toast.title}</p>
                <p className="text-xs text-ink-muted mt-0.5 leading-relaxed">
                  {toast.message}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onDismiss(toast.id)}
                aria-label={dismissLabel}
                className="flex items-center justify-center w-11 h-11 -mr-2 -mt-2 text-ink-subtle hover:text-ink hover:bg-surface-sunken rounded-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <X className="w-4 h-4" />
              </button>

              {/* Auto-dismiss progress */}
              <motion.span
                aria-hidden="true"
                className={`absolute left-0 bottom-0 h-0.5 w-full origin-left ${tone.bar} opacity-70`}
                initial={{ scaleX: 1 }}
                animate={{ scaleX: 0 }}
                transition={{ duration: TOAST_DURATION_MS / 1000, ease: 'linear' }}
              />
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
