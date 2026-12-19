import { useCallback, useEffect, useRef, useState } from 'react';
import { useDrag } from '@use-gesture/react';
import { motion } from 'motion/react';
import { Check, SkipForward } from 'lucide-react';
import { cardGestureRef } from '@/engine/fxSignals';
import type { Difficulty, GameMode, WordEntry } from '@/types/game';
import { FireStreakBadge } from './FireStreakBadge';
import { getFireStreakSpec } from './fireStreakConfig';

export interface SwipeCardSurfaceProps {
  word: WordEntry | null;
  cardKey: string;
  mode: GameMode;
  activeLetter?: string;
  streak?: number;
  showVietnameseMeaning: boolean;
  passesRemaining: number | null;
  isLandscape?: boolean;
  isPaused?: boolean;
  reducedMotion?: boolean;
  onSwipeCorrect: () => void;
  onSwipePass: () => void;
  onPassBlocked: () => void;
}

const EMBER_SEEDS = Array.from({ length: 20 }, (_, i) => ({
  leftPct: 6 + ((i * 37) % 88),
  bottomPx: 4 + ((i * 19) % 28),
  sizePx: 4 + (i % 4) * 2,
  dxPx: (((i * 29) % 44) - 22),
  risePx: -(68 + ((i * 23) % 72)),
  durSec: (0.95 + (i % 5) * 0.22).toFixed(2),
  delaySec: (-((i * 17) % 100) / 70).toFixed(2),
}));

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
  streak = 0,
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
  const [flingGhost, setFlingGhost] = useState<{
    dir: 'CORRECT' | 'PASS';
    seq: number;
  } | null>(null);
  const dragResetTimerRef = useRef<number | null>(null);
  const lastDecisionSeqRef = useRef(cardGestureRef.decisionSeq);

  useEffect(() => {
    let rafId = 0;
    let clearTimer: number | null = null;
    const pollDecision = () => {
      if (cardGestureRef.decisionSeq !== lastDecisionSeqRef.current) {
        lastDecisionSeqRef.current = cardGestureRef.decisionSeq;
        if (
          !reducedMotion &&
          (cardGestureRef.decision === 'CORRECT' || cardGestureRef.decision === 'PASS')
        ) {
          const seq = cardGestureRef.decisionSeq;
          setFlingGhost({ dir: cardGestureRef.decision, seq });
          if (clearTimer !== null) window.clearTimeout(clearTimer);
          clearTimer = window.setTimeout(() => {
            setFlingGhost((prev) => (prev?.seq === seq ? null : prev));
          }, 280);
        }
      }
      rafId = window.requestAnimationFrame(pollDecision);
    };
    rafId = window.requestAnimationFrame(pollDecision);
    return () => {
      window.cancelAnimationFrame(rafId);
      if (clearTimer !== null) window.clearTimeout(clearTimer);
    };
  }, [reducedMotion]);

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
  const fireSpec = getFireStreakSpec(streak);
  const hasFire = fireSpec.active && !isPaused;

  const rotateDeg = reducedMotion ? 0 : dragVisual.x * 0.04;
  const cardBorderColor = isSwipingRight
    ? 'var(--action-correct)'
    : passBlockedSwipe
      ? 'var(--action-urgent)'
      : isSwipingLeft
        ? 'var(--action-pass)'
        : hasFire && fireSpec.tier >= 2
          ? fireSpec.palette.border
          : 'var(--ink-primary)';

  const baseShadow = isSwipingRight
    ? '0 10px 0 var(--action-correct-shadow)'
    : passBlockedSwipe
      ? '0 10px 0 var(--action-urgent-shadow)'
      : isSwipingLeft
        ? '0 10px 0 var(--action-pass-shadow)'
        : hasFire && fireSpec.tier >= 2
          ? `0 10px 0 ${fireSpec.palette.shadow}`
          : '0 10px 0 var(--ink-shadow)';

  const cardBoxShadow =
    hasFire && !isSwipingRight && !isSwipingLeft
      ? `${baseShadow}, 0 0 ${fireSpec.glowPx}px ${fireSpec.palette.glow}, 0 0 ${Math.round(fireSpec.glowPx * 1.7)}px ${fireSpec.palette.glowOuter}`
      : baseShadow;

  const difficultyMeta = word ? DIFFICULTY_STYLES[word.difficulty] : DIFFICULTY_STYLES.MEDIUM;
  const displayLetter = mode === 'ALPHA_CLUES' ? (word?.letter ?? activeLetter) : undefined;

  return (
    <div
      {...bind()}
      className="swipe-stage relative flex w-full max-w-3xl flex-1 items-center justify-center px-2"
      data-testid="swipe-card-stage"
    >
      {/* Edge rubber-stamp feedback overlays scaling smoothly with drag distance */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-2 top-1/2 z-20 flex items-center gap-1.5 rounded-2xl border-[3px] border-[var(--ink-primary)] bg-[var(--action-correct)] px-4 py-2 font-display text-base font-extrabold tracking-wide text-white uppercase shadow-[0_4px_0_var(--action-correct-shadow)]"
        style={{
          opacity: isSwipingRight ? Math.min(1, absProgress * 1.45) : 0,
          transform: `translateY(-50%) rotate(8deg) scale(${0.86 + absProgress * 0.24})`,
        }}
      >
        <Check size={20} strokeWidth={3.5} />
        <span>GOT IT!</span>
      </div>

      <div
        aria-hidden="true"
        className={`pointer-events-none absolute left-2 top-1/2 z-20 flex items-center gap-1.5 rounded-2xl border-[3px] border-[var(--ink-primary)] px-4 py-2 font-display text-base font-extrabold tracking-wide uppercase shadow-[0_4px_0_var(--ink-shadow)] ${
          passBlockedSwipe
            ? 'bg-[var(--action-urgent)] text-white'
            : 'bg-[var(--action-pass)] text-[var(--ink-primary)]'
        }`}
        style={{
          opacity: isSwipingLeft ? Math.min(1, absProgress * 1.45) : 0,
          transform: `translateY(-50%) rotate(-8deg) scale(${0.86 + absProgress * 0.24})`,
        }}
      >
        <SkipForward size={20} strokeWidth={3} />
        <span>{passBlockedSwipe ? 'NO PASSES' : 'PASS'}</span>
      </div>

      {/* Non-clipping frame for FireStreakBadge & rising ember sparks */}
      <div
        className={`relative flex w-full justify-center ${
          isLandscape ? 'max-w-xl' : ''
        }`}
      >
        {hasFire && (
          <FireStreakBadge
            streak={streak}
            isLandscape={isLandscape}
            reducedMotion={reducedMotion}
          />
        )}

        {hasFire && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-20 overflow-visible"
          >
            {EMBER_SEEDS.slice(0, fireSpec.emberCount).map((ember, idx) => (
              <span
                key={`ember-${idx}`}
                className="fire-ember-particle"
                style={{
                  left: `${ember.leftPct}%`,
                  bottom: `${ember.bottomPx}px`,
                  width: `${ember.sizePx}px`,
                  height: `${ember.sizePx}px`,
                  background:
                    idx % 3 === 0
                      ? fireSpec.palette.core
                      : idx % 2 === 0
                        ? fireSpec.palette.mid
                        : fireSpec.palette.outer,
                  boxShadow: `0 0 ${ember.sizePx * 2}px ${fireSpec.palette.glow}`,
                  opacity: reducedMotion ? 0.55 : undefined,
                  ['--ember-dx' as string]: `${ember.dxPx}px`,
                  ['--ember-rise' as string]: `${isLandscape ? Math.round(ember.risePx * 0.65) : ember.risePx}px`,
                  ['--ember-dur' as string]: `${ember.durSec}s`,
                  ['--ember-delay' as string]: `${ember.delaySec}s`,
                }}
              />
            ))}
          </div>
        )}

        {/* Layered 2D physical card-deck stack peeking behind the active card */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[var(--radius-card)] border-[2.5px] border-[var(--ink-primary)] bg-[var(--stage-cream-warm)] opacity-90"
          style={{
            transform: 'translate3d(-7px, 12px, 0) rotate(-2.4deg)',
            boxShadow: '0 6px 0 rgba(27, 26, 36, 0.22)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[var(--radius-card)] border-[2.5px] border-[var(--ink-primary)] bg-[#FFFFFF]/92"
          style={{
            transform: 'translate3d(6px, 7px, 0) rotate(1.7deg)',
            boxShadow: '0 5px 0 rgba(27, 26, 36, 0.24)',
          }}
        />

        {/* Decorative directional fling ghost (no test IDs to avoid strict-mode duplicates) */}
        {flingGhost && (
          <div
            key={`fling-${flingGhost.seq}`}
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 z-30 flex items-center justify-center rounded-[var(--radius-card)] border-[3px] border-[var(--ink-primary)] bg-[var(--surface-card)] shadow-[0_8px_0_var(--ink-shadow)] ${
              flingGhost.dir === 'CORRECT'
                ? 'stagebox-card-fling-right'
                : 'stagebox-card-fling-left'
            }`}
          >
            <span
              className={`font-display inline-flex items-center gap-2 rounded-full border-[3px] border-[var(--ink-primary)] px-6 py-2 text-2xl font-extrabold uppercase tracking-wider shadow-[0_4px_0_var(--ink-shadow)] ${
                flingGhost.dir === 'CORRECT'
                  ? 'bg-[var(--action-correct)] text-white'
                  : 'bg-[var(--action-pass)] text-[var(--ink-primary)]'
              }`}
            >
              {flingGhost.dir === 'CORRECT' ? (
                <>
                  <Check size={28} strokeWidth={3.5} />
                  GOT IT!
                </>
              ) : (
                <>
                  <SkipForward size={26} strokeWidth={3} />
                  PASS
                </>
              )}
            </span>
          </div>
        )}

        {/* Physical tactile secret word card */}
        <motion.div
          key={cardKey}
          initial={reducedMotion ? false : { opacity: 0.4, scale: 0.94, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 420, damping: 28 }}
          className={`tactile-card relative flex w-full flex-col items-center justify-center overflow-hidden bg-[var(--surface-card)] text-center ${
            isLandscape
              ? 'min-h-[136px] max-h-[198px] max-w-xl px-5 py-3'
              : 'min-h-[260px] px-5 py-8 sm:min-h-[340px] sm:px-10 sm:py-12 lg:min-h-[390px]'
          }`}
          style={{
            borderColor: cardBorderColor,
            transform: dragVisual.active
              ? `translate3d(${dragVisual.x}px, 0, 0) rotate(${rotateDeg}deg)`
              : undefined,
            transition: dragVisual.active
              ? 'border-color 80ms ease'
              : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1), border-color 140ms ease, box-shadow 220ms ease',
            boxShadow: cardBoxShadow,
          }}
          data-testid="secret-word-card"
        >
          {/* Subtle top rim tint matching swipe intent or escalating fire gradient */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-x-0 top-0 ${
              hasFire && fireSpec.tier >= 3 && !isSwipingRight && !isSwipingLeft
                ? 'fire-rim-animated h-3'
                : hasFire && !isSwipingRight && !isSwipingLeft
                  ? 'h-2.5'
                  : 'h-2'
            }`}
            style={{
              background: isSwipingRight
                ? 'var(--action-correct)'
                : passBlockedSwipe
                  ? 'var(--action-urgent)'
                  : isSwipingLeft
                    ? 'var(--action-pass)'
                    : hasFire
                      ? fireSpec.palette.rimGradient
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
    </div>
  );
}
