import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  EyeOff,
  Home,
  Languages,
  Pause,
  Play,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { TeamAvatar } from '@/components/ui/TeamAvatar';
import { audioEngine } from '@/engine/audioEngine';
import { haptics } from '@/engine/haptics';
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
  { bg: string; fg: string; shadow: string; caption: string }
> = {
  3: {
    bg: '#FFBE0B',
    fg: '#15141F',
    shadow: '#78350F',
    caption: 'Get ready…',
  },
  2: {
    bg: '#FF7A00',
    fg: '#15141F',
    shadow: '#7C2D12',
    caption: 'Almost time…',
  },
  1: {
    bg: '#10B981',
    fg: '#FFFFFF',
    shadow: '#065F46',
    caption: 'Go!',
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
    setCountdown(null);
  }, [clearTimers]);

  const startCountdown = useCallback(() => {
    if (completedRef.current || startedRef.current) return;
    startedRef.current = true;
    clearTimers();

    audioEngine.unlock();
    setCountdown(3);
    audioEngine.playCountdownTick(3);
    haptics.countdownTick();

    const t2 = window.setTimeout(() => {
      if (completedRef.current || !startedRef.current) return;
      setCountdown(2);
      audioEngine.playCountdownTick(2);
      haptics.countdownTick();
    }, COUNTDOWN_STEP_MS);

    const t1 = window.setTimeout(() => {
      if (completedRef.current || !startedRef.current) return;
      setCountdown(1);
      audioEngine.playCountdownTick(1);
      haptics.countdownTick();
    }, COUNTDOWN_STEP_MS * 2);

    const tGo = window.setTimeout(() => {
      if (completedRef.current || !startedRef.current) return;
      completedRef.current = true;
      startedRef.current = false;
      clearTimers();
      audioEngine.playCountdownGo();
      haptics.countdownGo();
      onRevealRef.current();
    }, COUNTDOWN_STEP_MS * 3);

    timersRef.current = [t2, t1, tGo];
  }, [clearTimers]);

  useEffect(() => {
    return () => {
      clearTimers();
      startedRef.current = false;
    };
  }, [clearTimers]);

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

  const spotlightColor = activeStep ? activeStep.bg : colorMeta.hex;

  return (
    <div
      className="theater-stage fixed inset-0 z-20 flex flex-col justify-between overflow-hidden px-safe pt-safe pb-safe"
      style={{
        backgroundImage: `
          radial-gradient(circle at 50% 44%, ${spotlightColor}33 0%, ${spotlightColor}12 34%, transparent 64%),
          radial-gradient(rgba(250,246,236,0.05) 1.2px, transparent 1.2px)
        `,
        backgroundSize: '100% 100%, 26px 26px',
      }}
      data-testid="privacy-curtain"
    >
      {/* Top Studio Controls Bar */}
      <header className="mx-auto flex w-full max-w-5xl shrink-0 items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            cancelCountdown();
            audioEngine.playUiTap();
            onBackToHub();
          }}
          className="tactile-btn tactile-btn-sm !border-white/25"
          style={{
            ['--btn-bg' as string]: 'var(--stage-theater-soft)',
            ['--btn-fg' as string]: 'var(--stage-cream)',
            ['--btn-shadow' as string]: '#05060B',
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

        <span
          className={`tactile-pill px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider shadow-[0_3px_0_#05060B] ${
            isSuddenDeath
              ? '!border-[#FCA5A5] !bg-[#7F1D1D] !text-[#FEF2F2]'
              : '!border-[var(--accent-gold)]/70 !bg-[var(--stage-theater-soft)] !text-[var(--accent-gold)]'
          }`}
        >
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
            aria-label={
              showVietnameseMeaning
                ? 'Hide Vietnamese meanings'
                : 'Show Vietnamese meanings'
            }
            className="tactile-btn tactile-btn-sm !px-2.5 !text-xs"
            style={{
              ['--btn-bg' as string]: showVietnameseMeaning
                ? 'var(--accent-gold)'
                : 'var(--stage-theater-soft)',
              ['--btn-fg' as string]: showVietnameseMeaning
                ? 'var(--ink-primary)'
                : 'var(--stage-cream)',
              ['--btn-shadow' as string]: '#05060B',
              ['--btn-border' as string]: showVietnameseMeaning
                ? 'var(--ink-primary)'
                : 'rgba(255,255,255,0.22)',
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
            className="tactile-btn tactile-btn-sm !min-w-[40px] !px-2 !border-white/25"
            style={{
              ['--btn-bg' as string]: 'var(--stage-theater-soft)',
              ['--btn-fg' as string]: 'var(--stage-cream)',
              ['--btn-shadow' as string]: '#05060B',
            }}
          >
            {muted ? (
              <VolumeX size={16} strokeWidth={2.5} aria-hidden="true" />
            ) : (
              <Volume2 size={16} strokeWidth={2.5} aria-hidden="true" />
            )}
          </button>
        </div>
      </header>

      {/* Center Theatrical Spotlight Stage */}
      <main className="mx-auto flex min-h-0 w-full max-w-2xl flex-1 flex-col items-center justify-center gap-3 py-2 text-center [@media(min-height:520px)]:gap-5">
        {countdown === null ? (
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 360, damping: 26 }}
            className="flex flex-col items-center gap-2.5 [@media(min-height:520px)]:gap-4"
          >
            {/* Glowing Team Crest Medallion */}
            <div className="relative flex items-center justify-center">
              <div
                aria-hidden="true"
                className="absolute -inset-4 rounded-[38px] opacity-35 blur-md [@media(min-height:520px)]:-inset-7"
                style={{ backgroundColor: colorMeta.hex }}
              />
              {/* Concentric Spotlight Ring */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-3 rounded-[36px] border-2 border-white/20 [@media(min-height:520px)]:-inset-5 [@media(min-height:520px)]:rounded-[42px]"
                style={{ boxShadow: `inset 0 0 24px ${colorMeta.hex}44` }}
              />
              <div className={reducedMotion ? '' : 'stage-float'}>
                <TeamAvatar
                  totemId={team.totemId}
                  colorId={team.colorId}
                  size="xl"
                  className="[@media(max-height:519px)]:!h-20 [@media(max-height:519px)]:!w-20 [@media(max-height:519px)]:!rounded-[22px]"
                />
              </div>
            </div>

            <span
              className="tactile-pill px-4 py-1 text-xs font-extrabold shadow-[0_4px_0_#05060B] [@media(min-height:520px)]:text-sm"
              style={{
                backgroundColor: colorMeta.hex,
                color: colorMeta.onColor,
                borderColor: '#15141F',
              }}
            >
              {team.name.toLowerCase().includes(totemMeta.label.toLowerCase())
                ? team.name
                : `${team.name} • ${totemMeta.label}`}
            </span>

            <h1 className="font-display m-0 text-3xl font-extrabold leading-[1.08] tracking-tight text-[var(--stage-cream)] drop-shadow-[0_4px_0_rgba(0,0,0,0.75)] [@media(max-height:519px)]:text-2xl [@media(min-height:520px)]:sm:text-5xl">
              Hand device to{' '}
              <span className="whitespace-nowrap">{team.name}</span>
            </h1>

            <div className="flex flex-wrap items-center justify-center gap-2">
              <span className="inline-flex items-center rounded-full border border-white/15 bg-white/10 px-3.5 py-1 text-xs font-semibold text-[var(--stage-cream)]/90 [@media(min-height:520px)]:text-sm">
                {modeMeta.reminder}
              </span>

              {mode === 'ALPHA_CLUES' && startingLetter && (
                <span className="inline-flex items-center gap-1.5 rounded-full border-[2px] border-[var(--ink-primary)] bg-[var(--accent-gold)] px-3.5 py-1 text-xs font-extrabold text-[var(--ink-primary)] shadow-[0_3px_0_#05060B]">
                  Starting at Letter {startingLetter}
                  {alphaRangeStart && alphaRangeEnd
                    ? ` (${alphaRangeStart}→${alphaRangeEnd})`
                    : ''}
                </span>
              )}
            </div>
          </motion.div>
        ) : (
          activeStep && (
            <div
              data-testid="start-countdown"
              role="status"
              aria-live="assertive"
              aria-atomic="true"
              className="flex flex-col items-center gap-3 [@media(min-height:520px)]:gap-4"
            >
              <span
                className="tactile-pill gap-1.5 py-0.5 pr-3 pl-1 text-xs font-extrabold shadow-[0_3px_0_#05060B]"
                style={{
                  backgroundColor: colorMeta.hex,
                  color: colorMeta.onColor,
                  borderColor: '#15141F',
                }}
              >
                <TeamAvatar
                  totemId={team.totemId}
                  colorId={team.colorId}
                  size="xs"
                  className="!h-5 !w-5 !rounded-md !border-white/60 !shadow-none"
                />
                {team.name}
              </span>

              <div className="relative flex h-32 w-32 items-center justify-center [@media(max-height:519px)]:h-24 [@media(max-height:519px)]:w-24 [@media(min-height:520px)]:sm:h-44 [@media(min-height:520px)]:sm:w-44">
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
                  initial={reducedMotion ? false : { scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 460, damping: 20 }}
                  className="font-display relative flex h-full w-full items-center justify-center rounded-full border-[5px] border-[var(--ink-primary)] text-6xl font-extrabold leading-none [@media(max-height:519px)]:text-5xl [@media(min-height:520px)]:sm:text-8xl"
                  style={{
                    backgroundColor: activeStep.bg,
                    color: activeStep.fg,
                    boxShadow: `0 10px 0 ${activeStep.shadow}, 0 0 60px ${activeStep.bg}88`,
                  }}
                >
                  {countdown}
                </motion.span>
              </div>

              <span className="font-display rounded-full border-[2px] border-white/25 bg-[var(--stage-theater-soft)] px-5 py-1.5 text-sm font-extrabold uppercase tracking-widest text-[var(--stage-cream)] shadow-[0_4px_0_#05060B] [@media(min-height:520px)]:text-base">
                {activeStep.caption}
              </span>
            </div>
          )
        )}
      </main>

      {/* Bottom Privacy Guard & Single-Press Launch / Cancel Dock */}
      <footer className="mx-auto flex w-full max-w-md shrink-0 flex-col items-center gap-2.5 pb-1 text-center [@media(min-height:520px)]:gap-3 [@media(min-height:520px)]:pb-2">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/30 px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[var(--stage-cream)]/80 [@media(min-height:520px)]:text-xs">
          <EyeOff size={13} strokeWidth={2.5} aria-hidden="true" />
          <span className="whitespace-nowrap">
            {countdown !== null
              ? 'Starting round — look away!'
              : 'Guessers look away — word hidden'}
          </span>
        </div>

        {countdown === null ? (
          <>
            <button
              ref={buttonRef}
              type="button"
              onClick={startCountdown}
              aria-label="Start round with 3 second countdown"
              data-testid="start-round-btn"
              className="relative flex min-h-[60px] w-full cursor-pointer select-none items-center justify-center gap-3.5 rounded-full border-[3px] border-[var(--ink-primary)] bg-[var(--accent-gold)] px-6 py-2.5 font-display text-xl font-extrabold text-[var(--ink-primary)] shadow-[inset_0_2px_0_rgba(255,255,255,0.45),0_7px_0_#05060B] transition-transform duration-100 hover:brightness-105 active:translate-y-1 active:shadow-[0_3px_0_#05060B] [@media(min-height:520px)]:min-h-[72px]"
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

            <p className="m-0 hidden text-xs font-semibold text-[var(--stage-cream)]/60 [@media(min-height:520px)]:sm:block">
              Press{' '}
              <kbd className="rounded border border-white/25 bg-white/10 px-1.5 py-0.5 font-mono text-[11px]">
                Space
              </kbd>{' '}
              or{' '}
              <kbd className="rounded border border-white/25 bg-white/10 px-1.5 py-0.5 font-mono text-[11px]">
                Enter
              </kbd>{' '}
              to start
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
            className="tactile-btn flex min-h-[48px] w-full max-w-[240px] items-center justify-center gap-2 rounded-full !border-white/30"
            style={{
              ['--btn-bg' as string]: 'var(--stage-theater-soft)',
              ['--btn-fg' as string]: 'var(--stage-cream)',
              ['--btn-shadow' as string]: '#05060B',
            }}
          >
            <X size={18} strokeWidth={2.75} aria-hidden="true" />
            <span>Cancel</span>
          </button>
        )}
      </footer>
    </div>
  );
}
