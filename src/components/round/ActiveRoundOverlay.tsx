import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Languages,
  Pause,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { TactileButton } from '@/components/ui';
import { AlphaTrack } from './AlphaTrack';
import { getFireStreakSpec } from './fireStreakConfig';
import { SwipeCardSurface } from './SwipeCardSurface';
import { UndoToast } from './UndoToast';
import {
  TEAM_COLORS,
  type ActiveRoundState,
  type MatchRules,
  type Team,
} from '@/types/game';

export interface ActiveRoundOverlayProps {
  activeRound: ActiveRoundState;
  team: Team;
  rules: MatchRules;
  teamTotalScore: number;
  remainingMs: number;
  muted: boolean;
  showVietnameseMeaning: boolean;
  showKeyboardHints: boolean;
  isMobile: boolean;
  isLandscape: boolean;
  isPaused?: boolean;
  reducedMotion: boolean;
  passShakeSeq: number;
  onCorrect: () => void;
  onPass: () => void;
  onPassBlocked: () => void;
  onUndo: () => void;
  onPause: () => void;
  onToggleMute: () => void;
  onToggleVi: () => void;
}

function formatTimerDisplay(remainingMs: number): string {
  const clamped = Math.max(0, remainingMs);
  if (clamped <= 10_000 && clamped > 0) {
    return (clamped / 1000).toFixed(1);
  }
  const sec = Math.ceil(clamped / 1000);
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${mins}:${String(rem).padStart(2, '0')}`;
}

export function ActiveRoundOverlay({
  activeRound,
  team,
  rules,
  teamTotalScore,
  remainingMs,
  muted,
  showVietnameseMeaning,
  showKeyboardHints,
  isMobile,
  isLandscape,
  isPaused = false,
  reducedMotion,
  passShakeSeq,
  onCorrect,
  onPass,
  onPassBlocked,
  onUndo,
  onPause,
  onToggleMute,
  onToggleVi,
}: ActiveRoundOverlayProps) {
  const [shakingPass, setShakingPass] = useState(false);

  useEffect(() => {
    if (passShakeSeq <= 0) return;
    setShakingPass(true);
    const id = window.setTimeout(() => setShakingPass(false), 360);
    return () => window.clearTimeout(id);
  }, [passShakeSeq]);

  const colorMeta = TEAM_COLORS[team.colorId] ?? TEAM_COLORS.vermilion;
  const isUrgent = remainingMs > 0 && remainingMs <= 10_000;
  const isCritical = remainingMs > 0 && remainingMs <= 5_000;
  const fireSpec = getFireStreakSpec(activeRound.currentStreak);

  const passesRemaining =
    rules.passLimitPerRound === null
      ? null
      : Math.max(0, rules.passLimitPerRound - activeRound.passesUsed);

  const roundPoints = activeRound.events.reduce((sum, ev) => sum + ev.awardedPoints, 0);
  const lastEvent =
    activeRound.events.length > 0
      ? activeRound.events[activeRound.events.length - 1]
      : null;

  const handlePassClick = useCallback(() => {
    if (passesRemaining === 0) {
      onPassBlocked();
      return;
    }
    onPass();
  }, [passesRemaining, onPass, onPassBlocked]);

  const cardKey = `${activeRound.currentWord?.id ?? 'none'}-${activeRound.events.length}`;
  const isLandscapeMobile = isMobile && isLandscape;

  return (
    <>
      {/* Warm ambient fire glow vignette for hot streaks (yields to final-10s urgency) */}
      {activeRound.currentStreak >= 3 && !isUrgent && !isPaused && (
        <div
          aria-hidden="true"
          className="fire-screen-vignette"
          style={{
            opacity: 0.45 + fireSpec.intensity * 0.55,
            boxShadow: `inset 0 0 ${Math.round(36 + fireSpec.intensity * 44)}px ${fireSpec.palette.glow}`,
            background: `radial-gradient(ellipse at 50% 85%, ${fireSpec.palette.glowOuter} 0%, transparent 60%)`,
          }}
        />
      )}

      {/* Final-10s urgency vignette */}
      <div
        aria-hidden="true"
        className={`urgency-vignette ${
          isCritical ? 'is-critical' : isUrgent ? 'is-urgent' : ''
        }`}
      />

      <div
        className="fixed inset-0 z-10 flex flex-col justify-between px-safe pt-safe pb-safe"
        data-testid="active-round-overlay"
      >
        {/* Top Slim HUD */}
        <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-1.5 pb-1 sm:gap-2">
          {/* Team Pill + Score + Streak Flame */}
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
            <span
              className="tactile-pill max-w-[104px] shrink-0 truncate px-2.5 py-1 text-[11px] font-extrabold sm:max-w-[220px] sm:px-3 sm:text-sm"
              style={{
                backgroundColor: colorMeta.hex,
                color: colorMeta.onColor,
              }}
            >
              <span className="truncate">{team.name}</span>
            </span>

            <span
              className="tactile-pill font-mono-tabular shrink-0 bg-[var(--surface-card)] px-2 py-1 text-[11px] font-extrabold text-[var(--ink-primary)] sm:px-2.5 sm:text-sm"
              aria-label={`Round points ${roundPoints}, total ${teamTotalScore + roundPoints}`}
            >
              {roundPoints >= 0 ? `+${roundPoints}` : roundPoints}
            </span>
          </div>

          {/* Center Countdown Timer */}
          <div
            className={`font-mono-tabular tactile-pill shrink-0 px-2.5 py-1 text-xl font-extrabold leading-none sm:px-5 sm:py-1.5 sm:text-3xl ${
              isCritical
                ? 'timer-shake border-[var(--ink-primary)] bg-[var(--action-urgent)] text-white'
                : isUrgent
                  ? 'border-[var(--ink-primary)] bg-[var(--action-urgent-tint)] text-[var(--action-urgent-shadow)]'
                  : 'bg-[var(--surface-card)] text-[var(--ink-primary)]'
            }`}
            aria-label={`${Math.ceil(remainingMs / 1000)} seconds remaining`}
            data-testid="round-timer"
          >
            {formatTimerDisplay(remainingMs)}
          </div>

          {/* Right Quick Controls */}
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleVi}
              aria-pressed={showVietnameseMeaning}
              aria-label={showVietnameseMeaning ? 'Hide Vietnamese meanings' : 'Show Vietnamese meanings'}
              className="tactile-btn tactile-btn-sm !min-h-[34px] !min-w-[34px] !px-1.5 !text-xs sm:!min-h-[38px] sm:!px-2.5"
              style={{
                ['--btn-bg' as string]: showVietnameseMeaning
                  ? 'var(--accent-gold)'
                  : 'var(--surface-card)',
                ['--btn-fg' as string]: 'var(--ink-primary)',
                ['--btn-shadow' as string]: 'var(--ink-shadow)',
              }}
            >
              <Languages size={15} strokeWidth={2.5} aria-hidden="true" />
              <span className="hidden sm:inline">VI</span>
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              aria-pressed={muted}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="tactile-btn tactile-btn-sm !min-h-[34px] !min-w-[34px] !px-1.5 sm:!min-h-[38px] sm:!min-w-[38px] sm:!px-2"
            >
              {muted ? (
                <VolumeX size={16} strokeWidth={2.5} aria-hidden="true" />
              ) : (
                <Volume2 size={16} strokeWidth={2.5} aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={onPause}
              aria-label="Pause round"
              className="tactile-btn tactile-btn-sm !min-h-[34px] !min-w-[34px] !px-1.5 sm:!min-h-[38px] sm:!min-w-[38px] sm:!px-2"
              data-testid="pause-btn"
            >
              <Pause size={16} strokeWidth={2.75} aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Game 2 A→Z Compact Progress Track */}
        {rules.mode === 'ALPHA_CLUES' && (
          <div className="mx-auto flex w-full justify-center py-1">
            <AlphaTrack
              startLetter={rules.alphaRangeStart}
              endLetter={rules.alphaRangeEnd}
              activeLetter={activeRound.currentLetter ?? rules.alphaRangeStart}
              endCondition={rules.alphaEndCondition}
              wrapBonusPoints={rules.alphaCompleteBonusPoints}
              alphabetCompletions={activeRound.alphabetCompletions}
              compact={isLandscapeMobile || isMobile}
            />
          </div>
        )}

        {/* Center Stage: Landscape Mobile Thumb Rails vs Standard Vertical Stage */}
        {isLandscapeMobile ? (
          <div className="flex min-h-0 flex-1 items-center justify-between gap-3 py-1">
            <TactileButton
              variant="pass"
              size="lg"
              aria-disabled={passesRemaining === 0}
              onClick={handlePassClick}
              className={`!h-full !max-h-[210px] !min-w-[116px] flex-col !gap-1.5 ${
                shakingPass ? 'pass-disabled-shake' : ''
              } ${passesRemaining === 0 ? 'opacity-60' : ''}`}
              data-testid="pass-btn"
            >
              <SkipForward size={28} strokeWidth={2.75} aria-hidden="true" />
              <span className="text-lg font-extrabold">PASS</span>
              {passesRemaining !== null && (
                <span className="text-xs font-bold opacity-85">
                  {passesRemaining} left
                </span>
              )}
            </TactileButton>

            <div className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
              <SwipeCardSurface
                word={activeRound.currentWord}
                cardKey={cardKey}
                mode={rules.mode}
                activeLetter={activeRound.currentLetter}
                streak={activeRound.currentStreak}
                showVietnameseMeaning={showVietnameseMeaning}
                passesRemaining={passesRemaining}
                isLandscape
                isPaused={isPaused}
                reducedMotion={reducedMotion}
                onSwipeCorrect={onCorrect}
                onSwipePass={onPass}
                onPassBlocked={onPassBlocked}
              />
              <UndoToast lastEvent={lastEvent} onUndo={onUndo} />
            </div>

            <TactileButton
              variant="correct"
              size="lg"
              onClick={onCorrect}
              className="!h-full !max-h-[210px] !min-w-[116px] flex-col !gap-1.5"
              data-testid="correct-btn"
            >
              <Check size={30} strokeWidth={3} aria-hidden="true" />
              <span className="text-lg font-extrabold">CORRECT</span>
            </TactileButton>
          </div>
        ) : (
          <>
            <main className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 py-2">
              <SwipeCardSurface
                word={activeRound.currentWord}
                cardKey={cardKey}
                mode={rules.mode}
                activeLetter={activeRound.currentLetter}
                streak={activeRound.currentStreak}
                showVietnameseMeaning={showVietnameseMeaning}
                passesRemaining={passesRemaining}
                isPaused={isPaused}
                reducedMotion={reducedMotion}
                onSwipeCorrect={onCorrect}
                onSwipePass={onPass}
                onPassBlocked={onPassBlocked}
              />
              <UndoToast lastEvent={lastEvent} onUndo={onUndo} />
            </main>

            {/* Bottom Split Tactile Controls + Desktop Key Hint Strip */}
            <footer className="mx-auto flex w-full max-w-3xl flex-col gap-2 pb-1">
              <div className="grid grid-cols-2 gap-4">
                <TactileButton
                  variant="pass"
                  size="xl"
                  aria-disabled={passesRemaining === 0}
                  onClick={handlePassClick}
                  className={`!min-h-[68px] sm:!min-h-[78px] ${
                    shakingPass ? 'pass-disabled-shake' : ''
                  } ${passesRemaining === 0 ? 'opacity-60' : ''}`}
                  data-testid="pass-btn"
                >
                  <SkipForward size={24} strokeWidth={2.75} aria-hidden="true" />
                  <span className="flex flex-col items-start leading-tight">
                    <span>PASS</span>
                    {passesRemaining !== null && (
                      <span className="text-[11px] font-bold opacity-85">
                        {passesRemaining} left
                      </span>
                    )}
                  </span>
                </TactileButton>

                <TactileButton
                  variant="correct"
                  size="xl"
                  onClick={onCorrect}
                  className="!min-h-[68px] sm:!min-h-[78px]"
                  data-testid="correct-btn"
                >
                  <Check size={28} strokeWidth={3} aria-hidden="true" />
                  <span>CORRECT</span>
                </TactileButton>
              </div>

              {!isMobile && showKeyboardHints && (
                <p className="text-center text-xs font-bold tracking-wide text-[var(--ink-muted)]">
                  <kbd className="rounded border border-[var(--ink-primary)]/25 bg-[var(--surface-card)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--ink-primary)]">Space</kbd>{' '}
                  Correct •{' '}
                  <kbd className="rounded border border-[var(--ink-primary)]/25 bg-[var(--surface-card)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--ink-primary)]">S</kbd>{' '}
                  Pass •{' '}
                  <kbd className="rounded border border-[var(--ink-primary)]/25 bg-[var(--surface-card)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--ink-primary)]">Z</kbd>{' '}
                  Undo •{' '}
                  <kbd className="rounded border border-[var(--ink-primary)]/25 bg-[var(--surface-card)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--ink-primary)]">P</kbd>{' '}
                  Pause •{' '}
                  <kbd className="rounded border border-[var(--ink-primary)]/25 bg-[var(--surface-card)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--ink-primary)]">M</kbd>{' '}
                  Mute
                </p>
              )}
            </footer>
          </>
        )}
      </div>
    </>
  );
}
