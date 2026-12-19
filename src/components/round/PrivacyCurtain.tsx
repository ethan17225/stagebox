import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Eye, Home, Languages, Pause, Volume2, VolumeX } from 'lucide-react';
import { audioEngine } from '@/engine/audioEngine';
import { haptics } from '@/engine/haptics';
import { curtainHoldProgressRef } from '@/three/stageSignals';
import {
  MODE_META,
  TEAM_COLORS,
  TOTEM_META,
  type GameMode,
  type Team,
} from '@/types/game';

const HOLD_DURATION_MS = 400;
const TICK_INTERVAL_MS = 90;

export interface PrivacyCurtainProps {
  team: Team;
  mode: GameMode;
  roundNumber: number;
  totalRounds: number;
  isSuddenDeath: boolean;
  isAlphaRace: boolean;
  startingLetter?: string;
  alphaRangeStart?: string;
  alphaRangeEnd?: string;
  muted: boolean;
  showVietnameseMeaning: boolean;
  reducedMotion?: boolean;
  onReveal: () => void;
  onToggleMute: () => void;
  onToggleVi: () => void;
  onBackToHub: () => void;
  onPause?: () => void;
}

export function PrivacyCurtain({
  team,
  mode,
  roundNumber,
  totalRounds,
  isSuddenDeath,
  isAlphaRace,
  startingLetter,
  alphaRangeStart,
  alphaRangeEnd,
  muted,
  showVietnameseMeaning,
  reducedMotion = false,
  onReveal,
  onToggleMute,
  onToggleVi,
  onBackToHub,
  onPause,
}: PrivacyCurtainProps) {
  const [progress, setProgress] = useState(0);
  const [holding, setHolding] = useState(false);

  const progressRef = useRef(0);
  const holdingRef = useRef(false);
  const completedRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number | null>(null);
  const lastTickRef = useRef<number>(0);
  const onRevealRef = useRef(onReveal);
  const buttonRef = useRef<HTMLButtonElement>(null);

  onRevealRef.current = onReveal;

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    lastFrameRef.current = null;
  }, []);

  const stepHold = useCallback(
    (now: number) => {
      const prev = lastFrameRef.current ?? now;
      const dt = Math.min(80, Math.max(0, now - prev));
      lastFrameRef.current = now;

      if (holdingRef.current && !completedRef.current) {
        const next = Math.min(1, progressRef.current + dt / HOLD_DURATION_MS);
        progressRef.current = next;
        curtainHoldProgressRef.value = next;
        setProgress(next);

        if (now - lastTickRef.current >= TICK_INTERVAL_MS && next < 1) {
          lastTickRef.current = now;
          audioEngine.playHoldTick(next);
          haptics.tap();
        }

        if (next >= 1) {
          completedRef.current = true;
          holdingRef.current = false;
          setHolding(false);
          stopLoop();
          audioEngine.unlock();
          audioEngine.playCardReveal();
          haptics.correct();
          onRevealRef.current();
          return;
        }
        rafRef.current = requestAnimationFrame(stepHold);
      } else {
        // Decay smoothly back to 0 when released early
        const decayRate = reducedMotion ? 1 : dt / 180;
        const next = Math.max(0, progressRef.current - decayRate);
        progressRef.current = next;
        curtainHoldProgressRef.value = next;
        setProgress(next);

        if (next > 0.002) {
          rafRef.current = requestAnimationFrame(stepHold);
        } else {
          progressRef.current = 0;
          curtainHoldProgressRef.value = 0;
          setProgress(0);
          stopLoop();
        }
      }
    },
    [reducedMotion, stopLoop]
  );

  const startHold = useCallback(() => {
    if (completedRef.current) return;
    audioEngine.unlock();
    if (!holdingRef.current) {
      holdingRef.current = true;
      setHolding(true);
      lastTickRef.current = performance.now();
      audioEngine.playHoldTick(Math.max(0.08, progressRef.current));
      haptics.tap();
      lastFrameRef.current = null;
      if (rafRef.current === null) {
        rafRef.current = requestAnimationFrame(stepHold);
      }
    }
  }, [stepHold]);

  const cancelHold = useCallback(() => {
    if (completedRef.current) return;
    if (holdingRef.current) {
      holdingRef.current = false;
      setHolding(false);
      lastFrameRef.current = null;
      if (rafRef.current === null) {
        rafRef.current = requestAnimationFrame(stepHold);
      }
    }
  }, [stepHold]);

  // Reset signal on unmount
  useEffect(() => {
    return () => {
      stopLoop();
      curtainHoldProgressRef.value = 0;
    };
  }, [stopLoop]);

  // Hold Space/Enter anywhere (when not inside input/dialog)
  useEffect(() => {
    const isBlocked = (target: EventTarget | null) => {
      if (document.querySelector('dialog[open]') !== null) return true;
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
      if (target.isContentEditable) return true;
      // Don't hijack Space/Enter on other toolbar buttons (mute, hub, VI)
      if (tag === 'BUTTON' && target !== buttonRef.current) return true;
      return false;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (isBlocked(e.target)) return;
      if (e.code === 'Space' || e.key === 'Enter') {
        e.preventDefault();
        if (!e.repeat) {
          startHold();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.key === 'Enter') {
        cancelHold();
      }
    };

    const onBlur = () => cancelHold();

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [startHold, cancelHold]);

  const colorMeta = TEAM_COLORS[team.colorId] ?? TEAM_COLORS.vermilion;
  const totemMeta = TOTEM_META[team.totemId];
  const modeMeta = MODE_META[mode];

  const ringRadius = 21;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const strokeOffset = ringCircumference * (1 - progress);

  const roundLabel = isSuddenDeath
    ? 'Sudden-Death Tiebreaker'
    : isAlphaRace
      ? `Round ${roundNumber} • Race to ${alphaRangeEnd ?? 'Z'}`
      : `Round ${roundNumber} of ${totalRounds}`;

  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between px-safe pt-safe pb-safe"
      style={{
        background:
          'linear-gradient(180deg, rgba(24,25,36,0.90) 0%, rgba(24,25,36,0.80) 26%, rgba(24,25,36,0.18) 46%, rgba(24,25,36,0.18) 62%, rgba(24,25,36,0.86) 80%, rgba(24,25,36,0.95) 100%)',
      }}
      data-testid="privacy-curtain"
    >
      {/* Top Bar + Team Identity */}
      <div className="flex flex-col items-center gap-3">
        <div className="flex w-full max-w-4xl items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              audioEngine.playUiTap();
              onBackToHub();
            }}
            className="tactile-btn tactile-btn-sm !border-[var(--stage-cream)]/30 !bg-[var(--stage-theater-soft)]/90 !text-[var(--stage-cream)]"
            style={{
              ['--btn-bg' as string]: 'rgba(35,37,54,0.92)',
              ['--btn-fg' as string]: 'var(--stage-cream)',
              ['--btn-shadow' as string]: '#0B0C12',
            }}
            aria-label={onPause ? 'Pause and menu' : 'Back to Hub'}
          >
            {onPause ? (
              <Pause size={16} strokeWidth={2.75} aria-hidden="true" />
            ) : (
              <Home size={16} strokeWidth={2.75} aria-hidden="true" />
            )}
            <span className="hidden sm:inline">Hub</span>
          </button>

          <span className="tactile-pill border-[var(--accent-gold)]/70 bg-[var(--stage-theater-soft)]/92 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-[var(--accent-gold)] shadow-[0_3px_0_#0B0C12]">
            {roundLabel}
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                audioEngine.playUiTap();
                onToggleVi();
              }}
              aria-pressed={showVietnameseMeaning}
              aria-label={showVietnameseMeaning ? 'Hide Vietnamese meanings' : 'Show Vietnamese meanings'}
              className="tactile-btn tactile-btn-sm !px-2.5 !text-xs"
              style={{
                ['--btn-bg' as string]: showVietnameseMeaning
                  ? 'var(--accent-gold)'
                  : 'rgba(35,37,54,0.92)',
                ['--btn-fg' as string]: showVietnameseMeaning
                  ? 'var(--ink-primary)'
                  : 'var(--stage-cream)',
                ['--btn-shadow' as string]: '#0B0C12',
              }}
            >
              <Languages size={15} strokeWidth={2.5} aria-hidden="true" />
              <span>VI</span>
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              aria-pressed={muted}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="tactile-btn tactile-btn-sm !min-w-[40px] !px-2"
              style={{
                ['--btn-bg' as string]: 'rgba(35,37,54,0.92)',
                ['--btn-fg' as string]: 'var(--stage-cream)',
                ['--btn-shadow' as string]: '#0B0C12',
              }}
            >
              {muted ? (
                <VolumeX size={16} strokeWidth={2.5} aria-hidden="true" />
              ) : (
                <Volume2 size={16} strokeWidth={2.5} aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Team Turn Headline */}
        <motion.div
          initial={reducedMotion ? undefined : { opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col items-center gap-2 text-center"
        >
          <span
            className="tactile-pill px-4 py-1.5 text-sm font-extrabold shadow-[0_4px_0_#0B0C12]"
            style={{
              backgroundColor: colorMeta.hex,
              color: colorMeta.onColor,
              borderColor: '#1B1A24',
            }}
          >
            <span className="h-2.5 w-2.5 rounded-full border border-current bg-white/80" />
            {team.name} • {totemMeta.label}
          </span>

          <h1 className="font-display text-3xl font-extrabold leading-tight tracking-tight text-[var(--stage-cream)] drop-shadow-[0_3px_0_rgba(0,0,0,0.65)] sm:text-5xl">
            Hand device to {team.name}
          </h1>

          <div className="flex flex-wrap items-center justify-center gap-2">
            <p className="text-sm font-semibold text-[var(--stage-cream)]/85 sm:text-base">
              {modeMeta.reminder}
            </p>
            {mode === 'ALPHA_CLUES' && startingLetter && (
              <span className="inline-flex items-center gap-1 rounded-full border-[2px] border-[var(--ink-primary)] bg-[var(--accent-gold)] px-3 py-0.5 text-xs font-extrabold text-[var(--ink-primary)] shadow-[0_3px_0_#0B0C12]">
                Starting at Letter {startingLetter}
                {alphaRangeStart && alphaRangeEnd ? ` (${alphaRangeStart}→${alphaRangeEnd})` : ''}
              </span>
            )}
          </div>
        </motion.div>
      </div>

      {/* Transparent center spotlight window letting the 3D team totem shine clearly */}
      <div className="pointer-events-none flex-1" aria-hidden="true" />

      {/* Bottom Privacy Guard & Hold-to-Reveal Pill */}
      <div className="mx-auto flex w-full max-w-md flex-col items-center gap-3 pb-2 text-center">
        <p className="text-xs font-bold uppercase tracking-wider text-[var(--stage-cream)]/70">
          Guessers look away — secret word is hidden
        </p>

        <button
          ref={buttonRef}
          type="button"
          onPointerDown={(e) => {
            if (e.button !== 0 && e.pointerType === 'mouse') return;
            e.currentTarget.setPointerCapture?.(e.pointerId);
            startHold();
          }}
          onPointerUp={cancelHold}
          onPointerCancel={cancelHold}
          onPointerLeave={cancelHold}
          onContextMenu={(e) => e.preventDefault()}
          aria-label="Hold for 400 milliseconds to reveal secret word"
          data-testid="hold-to-reveal-btn"
          className="relative flex min-h-[72px] w-full select-none items-center justify-center gap-3.5 overflow-hidden rounded-full border-[3px] border-[var(--ink-primary)] bg-[var(--stage-cream)] px-6 py-3 font-display text-xl font-extrabold text-[var(--ink-primary)] shadow-[0_7px_0_#0B0C12] transition-transform duration-100 active:translate-y-1 active:shadow-[0_3px_0_#0B0C12]"
          style={{
            touchAction: 'none',
            WebkitUserSelect: 'none',
            WebkitTouchCallout: 'none',
            transform: holding && !reducedMotion ? 'translateY(3px) scale(0.985)' : undefined,
          }}
        >
          {/* Rising fill wash inside pill */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 bg-[var(--accent-gold)] transition-none"
            style={{
              width: `${Math.round(progress * 100)}%`,
              opacity: 0.92,
            }}
          />

          {/* Chunky radial progress ring */}
          <span className="relative z-10 flex h-12 w-12 shrink-0 items-center justify-center">
            <svg
              width="50"
              height="50"
              viewBox="0 0 50 50"
              className="-rotate-90"
              aria-hidden="true"
            >
              <circle
                cx="25"
                cy="25"
                r={ringRadius}
                fill="none"
                stroke="rgba(27,26,36,0.16)"
                strokeWidth="5"
              />
              <circle
                cx="25"
                cy="25"
                r={ringRadius}
                fill="none"
                stroke="var(--ink-primary)"
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={strokeOffset}
              />
            </svg>
            <Eye
              size={20}
              strokeWidth={2.75}
              className="absolute text-[var(--ink-primary)]"
              aria-hidden="true"
            />
          </span>

          <span className="relative z-10 tracking-tight">
            {holding ? 'Keep holding…' : 'Hold to Reveal'}
          </span>
        </button>

        <p className="hidden text-xs font-semibold text-[var(--stage-cream)]/60 sm:block">
          Hold <kbd className="rounded border border-white/30 bg-white/10 px-1.5 py-0.5 font-mono text-[11px]">Space</kbd> or{' '}
          <kbd className="rounded border border-white/30 bg-white/10 px-1.5 py-0.5 font-mono text-[11px]">Enter</kbd> to start
        </p>
      </div>
    </div>
  );
}
