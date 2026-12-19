import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Home, Languages, Pause, Play, Volume2, VolumeX, X } from 'lucide-react';
import { audioEngine } from '@/engine/audioEngine';
import { haptics } from '@/engine/haptics';
import { curtainHoldProgressRef } from '@/stage/stageSignals';
import {
  MODE_META,
  TEAM_COLORS,
  TOTEM_META,
  type GameMode,
  type Team,
} from '@/types/game';

const COUNTDOWN_STEP_MS = 750;

type CountdownValue = 3 | 2 | 1;

const COUNTDOWN_META: Record<
  CountdownValue,
  { bg: string; fg: string; shadow: string; caption: string; curtainOpen: number }
> = {
  3: {
    bg: '#FFB800',
    fg: '#1B1A24',
    shadow: '#78350F',
    caption: 'Get ready…',
    curtainOpen: 0.28,
  },
  2: {
    bg: '#FF7A00',
    fg: '#1B1A24',
    shadow: '#7C2D12',
    caption: 'Almost time…',
    curtainOpen: 0.58,
  },
  1: {
    bg: '#12B76A',
    fg: '#FFFFFF',
    shadow: '#065F46',
    caption: 'Go!',
    curtainOpen: 0.88,
  },
};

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
  const [countdown, setCountdown] = useState<CountdownValue | null>(null);

  const startedRef = useRef(false);
  const completedRef = useRef(false);
  const timersRef = useRef<number[]>([]);
  const onRevealRef = useRef(onReveal);
  const buttonRef = useRef<HTMLButtonElement>(null);

  onRevealRef.current = onReveal;

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  const cancelCountdown = useCallback(() => {
    if (completedRef.current) return;
    clearTimers();
    startedRef.current = false;
    curtainHoldProgressRef.value = 0;
    setCountdown(null);
  }, [clearTimers]);

  const startCountdown = useCallback(() => {
    if (completedRef.current || startedRef.current) return;
    startedRef.current = true;
    clearTimers();

    audioEngine.unlock();
    setCountdown(3);
    curtainHoldProgressRef.value = COUNTDOWN_META[3].curtainOpen;
    audioEngine.playCountdownTick(3);
    haptics.countdownTick();

    const t2 = window.setTimeout(() => {
      if (completedRef.current || !startedRef.current) return;
      setCountdown(2);
      curtainHoldProgressRef.value = COUNTDOWN_META[2].curtainOpen;
      audioEngine.playCountdownTick(2);
      haptics.countdownTick();
    }, COUNTDOWN_STEP_MS);

    const t1 = window.setTimeout(() => {
      if (completedRef.current || !startedRef.current) return;
      setCountdown(1);
      curtainHoldProgressRef.value = COUNTDOWN_META[1].curtainOpen;
      audioEngine.playCountdownTick(1);
      haptics.countdownTick();
    }, COUNTDOWN_STEP_MS * 2);

    const tGo = window.setTimeout(() => {
      if (completedRef.current || !startedRef.current) return;
      completedRef.current = true;
      startedRef.current = false;
      clearTimers();
      curtainHoldProgressRef.value = 1;
      audioEngine.playCountdownGo();
      haptics.countdownGo();
      onRevealRef.current();
    }, COUNTDOWN_STEP_MS * 3);

    timersRef.current = [t2, t1, tGo];
  }, [clearTimers]);

  // Clean up timers & reset 2D curtain signal on unmount
  useEffect(() => {
    return () => {
      clearTimers();
      startedRef.current = false;
      curtainHoldProgressRef.value = 0;
    };
  }, [clearTimers]);

  // Space/Enter triggers the 3-2-1 countdown; Escape cancels it
  useEffect(() => {
    const isBlocked = (target: EventTarget | null) => {
      if (document.querySelector('dialog[open]') !== null) return true;
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
      if (target.isContentEditable) return true;
      if (tag === 'BUTTON' && target !== buttonRef.current) return true;
      return false;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      if (e.key === 'Escape' && startedRef.current) {
        e.preventDefault();
        cancelCountdown();
        return;
      }
      if (isBlocked(e.target)) return;
      if (e.code === 'Space' || e.key === 'Enter') {
        e.preventDefault();
        startCountdown();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [startCountdown, cancelCountdown]);

  const colorMeta = TEAM_COLORS[team.colorId] ?? TEAM_COLORS.vermilion;
  const totemMeta = TOTEM_META[team.totemId];
  const modeMeta = MODE_META[mode];
  const activeStep = countdown !== null ? COUNTDOWN_META[countdown] : null;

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
              cancelCountdown();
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
          className="flex flex-col items-center gap-1.5 text-center [@media(min-height:520px)]:gap-2"
        >
          <span
            className="tactile-pill px-3.5 py-1 text-xs font-extrabold shadow-[0_4px_0_#0B0C12] [@media(min-height:520px)]:px-4 [@media(min-height:520px)]:py-1.5 [@media(min-height:520px)]:text-sm"
            style={{
              backgroundColor: colorMeta.hex,
              color: colorMeta.onColor,
              borderColor: '#1B1A24',
            }}
          >
            <span className="h-2.5 w-2.5 rounded-full border border-current bg-white/80" />
            {team.name} • {totemMeta.label}
          </span>

          <h1 className="font-display text-2xl font-extrabold leading-tight tracking-tight text-[var(--stage-cream)] drop-shadow-[0_3px_0_rgba(0,0,0,0.65)] [@media(min-height:520px)]:text-3xl [@media(min-height:520px)]:sm:text-5xl">
            Hand device to {team.name}
          </h1>

          <div className="flex flex-wrap items-center justify-center gap-2">
            <p className="text-xs font-semibold text-[var(--stage-cream)]/85 [@media(min-height:520px)]:text-sm [@media(min-height:520px)]:sm:text-base">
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

      {/* Center Stage Spotlight Window (displays 3-2-1 Countdown Medallion when active) */}
      <div className="flex min-h-0 flex-1 items-center justify-center py-1">
        {countdown !== null && activeStep && (
          <div
            data-testid="start-countdown"
            role="status"
            aria-live="assertive"
            aria-atomic="true"
            className="flex flex-col items-center gap-1.5 [@media(min-height:520px)]:gap-3"
          >
            <div className="relative flex h-24 w-24 items-center justify-center [@media(min-height:520px)]:h-32 [@media(min-height:520px)]:w-32 [@media(min-height:520px)]:sm:h-40 [@media(min-height:520px)]:sm:w-40">
              {/* Expanding radial ripple ring per beat */}
              {!reducedMotion && (
                <span
                  key={`ripple-${countdown}`}
                  aria-hidden="true"
                  className="countdown-ripple"
                  style={{ color: activeStep.bg }}
                />
              )}

              <motion.span
                key={`count-${countdown}`}
                initial={reducedMotion ? false : { scale: 0.45, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 460, damping: 20 }}
                className="font-display relative flex h-full w-full items-center justify-center rounded-full border-[4px] border-[var(--ink-primary)] text-5xl font-extrabold leading-none [@media(min-height:520px)]:text-6xl [@media(min-height:520px)]:sm:text-7xl"
                style={{
                  backgroundColor: activeStep.bg,
                  color: activeStep.fg,
                  boxShadow: `0 8px 0 ${activeStep.shadow}, 0 0 42px ${activeStep.bg}88`,
                }}
              >
                {countdown}
              </motion.span>
            </div>

            <span className="font-display rounded-full border-[2px] border-[var(--stage-cream)]/30 bg-[var(--stage-theater-soft)]/92 px-3.5 py-0.5 text-xs font-extrabold uppercase tracking-wider text-[var(--stage-cream)] shadow-[0_3px_0_#0B0C12] [@media(min-height:520px)]:px-4 [@media(min-height:520px)]:py-1 [@media(min-height:520px)]:text-sm">
              {activeStep.caption}
            </span>
          </div>
        )}
      </div>

      {/* Bottom Privacy Guard & Single-Press Start / Cancel Controls */}
      <div className="mx-auto flex w-full max-w-md shrink-0 flex-col items-center gap-2 pb-1 text-center [@media(min-height:520px)]:gap-3 [@media(min-height:520px)]:pb-2">
        <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--stage-cream)]/70 [@media(min-height:520px)]:text-xs">
          {countdown !== null
            ? 'Starting round — guessers look away!'
            : 'Guessers look away — secret word is hidden'}
        </p>

        {countdown === null ? (
          <>
            <button
              ref={buttonRef}
              type="button"
              onClick={startCountdown}
              aria-label="Start round with 3 second countdown"
              data-testid="start-round-btn"
              className="relative flex min-h-[60px] w-full select-none items-center justify-center gap-3.5 rounded-full border-[3px] border-[var(--ink-primary)] bg-[var(--accent-gold)] px-6 py-2.5 font-display text-lg font-extrabold text-[var(--ink-primary)] shadow-[0_7px_0_#0B0C12] transition-transform duration-100 hover:brightness-105 active:translate-y-1 active:shadow-[0_3px_0_#0B0C12] [@media(min-height:520px)]:min-h-[72px] [@media(min-height:520px)]:py-3 [@media(min-height:520px)]:text-xl"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-[2.5px] border-[var(--ink-primary)] bg-[var(--stage-cream)] [@media(min-height:520px)]:h-11 [@media(min-height:520px)]:w-11">
                <Play
                  size={20}
                  strokeWidth={2.75}
                  className="ml-0.5 fill-[var(--ink-primary)] text-[var(--ink-primary)]"
                  aria-hidden="true"
                />
              </span>
              <span className="tracking-tight">Start Round</span>
            </button>

            <p className="hidden text-xs font-semibold text-[var(--stage-cream)]/60 [@media(min-height:520px)]:sm:block">
              Press <kbd className="rounded border border-white/30 bg-white/10 px-1.5 py-0.5 font-mono text-[11px]">Space</kbd> or{' '}
              <kbd className="rounded border border-white/30 bg-white/10 px-1.5 py-0.5 font-mono text-[11px]">Enter</kbd> to start
            </p>
          </>
        ) : (
          <button
            type="button"
            onClick={() => {
              audioEngine.playUiTap();
              cancelCountdown();
            }}
            data-testid="cancel-countdown-btn"
            className="tactile-btn flex min-h-[44px] w-full max-w-[220px] items-center justify-center gap-2 rounded-full !border-[var(--stage-cream)]/40 !text-[var(--stage-cream)] [@media(min-height:520px)]:min-h-[56px] [@media(min-height:520px)]:max-w-[240px]"
            style={{
              ['--btn-bg' as string]: 'rgba(35,37,54,0.92)',
              ['--btn-fg' as string]: 'var(--stage-cream)',
              ['--btn-shadow' as string]: '#0B0C12',
            }}
          >
            <X size={18} strokeWidth={2.75} aria-hidden="true" />
            <span>Cancel</span>
          </button>
        )}
      </div>
    </div>
  );
}
