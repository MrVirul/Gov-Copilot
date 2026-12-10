'use client';

import { MessageSquareText, Printer } from 'lucide-react';
import { UI_COPY } from '@/lib/presets';
import type { LanguageCode } from '@/lib/types';

interface MobileActionBarProps {
  language: LanguageCode;
  readinessScore: number;
  onOpenChecklist: () => void;
  onOpenHelper: () => void;
  onGoVerify: () => void;
}

export default function MobileActionBar({
  language,
  readinessScore,
  onOpenChecklist,
  onOpenHelper,
  onGoVerify,
}: MobileActionBarProps) {
  const copy = UI_COPY[language];
  const tone =
    readinessScore >= 85
      ? 'text-status-verified'
      : readinessScore >= 40
        ? 'text-status-attention'
        : 'text-ink-muted';

  return (
    <div
      className="no-print md:hidden fixed bottom-0 inset-x-0 z-30 glass border-t border-border-subtle shadow-elevated"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="flex items-stretch gap-2 px-3 py-2">
        <button
          type="button"
          onClick={onGoVerify}
          className="flex flex-col items-center justify-center min-w-16 min-h-12 px-2 rounded-[3px] bg-[#efefef] border border-[#dcdcdc] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0178ba]"
          aria-label={`Readiness ${readinessScore} percent`}
        >
          <span className={`text-base font-bold leading-none tabular-nums ${tone}`}>
            {readinessScore}%
          </span>
          <span className="text-[10px] text-ink-subtle mt-1">{copy.readyShort}</span>
        </button>

        <button
          type="button"
          onClick={onOpenChecklist}
          className="flex-1 inline-flex items-center justify-center gap-2 min-h-12 px-3 text-sm font-semibold text-white bg-[#015989] hover:bg-[#005180] rounded-[3px] transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0178ba]"
        >
          <Printer className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="truncate">{copy.printChecklistBtn}</span>
        </button>

        <button
          type="button"
          onClick={onOpenHelper}
          aria-label={copy.askHelper}
          className="inline-flex items-center justify-center min-w-12 min-h-12 text-white bg-[#0178ba] hover:bg-[#015989] rounded-[3px] transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#015989]"
        >
          <MessageSquareText className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
