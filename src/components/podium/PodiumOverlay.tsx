import { useEffect, useMemo, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { FastForward, Home, RotateCcw } from 'lucide-react';
import { TactileButton } from '@/components/ui';
import { audioEngine } from '@/engine/audioEngine';
import { haptics } from '@/engine/haptics';
import { triggerConfettiBurst } from '@/stage/stageSignals';
import { MatchStatsCard } from './MatchStatsCard';
import { WinnerBanner } from './WinnerBanner';
import { TEAM_COLORS, type RoundSummary, type TeamStanding } from '@/types/game';
import type { PodiumBeat } from '@/store/useGameStore';

export interface PodiumOverlayProps {
  standings: TeamStanding[];
  roundsHistory: RoundSummary[];
  podiumBeat: PodiumBeat;
  isCoChampions: boolean;
  reducedMotion: boolean;
  onBeatChange: (beat: PodiumBeat) => void;
  onRematch: () => void;
  onBackToHub: () => void;
}

export function PodiumOverlay({
  standings,
  roundsHistory,
  podiumBeat,
  isCoChampions,
  reducedMotion,
  onBeatChange,
  onRematch,
  onBackToHub,
}: PodiumOverlayProps) {
  const timersRef = useRef<number[]>([]);
  const finishedRef = useRef(false);
  const beatAudioFiredRef = useRef<Set<number>>(new Set());

  const { winners, secondPlace, thirdPlace, showSecond, showThird } = useMemo(() => {
    const sorted = [...standings].sort((a, b) => a.rank - b.rank || b.score - a.score);
    const first = isCoChampions
      ? sorted.filter((s) => s.rank === 1)
      : sorted.length > 0
        ? [sorted[0]]
        : [];
    const rest = sorted.filter((s) => !first.some((w) => w.teamId === s.teamId));
    const second = rest[0] ?? null;
    const third = rest[1] ?? null;
    return {
      winners: first,
      secondPlace: second,
      thirdPlace: third,
      showSecond: second !== null,
      showThird: third !== null && standings.length >= 3,
    };
  }, [standings, isCoChampions]);

  const clearTimers = () => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  };

  // Run exact 4-beat Kahoot reveal timeline safely under React StrictMode
  useEffect(() => {
    if (finishedRef.current) return;

    let cancelled = false;
    clearTimers();

    const fireFinal = () => {
      if (cancelled || finishedRef.current) return;
      finishedRef.current = true;
      onBeatChange(4);
      if (!beatAudioFiredRef.current.has(4)) {
        beatAudioFiredRef.current.add(4);
        audioEngine.playVictoryFanfare();
        triggerConfettiBurst();
        haptics.victory();
      }
    };

    if (reducedMotion) {
      timersRef.current.push(window.setTimeout(fireFinal, 180));
      return () => {
        cancelled = true;
        clearTimers();
      };
    }

    onBeatChange(0);

    if (showThird) {
      timersRef.current.push(
        window.setTimeout(() => {
          if (cancelled || finishedRef.current) return;
          onBeatChange(1);
          if (!beatAudioFiredRef.current.has(1)) {
            beatAudioFiredRef.current.add(1);
            audioEngine.playPodiumStep(3);
            haptics.tap();
          }
        }, 600)
      );
    }

    if (showSecond) {
      const secondAt = showThird ? 2200 : 800;
      timersRef.current.push(
        window.setTimeout(() => {
          if (cancelled || finishedRef.current) return;
          onBeatChange(2);
          if (!beatAudioFiredRef.current.has(2)) {
            beatAudioFiredRef.current.add(2);
            audioEngine.playPodiumStep(2);
            haptics.tap();
          }
        }, secondAt)
      );
    }

    const drumrollAt = showSecond ? (showThird ? 3800 : 2400) : 800;

    timersRef.current.push(
      window.setTimeout(() => {
        if (cancelled || finishedRef.current) return;
        onBeatChange(3);
        if (!beatAudioFiredRef.current.has(3)) {
          beatAudioFiredRef.current.add(3);
          audioEngine.playDrumroll();
        }
      }, drumrollAt)
    );

    timersRef.current.push(window.setTimeout(fireFinal, drumrollAt + 1600));

    return () => {
      cancelled = true;
      clearTimers();
    };
  }, [onBeatChange, reducedMotion, showThird, showSecond]);

  const handleSkipReveal = () => {
    finishedRef.current = true;
    clearTimers();
    if (!beatAudioFiredRef.current.has(4)) {
      beatAudioFiredRef.current.add(4);
      audioEngine.playVictoryFanfare();
      triggerConfettiBurst();
      haptics.victory();
    }
    onBeatChange(4);
  };

  const isFinal = podiumBeat === 4;

  return (
    <div
      className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between px-safe pt-safe pb-safe"
      style={{
        background:
          podiumBeat === 0
            ? 'rgba(24,25,36,0.55)'
            : 'linear-gradient(180deg, rgba(24,25,36,0.72) 0%, rgba(24,25,36,0.08) 38%, rgba(24,25,36,0.08) 66%, rgba(24,25,36,0.86) 100%)',
      }}
      data-testid="podium-overlay"
    >
      {/* Top Suspense / Winner Banner */}
      <div className="pointer-events-auto mx-auto flex w-full max-w-4xl flex-col items-center gap-3 pt-1">
        <AnimatePresence mode="wait">
          {podiumBeat < 4 ? (
            <motion.div
              key={`suspense-${podiumBeat}`}
              initial={reducedMotion ? false : { opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="flex flex-col items-center gap-2 text-center"
            >
              <span className="tactile-pill border-[var(--accent-gold)]/70 bg-[var(--stage-theater-soft)] px-4 py-1 text-xs font-extrabold uppercase tracking-wider text-[var(--accent-gold)] shadow-[0_3px_0_#0B0C12]">
                {podiumBeat === 0 && 'Lights down…'}
                {podiumBeat === 1 &&
                  (thirdPlace
                    ? `${thirdPlace.rank === 2 ? '2nd Place (Tied)' : '3rd Place'}: ${thirdPlace.name}`
                    : 'Lights down…')}
                {podiumBeat === 2 &&
                  (secondPlace
                    ? `${secondPlace.isTied && secondPlace.rank === 2 ? '2nd Place (Tied)' : '2nd Place'}: ${secondPlace.name}`
                    : 'Drumroll please…')}
                {podiumBeat === 3 && 'Drumroll please…'}
              </span>

              <button
                type="button"
                onClick={handleSkipReveal}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-[var(--stage-cream)]/80 hover:bg-white/20"
              >
                <FastForward size={13} strokeWidth={2.5} aria-hidden="true" />
                Skip reveal
              </button>
            </motion.div>
          ) : (
            <WinnerBanner
              key="winner"
              winners={winners}
              isCoChampions={isCoChampions}
              reducedMotion={reducedMotion}
            />
          )}
        </AnimatePresence>

        {/* Ranked Place Badges appearing on reveal beats */}
        <div
          className="flex flex-wrap items-center justify-center gap-2"
          data-testid="podium-standings"
        >
          {secondPlace && podiumBeat >= 2 && (
            <span
              className="tactile-pill px-3 py-1 text-xs font-extrabold shadow-[0_3px_0_#0B0C12]"
              style={{
                backgroundColor: '#E5E7EB',
                color: '#1B1A24',
              }}
            >
              {secondPlace.isTied && secondPlace.rank === 2 ? '2nd (Tied)' : '2nd'} • {secondPlace.name} ({secondPlace.score})
            </span>
          )}
          {showThird && thirdPlace && podiumBeat >= 1 && (
            <span
              className="tactile-pill px-3 py-1 text-xs font-extrabold shadow-[0_3px_0_#0B0C12]"
              style={{
                backgroundColor: '#CD7F32',
                color: '#1B1A24',
              }}
            >
              {thirdPlace.rank === 2 ? '2nd (Tied)' : '3rd'} • {thirdPlace.name} ({thirdPlace.score})
            </span>
          )}
          {isFinal &&
            standings
              .filter(
                (s) =>
                  !winners.some((w) => w.teamId === s.teamId) &&
                  s.teamId !== secondPlace?.teamId &&
                  s.teamId !== thirdPlace?.teamId
              )
              .map((s) => {
                const c = TEAM_COLORS[s.colorId] ?? TEAM_COLORS.cobalt;
                return (
                  <span
                    key={s.teamId}
                    className="tactile-pill px-2.5 py-0.5 text-[11px] font-extrabold opacity-90"
                    style={{ backgroundColor: c.tint, color: '#1B1A24' }}
                  >
                    #{s.rank} {s.name} ({s.score})
                  </span>
                );
              })}
        </div>
      </div>

      {/* Clear middle window showcasing the 2D podium & mascots */}
      <div className="pointer-events-none flex-1" aria-hidden="true" />

      {/* Bottom Stats & Actions */}
      <AnimatePresence>
        {isFinal && (
          <motion.footer
            initial={reducedMotion ? false : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="pointer-events-auto mx-auto flex w-full max-w-2xl flex-col items-center gap-3 pb-1"
          >
            <MatchStatsCard roundsHistory={roundsHistory} />

            <div className="grid w-full grid-cols-2 gap-3">
              <TactileButton
                variant="gold"
                size="lg"
                fullWidth
                onClick={() => {
                  audioEngine.playUiTap();
                  onRematch();
                }}
                data-testid="rematch-btn"
              >
                <RotateCcw size={18} strokeWidth={2.75} aria-hidden="true" />
                Quick Rematch
              </TactileButton>

              <TactileButton
                variant="neutral"
                size="lg"
                fullWidth
                onClick={() => {
                  audioEngine.playUiTap();
                  onBackToHub();
                }}
                data-testid="back-to-hub-btn"
              >
                <Home size={18} strokeWidth={2.75} aria-hidden="true" />
                Back to Hub
              </TactileButton>
            </div>
          </motion.footer>
        )}
      </AnimatePresence>
    </div>
  );
}
