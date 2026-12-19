import { useCallback, useEffect, useRef, useState } from 'react';
import { useDrag } from '@use-gesture/react';
import { motion } from 'motion/react';
import { Check, SkipForward } from 'lucide-react';
import { cardGestureRef } from '@/three/stageSignals';
import type { Difficulty, GameMode, WordEntry } from '@/types/game';

export interface SwipeCardSurfaceProps {
  word: WordEntry | null;
  cardKey: string;
  mode: GameMode;
  activeLetter?: string;
  showVietnameseMeaning: boolean;
  passesRemaining: number | null;
  isLandscape?: boolean;
  isPaused?: boolean;
  reducedMotion?: boolean;
  onSwipeCorrect: () => void;
  onSwipePass: () => void;
  onPassBlocked: () => void;
}

const DIFFICULTY_STYLES: Record<Difficulty, { bg: string; fg: string; label: string }> = {
  EASY: {
    bg: 'var(--action-correct-tint)',
    fg: 'var(--action-correct-shadow)',
    label: 'EASY',
  },
  MEDIUM: {
    bg: 'var(--action-pass-tint)',
    fg: 'var(--action-pass-shadow)',
    label: 'MEDIUM',
  },
  HARD: {
    bg: 'var(--action-urgent-tint)',
    fg: 'var(--action-urgent-shadow)',
    label: 'HARD',
  },
};

function getWordFontSize(text: string): string {
  const len = text.length;
  if (len > 18) return 'var(--text-secret-word-long)';
  if (len >= 13) return 'var(--text-secret-word-medium)';
  return 'var(--text-secret-word)';
}

export function SwipeCardSurface({
  word,
  cardKey,
  mode,
  activeLetter,
  showVietnameseMeaning,
  passesRemaining,
  isLandscape = false,
  isPaused = false,
  reducedMotion = false,
  onSwipeCorrect,
  onSwipePass,
  onPassBlocked,
}: SwipeCardSurfaceProps) {
  const [dragVisual, setDragVisual] = useState({ x: 0, progress: 0, active: false });
  const dragResetTimerRef = useRef<number | null>(null);

  const resetGestureRef = useCallback(() => {
    cardGestureRef.dragX = 0;
    cardGestureRef.dragProgress = 0;
    setDragVisual({ x: 0, progress: 0, active: false });
  }, []);

  useEffect(() => {
    return () => {
      if (dragResetTimerRef.current !== null) {
        window.clearTimeout(dragResetTimerRef.current);
      }
      cardGestureRef.dragX = 0;
      cardGestureRef.dragProgress = 0;
    };
  }, []);

  const bind = useDrag(
    ({ active, movement: [mx], velocity: [vx], direction: [dx], tap, cancel }) => {
      if (tap) return;
      const vw = typeof window !== 'undefined' ? window.innerWidth : 400;
      const threshold = Math.max(96, vw * 0.3);
      const rawProgress = Math.max(-1, Math.min(1, mx / threshold));

      if (active) {
        cardGestureRef.dragX = mx;
        cardGestureRef.dragProgress = rawProgress;
        setDragVisual({ x: mx, progress: rawProgress, active: true });
        return;
      }

      const crossedDistance = Math.abs(mx) > threshold;
      const crossedVelocity = vx > 0.6 && Math.abs(mx) > 28;
      const dir = Math.abs(mx) > 10 ? Math.sign(mx) : Math.sign(dx);

      if ((crossedDistance || crossedVelocity) && dir > 0) {
        cancel();
        resetGestureRef();
        onSwipeCorrect();
        return;
      }

      if ((crossedDistance || crossedVelocity) && dir < 0) {
        cancel();
        resetGestureRef();
        if (passesRemaining === 0) {
          onPassBlocked();
        } else {
          onSwipePass();
        }
        return;
      }

      resetGestureRef();
    },
    {
      axis: 'x',
      filterTaps: true,
      pointer: { touch: true },
    }
  );

  const absProgress = Math.abs(dragVisual.progress);
  const isSwipingRight = dragVisual.progress > 0.08;
  const isSwipingLeft = dragVisual.progress < -0.08;
  const passBlockedSwipe = isSwipingLeft && passesRemaining === 0;

  const rotateDeg = reducedMotion ? 0 : dragVisual.x * 0.04;
  const cardBorderColor = isSwipingRight
    ? 'var(--action-correct)'
    : passBlockedSwipe
      ? 'var(--action-urgent)'
      : isSwipingLeft
        ? 'var(--action-pass)'
        : 'var(--ink-primary)';

  const difficultyMeta = word ? DIFFICULTY_STYLES[word.difficulty] : DIFFICULTY_STYLES.MEDIUM;
  const displayLetter = mode === 'ALPHA_CLUES' ? (word?.letter ?? activeLetter) : undefined;

  return (
    <div
      {...bind()}
      className="swipe-stage relative flex w-full max-w-3xl flex-1 items-center justify-center px-2"
      data-testid="swipe-card-stage"
    >
      {/* Edge feedback overlays scaling smoothly with drag distance */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-2 top-1/2 z-20 flex -translate-y-1/2 items-center gap-1.5 rounded-full border-[3px] border-[var(--ink-primary)] bg-[var(--action-correct)] px-4 py-2 text-sm font-extrabold text-white shadow-[0_4px_0_var(--action-correct-shadow)]"
        style={{
          opacity: isSwipingRight ? Math.min(1, absProgress * 1.4) : 0,
          transform: `translateY(-50%) scale(${0.8 + absProgress * 0.3})`,
        }}
      >
        <Check size={20} strokeWidth={3} />
        <span>GOT IT</span>
      </div>

      <div
        aria-hidden="true"
        className={`pointer-events-none absolute left-2 top-1/2 z-20 flex -translate-y-1/2 items-center gap-1.5 rounded-full border-[3px] border-[var(--ink-primary)] px-4 py-2 text-sm font-extrabold shadow-[0_4px_0_var(--ink-shadow)] ${
          passBlockedSwipe
            ? 'bg-[var(--action-urgent)] text-white'
            : 'bg-[var(--action-pass)] text-[var(--ink-primary)]'
        }`}
        style={{
          opacity: isSwipingLeft ? Math.min(1, absProgress * 1.4) : 0,
          transform: `translateY(-50%) scale(${0.8 + absProgress * 0.3})`,
        }}
      >
        <SkipForward size={20} strokeWidth={3} />
        <span>{passBlockedSwipe ? 'NO PASSES' : 'PASS'}</span>
      </div>

      {/* Physical tactile secret word card */}
      <motion.div
        key={cardKey}
        initial={reducedMotion ? false : { opacity: 0.4, scale: 0.93, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 420, damping: 28 }}
        className={`tactile-card relative flex w-full flex-col items-center justify-center overflow-hidden bg-[var(--surface-card)] text-center ${
          isLandscape
            ? 'min-h-[150px] max-h-[230px] max-w-xl px-5 py-4'
            : 'min-h-[260px] px-5 py-8 sm:min-h-[340px] sm:px-10 sm:py-12 lg:min-h-[390px]'
        }`}
        style={{
          borderColor: cardBorderColor,
          transform: dragVisual.active
            ? `translate3d(${dragVisual.x}px, 0, 0) rotate(${rotateDeg}deg)`
            : undefined,
          transition: dragVisual.active
            ? 'border-color 80ms ease'
            : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1), border-color 140ms ease',
          boxShadow: isSwipingRight
            ? '0 10px 0 var(--action-correct-shadow)'
            : passBlockedSwipe
              ? '0 10px 0 var(--action-urgent-shadow)'
              : isSwipingLeft
                ? '0 10px 0 var(--action-pass-shadow)'
                : '0 10px 0 var(--ink-shadow)',
        }}
        data-testid="secret-word-card"
      >
        {/* Subtle top rim tint matching swipe intent */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-2"
          style={{
            backgroundColor: isSwipingRight
              ? 'var(--action-correct)'
              : passBlockedSwipe
                ? 'var(--action-urgent)'
                : isSwipingLeft
                  ? 'var(--action-pass)'
                  : mode === 'ALPHA_CLUES'
                    ? 'var(--accent-alpha)'
                    : 'var(--accent-charades)',
          }}
        />

        {/* Top chips: optional Game 2 Letter Badge + Category & Difficulty */}
        <div className="mb-4 flex w-full flex-wrap items-center justify-between gap-2 sm:mb-6">
          <div className="flex items-center gap-2">
            {displayLetter && (
              <span
                className="font-display inline-flex h-10 w-10 items-center justify-center rounded-xl border-[2.5px] border-[var(--ink-primary)] bg-[var(--accent-gold)] text-2xl font-extrabold text-[var(--ink-primary)] shadow-[0_3px_0_var(--ink-shadow)] sm:h-12 sm:w-12 sm:text-3xl"
                aria-label={`Letter ${displayLetter}`}
              >
                {displayLetter}
              </span>
            )}
            {word?.category && (
              <span className="rounded-full border-[2px] border-[var(--ink-primary)]/20 bg-[var(--surface-muted)] px-3 py-1 text-xs font-extrabold uppercase tracking-wide text-[var(--ink-secondary)]">
                {word.category}
              </span>
            )}
          </div>

          <span
            className="rounded-full border-[2px] border-[var(--ink-primary)] px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider"
            style={{
              backgroundColor: difficultyMeta.bg,
              color: difficultyMeta.fg,
            }}
          >
            {difficultyMeta.label}
          </span>
        </div>

        {/* Fluid Living-Room Secret Word Typography (masked while paused) */}
        <div className="flex flex-1 flex-col items-center justify-center gap-2 sm:gap-3">
          {isPaused ? (
            <>
              <h2
                className="font-display max-w-full font-extrabold leading-tight tracking-tight text-[var(--ink-muted)]"
                style={{ fontSize: 'var(--text-secret-word-long)' }}
                data-testid="secret-word-text"
              >
                Paused — Word Hidden
              </h2>
              <p className="text-sm font-bold text-[var(--ink-muted)]">
                Resume when everyone is ready.
              </p>
            </>
          ) : (
            <>
              <h2
                className="font-display max-w-full break-words font-extrabold leading-[1.03] tracking-tight text-[var(--ink-primary)]"
                style={{
                  fontSize: word ? getWordFontSize(word.text) : 'var(--text-secret-word-medium)',
                }}
                data-testid="secret-word-text"
              >
                {word ? word.text : 'Deck Ready'}
              </h2>

              {showVietnameseMeaning && word?.meaningVi && (
                <p
                  lang="vi"
                  className="max-w-full font-semibold leading-snug text-[var(--ink-muted)]"
                  style={{ fontSize: 'var(--text-meaning-vi)' }}
                  data-testid="secret-word-vi"
                >
                  {word.meaningVi}
                </p>
              )}
            </>
          )}
        </div>
      </motion.div>
    </div>
  );
}
