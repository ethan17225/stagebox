import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Undo2 } from 'lucide-react';
import type { RoundEvent } from '@/types/game';

export interface UndoToastProps {
  lastEvent: RoundEvent | null;
  onUndo: () => void;
  durationMs?: number;
}

export function UndoToast({ lastEvent, onUndo, durationMs = 4000 }: UndoToastProps) {
  const [visibleId, setVisibleId] = useState<string | null>(null);

  useEffect(() => {
    if (!lastEvent) {
      setVisibleId(null);
      return;
    }

    setVisibleId(lastEvent.id);
    const timer = window.setTimeout(() => {
      setVisibleId((cur) => (cur === lastEvent.id ? null : cur));
    }, durationMs);

    return () => window.clearTimeout(timer);
  }, [lastEvent?.id, durationMs]);

  const show = lastEvent !== null && visibleId === lastEvent.id;

  return (
    <div className="pointer-events-none flex min-h-[38px] items-center justify-center">
      <AnimatePresence mode="wait">
        {show && lastEvent && (
          <motion.button
            key={lastEvent.id}
            type="button"
            initial={{ opacity: 0, y: 12, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.94 }}
            transition={{ type: 'spring', stiffness: 480, damping: 30 }}
            onClick={() => {
              setVisibleId(null);
              onUndo();
            }}
            className="tactile-btn tactile-btn-sm pointer-events-auto !rounded-full !bg-[var(--ink-primary)] !px-3.5 !py-1.5 !text-xs !font-extrabold !text-[var(--stage-cream)]"
            style={{
              ['--btn-bg' as string]: 'var(--ink-primary)',
              ['--btn-fg' as string]: 'var(--stage-cream)',
              ['--btn-shadow' as string]: '#09090D',
            }}
            aria-label={`Undo ${lastEvent.outcome.toLowerCase()} on ${lastEvent.wordText}`}
          >
            <Undo2 size={14} strokeWidth={2.75} aria-hidden="true" />
            <span>
              Undo{' '}
              <span
                className={
                  lastEvent.outcome === 'CORRECT'
                    ? 'text-[#6CE9A6]'
                    : 'text-[#FEC84B]'
                }
              >
                {lastEvent.outcome === 'CORRECT' ? 'Correct' : 'Pass'}
              </span>
              : {lastEvent.wordText.length > 18 ? `${lastEvent.wordText.slice(0, 16)}…` : lastEvent.wordText}
            </span>
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
