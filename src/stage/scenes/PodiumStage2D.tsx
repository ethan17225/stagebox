import { useEffect, useMemo, useRef } from 'react';
import { motion } from 'motion/react';
import { TeamMascot2D } from '@/stage/TeamMascot2D';
import { triggerConfettiBurst } from '@/stage/stageSignals';
import { TEAM_COLORS, type TeamStanding } from '@/types/game';

export interface PodiumStage2DProps {
  standings: TeamStanding[];
  podiumBeat: 0 | 1 | 2 | 3 | 4;
  isCoChampions: boolean;
  isMobile?: boolean;
  reducedMotion?: boolean;
}

function Trophy2D({ size = 84 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className="overflow-visible" aria-hidden="true">
      {/* Handles */}
      <path
        d="M27 28 C10 28 10 52 29 52"
        fill="none"
        stroke="#1B1A24"
        strokeWidth="9"
        strokeLinecap="round"
      />
      <path
        d="M27 28 C10 28 10 52 29 52"
        fill="none"
        stroke="#FFB800"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      <path
        d="M73 28 C90 28 90 52 71 52"
        fill="none"
        stroke="#1B1A24"
        strokeWidth="9"
        strokeLinecap="round"
      />
      <path
        d="M73 28 C90 28 90 52 71 52"
        fill="none"
        stroke="#FFB800"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      {/* Cup body */}
      <path
        d="M25 18 H75 V42 C75 60 63 68 50 68 C37 68 25 60 25 42 Z"
        fill="#FFB800"
        stroke="#1B1A24"
        strokeWidth="3.8"
        strokeLinejoin="round"
      />
      {/* Rim */}
      <rect x="21" y="14" width="58" height="9" rx="4.5" fill="#FFD447" stroke="#1B1A24" strokeWidth="3.4" />
      {/* Specular gleam */}
      <path d="M35 28 V46" stroke="#FFF6CC" strokeWidth="4.8" strokeLinecap="round" />
      {/* Center star emblem */}
      <path
        d="M50 32 L53.5 40 L62 41 L55.5 46.5 L57.5 55 L50 50.5 L42.5 55 L44.5 46.5 L38 41 L46.5 40 Z"
        fill="#FFF6CC"
        stroke="#1B1A24"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      {/* Stem & base */}
      <rect x="43" y="67" width="14" height="12" fill="#D98A00" stroke="#1B1A24" strokeWidth="3.4" />
      <rect x="30" y="78" width="40" height="10" rx="4" fill="#1B1A24" />
      <rect x="34" y="80" width="32" height="5" rx="2" fill="#FFB800" />
    </svg>
  );
}

/**
 * Dramatic Kahoot-style 2D illustrated game-show podium stage.
 * Fits cleanly in the middle window between PodiumOverlay's top banner & bottom actions.
 */
export function PodiumStage2D({
  standings,
  podiumBeat,
  isCoChampions,
  isMobile = false,
  reducedMotion = false,
}: PodiumStage2DProps) {
  const lastBeatRef = useRef<number>(-1);

  const { firstGroup, secondTeam, thirdTeam, showThird } = useMemo(() => {
    const sorted = [...standings].sort((a, b) => a.rank - b.rank || b.score - a.score);
    const winners = isCoChampions
      ? sorted.filter((s) => s.rank === 1)
      : sorted.length > 0
        ? [sorted[0]]
        : [];
    const remaining = sorted.filter((s) => !winners.some((w) => w.teamId === s.teamId));
    const second = remaining[0] ?? null;
    const third = remaining[1] ?? null;
    return {
      firstGroup: winners,
      secondTeam: second,
      thirdTeam: third,
      showThird: third !== null && standings.length >= 3,
    };
  }, [standings, isCoChampions]);

  useEffect(() => {
    if (podiumBeat === 4 && lastBeatRef.current !== 4) {
      triggerConfettiBurst();
    }
    lastBeatRef.current = podiumBeat;
  }, [podiumBeat]);

  const isBeat3 = podiumBeat === 3;
  const isFinal = podiumBeat === 4;
  const mascotSize1 = firstGroup.length >= 2 ? (isMobile ? 62 : 84) : isMobile ? 86 : 114;
  const mascotSize2 = isMobile ? 68 : 92;
  const mascotSize3 = isMobile ? 60 : 82;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      style={{
        background:
          isFinal
            ? 'radial-gradient(circle at 50% 42%, #322A4D 0%, #1C1C2B 58%, #10111A 100%)'
            : 'radial-gradient(circle at 50% 42%, #242438 0%, #161722 60%, #0D0E16 100%)',
      }}
    >
      {/* Golden victory sunburst rays on beat 4 */}
      {isFinal && (
        <div className="pointer-events-none absolute left-1/2 top-[44%] h-[130vmax] w-[130vmax] -translate-x-1/2 -translate-y-1/2 opacity-40">
          <div
            className={`h-full w-full rounded-full ${!reducedMotion ? 'stagebox-sunburst-spin' : ''}`}
            style={{
              background:
                'repeating-conic-gradient(from 0deg, rgba(255,184,0,0.28) 0deg 10deg, transparent 10deg 22deg)',
              maskImage: 'radial-gradient(circle, black 8%, transparent 56%)',
              WebkitMaskImage: 'radial-gradient(circle, black 8%, transparent 56%)',
              animationDuration: '30s',
            }}
          />
        </div>
      )}

      {/* Sweeping animated spotlight cones */}
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full"
        viewBox="0 0 1000 800"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="podium-spot-l" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={isFinal ? '#FFD447' : '#FBF7EE'} stopOpacity={isBeat3 ? '0.28' : isFinal ? '0.24' : '0.14'} />
            <stop offset="100%" stopColor={isFinal ? '#FFB800' : '#FBF7EE'} stopOpacity="0" />
          </linearGradient>
          <linearGradient id="podium-spot-r" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={isFinal ? '#FFE8A3' : '#7C9EFF'} stopOpacity={isBeat3 ? '0.26' : isFinal ? '0.22' : '0.12'} />
            <stop offset="100%" stopColor={isFinal ? '#FFB800' : '#7C9EFF'} stopOpacity="0" />
          </linearGradient>
        </defs>
        <g
          className={!reducedMotion ? 'stagebox-spotlight-sway-left' : undefined}
          style={{
            transformOrigin: '180px 0px',
            animationDuration: isBeat3 ? '0.95s' : '4.5s',
          }}
        >
          <polygon points="150,0 210,0 590,800 320,800" fill="url(#podium-spot-l)" />
        </g>
        <g
          className={!reducedMotion ? 'stagebox-spotlight-sway-right' : undefined}
          style={{
            transformOrigin: '820px 0px',
            animationDuration: isBeat3 ? '0.85s' : '5s',
          }}
        >
          <polygon points="790,0 850,0 680,800 410,800" fill="url(#podium-spot-r)" />
        </g>
      </svg>

      {/* Center Podium Stage Window */}
      <div className="pointer-events-none fixed inset-x-0 bottom-[21dvh] top-[20dvh] flex items-end justify-center px-3 sm:bottom-[23dvh] sm:top-[22dvh]">
        <div className="relative flex w-full max-w-[680px] items-end justify-center gap-2 sm:gap-4">
          {/* 2nd Place (Silver) */}
          {secondTeam && (
            <motion.div
              initial={reducedMotion ? false : { y: 180, opacity: 0 }}
              animate={{
                y: podiumBeat >= 2 ? 0 : 180,
                opacity: podiumBeat >= 2 ? 1 : 0,
              }}
              transition={{ type: 'spring', stiffness: 320, damping: 24 }}
              className="flex flex-1 max-w-[170px] flex-col items-center"
            >
              <div className={!reducedMotion && podiumBeat >= 2 ? 'stagebox-mascot-bob' : undefined}>
                <TeamMascot2D
                  totemId={secondTeam.totemId}
                  colorId={secondTeam.colorId}
                  size={mascotSize2}
                  mood="spotlight"
                  reducedMotion={reducedMotion}
                />
              </div>
              <div className="relative -mt-1 flex h-[86px] w-full flex-col items-center justify-center rounded-t-[18px] border-[3px] border-b-0 border-[var(--ink-primary)] bg-gradient-to-b from-[#F1F5F9] via-[#D5DCE6] to-[#AEB9C9] shadow-[inset_0_6px_0_rgba(255,255,255,0.7)] sm:h-[122px]">
                <span className="font-display text-4xl font-extrabold leading-none text-[#1B1A24] sm:text-5xl">
                  {secondTeam.rank === 2 && secondTeam.isTied ? '2=' : '2'}
                </span>
                <span className="mt-1 max-w-[90%] truncate rounded-full border-[2px] border-[var(--ink-primary)] px-2 py-0.5 text-[10px] font-extrabold leading-none" style={{ backgroundColor: TEAM_COLORS[secondTeam.colorId]?.hex ?? '#2E6BFF', color: TEAM_COLORS[secondTeam.colorId]?.onColor ?? '#FFF' }}>
                  {secondTeam.name}
                </span>
              </div>
            </motion.div>
          )}

          {/* 1st Place (Gold — widens for Co-Champions!) */}
          {firstGroup.length > 0 && (
            <motion.div
              initial={reducedMotion ? false : { y: 240, opacity: 0 }}
              animate={{
                y: isFinal ? 0 : 240,
                opacity: isFinal ? 1 : 0,
              }}
              transition={{ type: 'spring', stiffness: 360, damping: 20 }}
              className={`relative flex flex-col items-center ${
                firstGroup.length >= 2 ? 'flex-[1.55] max-w-[290px]' : 'flex-[1.15] max-w-[200px]'
              }`}
            >
              {/* Descending golden Trophy2D */}
              <motion.div
                initial={reducedMotion ? false : { y: -120, scale: 0.7, opacity: 0 }}
                animate={{
                  y: isFinal ? 0 : -120,
                  scale: isFinal ? 1 : 0.7,
                  opacity: isFinal ? 1 : 0,
                }}
                transition={{ type: 'spring', stiffness: 280, damping: 18, delay: isFinal ? 0.12 : 0 }}
                className="-mb-2 drop-shadow-[0_0_24px_rgba(255,184,0,0.65)]"
              >
                <Trophy2D size={isMobile ? 54 : 74} />
              </motion.div>

              <div className="flex items-end justify-center gap-1">
                {firstGroup.map((winner, idx) => (
                  <div
                    key={winner.teamId}
                    className={!reducedMotion && isFinal ? 'stagebox-mascot-bob' : undefined}
                    style={{ animationDelay: `${idx * -0.4}s` }}
                  >
                    <TeamMascot2D
                      totemId={winner.totemId}
                      colorId={winner.colorId}
                      size={mascotSize1}
                      mood="celebrate"
                      reducedMotion={reducedMotion}
                    />
                  </div>
                ))}
              </div>

              <div className="relative -mt-1 flex h-[126px] w-full flex-col items-center justify-center rounded-t-[20px] border-[3.5px] border-b-0 border-[var(--ink-primary)] bg-gradient-to-b from-[#FFE680] via-[#FFB800] to-[#D98200] shadow-[inset_0_7px_0_rgba(255,248,220,0.75)] sm:h-[172px]">
                <span className="font-display text-5xl font-extrabold leading-none text-[#1B1A24] sm:text-6xl">
                  1
                </span>
                <div className="mt-1 flex max-w-[94%] flex-wrap justify-center gap-1">
                  {firstGroup.map((w) => (
                    <span
                      key={w.teamId}
                      className="max-w-[115px] truncate rounded-full border-[2px] border-[var(--ink-primary)] px-2 py-0.5 text-[10px] font-extrabold leading-none"
                      style={{
                        backgroundColor: TEAM_COLORS[w.colorId]?.hex ?? '#F04438',
                        color: TEAM_COLORS[w.colorId]?.onColor ?? '#FFF',
                      }}
                    >
                      {w.name}
                    </span>
                  ))}
                </div>
              </div>
            </motion.div>
          )}

          {/* 3rd Place (Bronze — hidden cleanly on 2-team matches) */}
          {showThird && thirdTeam && (
            <motion.div
              initial={reducedMotion ? false : { y: 160, opacity: 0 }}
              animate={{
                y: podiumBeat >= 1 ? 0 : 160,
                opacity: podiumBeat >= 1 ? 1 : 0,
              }}
              transition={{ type: 'spring', stiffness: 320, damping: 24 }}
              className="flex flex-1 max-w-[160px] flex-col items-center"
            >
              <div className={!reducedMotion && podiumBeat >= 1 ? 'stagebox-mascot-bob' : undefined}>
                <TeamMascot2D
                  totemId={thirdTeam.totemId}
                  colorId={thirdTeam.colorId}
                  size={mascotSize3}
                  mood="idle"
                  reducedMotion={reducedMotion}
                />
              </div>
              <div className="relative -mt-1 flex h-[64px] w-full flex-col items-center justify-center rounded-t-[18px] border-[3px] border-b-0 border-[var(--ink-primary)] bg-gradient-to-b from-[#E7A26B] via-[#CD7F32] to-[#985216] shadow-[inset_0_5px_0_rgba(255,220,185,0.5)] sm:h-[94px]">
                <span className="font-display text-3xl font-extrabold leading-none text-[#1B1A24] sm:text-4xl">
                  {thirdTeam.rank === 2 ? '2=' : '3'}
                </span>
                <span className="mt-0.5 max-w-[90%] truncate rounded-full border-[2px] border-[var(--ink-primary)] px-2 py-0.5 text-[10px] font-extrabold leading-none" style={{ backgroundColor: TEAM_COLORS[thirdTeam.colorId]?.hex ?? '#10B981', color: TEAM_COLORS[thirdTeam.colorId]?.onColor ?? '#1B1A24' }}>
                  {thirdTeam.name}
                </span>
              </div>
            </motion.div>
          )}

          {/* Stage floor baseline */}
          <div className="pointer-events-none absolute inset-x-[-2%] bottom-0 h-2.5 rounded-full border-[2.5px] border-[var(--ink-primary)] bg-[#232536]" />
        </div>
      </div>
    </div>
  );
}
