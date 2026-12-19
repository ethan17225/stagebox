import { useEffect, useMemo, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { FastForward, Home, RotateCcw } from 'lucide-react';
import { TactileButton } from '@/components/ui';
import { TeamAvatar } from '@/components/ui/TeamAvatar';
import { audioEngine } from '@/engine/audioEngine';
import { triggerConfettiBurst } from '@/engine/fxSignals';
import { haptics } from '@/engine/haptics';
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

interface PodiumRiserProps {
  standing: TeamStanding | null;
  place: 1 | 2 | 3;
  revealed: boolean;
  suspense?: boolean;
  reducedMotion: boolean;
  tall?: boolean;
}

const RISER_STYLE: Record<
  1 | 2 | 3,
  {
    bg: string;
    border: string;
    heightClass: string;
    numeralColor: string;
    shadow: string;
    label: string;
  }
> = {
  1: {
    bg: 'linear-gradient(180deg, #FFD447 0%, #F59E0B 100%)',
    border: '#15141F',
    heightClass: 'h-[150px] sm:h-[218px] [@media(max-height:519px)]:h-[78px]',
    numeralColor: '#15141F',
    shadow: '#78350F',
    label: '1st',
  },
  2: {
    bg: 'linear-gradient(180deg, #F3F4F6 0%, #9CA3AF 100%)',
    border: '#15141F',
    heightClass: 'h-[112px] sm:h-[164px] [@media(max-height:519px)]:h-[60px]',
    numeralColor: '#15141F',
    shadow: '#374151',
    label: '2nd',
  },
  3: {
    bg: 'linear-gradient(180deg, #F5B076 0%, #B45309 100%)',
    border: '#15141F',
    heightClass: 'h-[86px] sm:h-[126px] [@media(max-height:519px)]:h-[46px]',
    numeralColor: '#15141F',
    shadow: '#5C2B06',
    label: '3rd',
  },
};

function PodiumRiser({
  standing,
  place,
  revealed,
  suspense = false,
  reducedMotion,
}: PodiumRiserProps) {
  const isTiedSecond = Boolean(standing?.isTied && standing.rank === 2);
  const style = isTiedSecond ? RISER_STYLE[2] : RISER_STYLE[place];
  const teamColor = standing
    ? TEAM_COLORS[standing.colorId] ?? TEAM_COLORS.marigold
    : null;

  return (
    <div className="flex w-full max-w-[168px] flex-1 flex-col items-center justify-end gap-2">
      {/* Team avatar + name above riser */}
      <motion.div
        initial={reducedMotion ? false : { opacity: 0, y: 18, scale: 0.92 }}
        animate={
          revealed && standing
            ? { opacity: 1, y: 0, scale: 1 }
            : { opacity: suspense ? 1 : 0.25, y: 8, scale: 0.94 }
        }
        transition={{ type: 'spring', stiffness: 360, damping: 24 }}
        className="flex min-h-[96px] flex-col items-center justify-end gap-1.5 text-center [@media(max-height:519px)]:min-h-[60px]"
      >
        {revealed && standing && teamColor ? (
          <>
            <div className={place === 1 && !reducedMotion ? 'stage-float' : ''}>
              <TeamAvatar
                totemId={standing.totemId}
                colorId={standing.colorId}
                size={place === 1 ? 'lg' : 'md'}
                crown={place === 1}
                className="[@media(max-height:519px)]:!h-11 [@media(max-height:519px)]:!w-11"
              />
            </div>
            <span className="max-w-[136px] truncate text-xs font-extrabold text-[var(--stage-cream)] sm:text-sm">
              {standing.name}
            </span>
            <span
              className="font-mono-tabular rounded-full border border-[var(--ink-primary)] px-2 py-0.5 text-[11px] font-extrabold shadow-[0_2px_0_#05060B]"
              style={{
                backgroundColor: teamColor.hex,
                color: teamColor.onColor,
              }}
            >
              {standing.score} pts
            </span>
          </>
        ) : suspense ? (
          <div
            className="font-display flex h-14 w-14 items-center justify-center rounded-2xl border-[3px] border-dashed border-[var(--accent-gold)] bg-[var(--accent-gold)]/15 text-3xl font-extrabold text-[var(--accent-gold)] sm:h-16 sm:w-16 [@media(max-height:519px)]:h-11 [@media(max-height:519px)]:w-11"
          >
            ?
          </div>
        ) : (
          <div
            aria-hidden="true"
            className="h-12 w-12 rounded-2xl border-2 border-dashed border-white/15 bg-white/5"
          />
        )}
      </motion.div>

      {/* Physical Game-Show Pedestal */}
      <motion.div
        initial={reducedMotion ? false : { scaleY: 0.25, opacity: 0.5 }}
        animate={
          revealed
            ? { scaleY: 1, opacity: 1 }
            : { scaleY: suspense ? 0.55 : 0.35, opacity: suspense ? 0.85 : 0.35 }
        }
        transition={{ type: 'spring', stiffness: 320, damping: 24 }}
        style={{
          transformOrigin: 'bottom center',
          background: style.bg,
          borderColor: style.border,
          boxShadow: `inset 0 3px 0 rgba(255,255,255,0.45), 0 6px 0 ${style.shadow}`,
        }}
        className={`relative flex w-full flex-col items-center justify-start rounded-t-[20px] border-[3px] border-b-0 pt-2.5 sm:pt-3 ${style.heightClass}`}
      >
        <span
          className="font-display text-2xl font-extrabold leading-none sm:text-4xl [@media(max-height:519px)]:text-xl"
          style={{ color: style.numeralColor }}
        >
          {standing?.isTied && standing.rank === 2 ? '2T' : place}
        </span>
      </motion.div>
    </div>
  );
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

  // Exact 4-beat Kahoot reveal timeline safe under React StrictMode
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
      className="theater-stage fixed inset-0 z-20 flex flex-col justify-between overflow-hidden px-safe pt-safe pb-safe"
      style={{
        backgroundImage:
          podiumBeat >= 3
            ? `
              radial-gradient(ellipse at 50% 42%, rgba(255,190,11,0.22) 0%, rgba(255,190,11,0.06) 36%, transparent 66%),
              radial-gradient(rgba(250,246,236,0.05) 1.2px, transparent 1.2px)
            `
            : `
              radial-gradient(ellipse at 50% 46%, rgba(37,99,235,0.16) 0%, transparent 60%),
              radial-gradient(rgba(250,246,236,0.04) 1.2px, transparent 1.2px)
            `,
        backgroundSize: '100% 100%, 26px 26px',
      }}
      data-testid="podium-overlay"
    >
      {/* Subtle Angled Spotlight Beams */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -top-12 left-[12%] h-[78vh] w-40 -rotate-12 blur-2xl ${
          reducedMotion ? 'opacity-25' : 'theater-beam-pulse'
        }`}
        style={{
          background:
            'linear-gradient(180deg, rgba(255,190,11,0.28) 0%, rgba(255,190,11,0) 85%)',
        }}
      />
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -top-12 right-[12%] h-[78vh] w-40 rotate-12 blur-2xl ${
          reducedMotion ? 'opacity-25' : 'theater-beam-pulse'
        }`}
        style={{
          background:
            'linear-gradient(180deg, rgba(255,190,11,0.28) 0%, rgba(255,190,11,0) 85%)',
        }}
      />

      {/* Top Suspense / Winner Banner */}
      <div className="relative z-10 mx-auto flex w-full max-w-4xl shrink-0 flex-col items-center gap-2 pt-1 sm:gap-3">
        <AnimatePresence mode="wait">
          {podiumBeat < 4 ? (
            <motion.div
              key={`suspense-${podiumBeat}`}
              initial={reducedMotion ? false : { opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="flex flex-col items-center gap-2 text-center"
            >
              <span className="tactile-pill border-[var(--accent-gold)]/70 bg-[var(--stage-theater-soft)] px-4 py-1 text-xs font-extrabold uppercase tracking-wider text-[var(--accent-gold)] shadow-[0_3px_0_#05060B]">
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
                className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-bold text-[var(--stage-cream)]/85 transition-colors hover:bg-white/20"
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

        {/* Ranked Place Badges appearing on reveal beats (keeps 2nd before 3rd order) */}
        <div
          className="flex flex-wrap items-center justify-center gap-2"
          data-testid="podium-standings"
        >
          {secondPlace && podiumBeat >= 2 && (
            <span
              className="tactile-pill px-3 py-1 text-xs font-extrabold shadow-[0_3px_0_#05060B]"
              style={{
                backgroundColor: '#E5E7EB',
                color: '#15141F',
              }}
            >
              {secondPlace.isTied && secondPlace.rank === 2
                ? '2nd (Tied)'
                : '2nd'}{' '}
              • {secondPlace.name} ({secondPlace.score})
            </span>
          )}
          {showThird && thirdPlace && podiumBeat >= 1 && (
            <span
              className="tactile-pill px-3 py-1 text-xs font-extrabold shadow-[0_3px_0_#05060B]"
              style={{
                backgroundColor: '#D98A4E',
                color: '#15141F',
              }}
            >
              {thirdPlace.rank === 2 ? '2nd (Tied)' : '3rd'} • {thirdPlace.name} (
              {thirdPlace.score})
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
                const label =
                  s.isTied && s.rank === 2
                    ? `2nd (Tied) • ${s.name} (${s.score})`
                    : s.isTied && s.rank === 3
                      ? `3rd (Tied) • ${s.name} (${s.score})`
                      : `#${s.rank}${s.isTied ? 'T' : ''} ${s.name} (${s.score})`;
                return (
                  <span
                    key={s.teamId}
                    className="tactile-pill px-2.5 py-0.5 text-[11px] font-extrabold opacity-95"
                    style={{ backgroundColor: c.tint, color: '#15141F' }}
                  >
                    {label}
                  </span>
                );
              })}
        </div>
      </div>

      {/* Unified Integrated Game-Show Podium Stage */}
      <div
        className="relative z-10 mx-auto flex min-h-0 w-full max-w-2xl flex-1 flex-col items-center justify-end px-2 pb-2"
        data-testid="podium-stage"
      >
        {isCoChampions ? (
          <div className="flex w-full max-w-xl flex-col items-center justify-end">
            <motion.div
              initial={reducedMotion ? false : { opacity: 0, y: 18, scale: 0.94 }}
              animate={
                isFinal
                  ? { opacity: 1, y: 0, scale: 1 }
                  : { opacity: podiumBeat === 3 ? 0.9 : 0.25, y: 8, scale: 0.94 }
              }
              transition={{ type: 'spring', stiffness: 360, damping: 24 }}
              className="mb-2 flex flex-wrap items-end justify-center gap-4 sm:gap-6"
            >
              {isFinal ? (
                winners.map((w) => {
                  const tc = TEAM_COLORS[w.colorId] ?? TEAM_COLORS.marigold;
                  return (
                    <div key={w.teamId} className="flex flex-col items-center gap-1.5">
                      <div className={reducedMotion ? '' : 'stage-float'}>
                        <TeamAvatar
                          totemId={w.totemId}
                          colorId={w.colorId}
                          size="lg"
                          crown
                          className="[@media(max-height:519px)]:!h-12 [@media(max-height:519px)]:!w-12"
                        />
                      </div>
                      <span className="max-w-[140px] truncate text-xs font-extrabold text-[var(--stage-cream)] sm:text-sm">
                        {w.name}
                      </span>
                      <span
                        className="font-mono-tabular rounded-full border border-[var(--ink-primary)] px-2.5 py-0.5 text-[11px] font-extrabold shadow-[0_2px_0_#05060B]"
                        style={{ backgroundColor: tc.hex, color: tc.onColor }}
                      >
                        {w.score} pts
                      </span>
                    </div>
                  );
                })
              ) : (
                <div className="font-display flex h-16 w-16 items-center justify-center rounded-2xl border-[3px] border-dashed border-[var(--accent-gold)] bg-[var(--accent-gold)]/15 text-3xl font-extrabold text-[var(--accent-gold)]">
                  ?
                </div>
              )}
            </motion.div>

            <motion.div
              initial={reducedMotion ? false : { scaleY: 0.3, opacity: 0.5 }}
              animate={
                isFinal
                  ? { scaleY: 1, opacity: 1 }
                  : { scaleY: podiumBeat === 3 ? 0.55 : 0.35, opacity: 0.7 }
              }
              transition={{ type: 'spring', stiffness: 320, damping: 24 }}
              style={{
                transformOrigin: 'bottom center',
                background: 'linear-gradient(180deg, #FFD447 0%, #F59E0B 100%)',
                boxShadow:
                  'inset 0 3px 0 rgba(255,255,255,0.45), 0 6px 0 #78350F',
              }}
              className="flex h-[96px] w-full items-center justify-center rounded-t-[24px] border-[3px] border-b-0 border-[var(--ink-primary)] sm:h-[130px] [@media(max-height:519px)]:h-[58px]"
            >
              <span className="font-display text-2xl font-extrabold tracking-wide text-[var(--ink-primary)] sm:text-3xl">
                #1 CO-CHAMPS
              </span>
            </motion.div>
          </div>
        ) : (
          <div className="flex w-full items-end justify-center gap-2 sm:gap-4">
            {/* 2nd Place (Silver - Left) */}
            {showSecond && (
              <PodiumRiser
                standing={secondPlace}
                place={2}
                revealed={podiumBeat >= 2}
                reducedMotion={reducedMotion}
              />
            )}

            {/* 1st Place (Gold - Center Tallest) */}
            <PodiumRiser
              standing={winners[0] ?? null}
              place={1}
              revealed={isFinal}
              suspense={podiumBeat === 3}
              reducedMotion={reducedMotion}
              tall
            />

            {/* 3rd Place (Bronze - Right) */}
            {showThird && (
              <PodiumRiser
                standing={thirdPlace}
                place={3}
                revealed={podiumBeat >= 1}
                reducedMotion={reducedMotion}
              />
            )}
          </div>
        )}

        {/* Ground Stage Ledge */}
        <div
          aria-hidden="true"
          className="h-3 w-full max-w-2xl rounded-full border-2 border-[var(--ink-primary)] bg-[var(--stage-theater-soft)] shadow-[0_4px_0_#05060B]"
        />
      </div>

      {/* Bottom Stats & Actions */}
      <AnimatePresence>
        {isFinal && (
          <motion.footer
            initial={reducedMotion ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="relative z-10 mx-auto flex w-full max-w-2xl shrink-0 flex-col items-center gap-2.5 pt-2 pb-3 sm:gap-3"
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
                className="[@media(max-height:519px)]:!min-h-[46px] [@media(max-height:519px)]:!py-2 [@media(max-height:519px)]:!text-sm"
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
                className="[@media(max-height:519px)]:!min-h-[46px] [@media(max-height:519px)]:!py-2 [@media(max-height:519px)]:!text-sm"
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
