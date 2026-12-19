import { useCallback, useMemo, useRef, useState } from 'react';
import { audioEngine } from '@/engine/audioEngine';
import { haptics } from '@/engine/haptics';
import { TeamMascot2D } from '@/stage/TeamMascot2D';
import { triggerMascotPop } from '@/stage/stageSignals';
import { TEAM_COLORS, type Team } from '@/types/game';

export interface HubStage2DProps {
  teams: Team[];
  activeTeamId?: string | null;
  isRecap?: boolean;
  isMobile?: boolean;
  reducedMotion?: boolean;
}

const MAX_HUB_TEAMS = 8;

interface MascotSlot {
  leftPct: number;
  bottomPct: number;
  scale: number;
  zIndex: number;
}

function getSlots(
  count: number,
  isRecap: boolean,
  activeIdx: number,
  isMobile: boolean
): MascotSlot[] {
  if (count <= 0) return [];
  if (count === 1) {
    return [{ leftPct: 50, bottomPct: isMobile ? 22 : 28, scale: 1.15, zIndex: 10 }];
  }

  return Array.from({ length: count }, (_, idx) => {
    if (isRecap && activeIdx === idx) {
      return { leftPct: 50, bottomPct: isMobile ? 20 : 28, scale: 1.18, zIndex: 20 };
    }

    if (count === 2) {
      return {
        leftPct: idx === 0 ? 31 : 69,
        bottomPct: isMobile ? 24 : 30,
        scale: isRecap ? 0.8 : 1.04,
        zIndex: 10 + idx,
      };
    }

    if (count <= 4) {
      const t = idx / (count - 1);
      const x = 18 + t * 64;
      const arch = Math.sin(t * Math.PI) * 14;
      return {
        leftPct: x,
        bottomPct: (isMobile ? 20 : 26) + (count === 3 ? arch : idx === 1 || idx === 2 ? 12 : 0),
        scale: isRecap ? 0.72 : 0.9,
        zIndex: 10 + (count - Math.abs(idx - (count - 1) / 2)),
      };
    }

    // 5–8 teams: playful staggered two-row parade
    const backRowCount = Math.ceil(count / 2);
    const inBack = idx < backRowCount;
    const rowIdx = inBack ? idx : idx - backRowCount;
    const rowTotal = inBack ? backRowCount : count - backRowCount;
    const t = rowTotal <= 1 ? 0.5 : rowIdx / (rowTotal - 1);
    const spread = inBack ? 68 : 60;
    const leftPct = 50 - spread / 2 + t * spread;
    return {
      leftPct,
      bottomPct: inBack ? (isMobile ? 38 : 44) : isMobile ? 16 : 22,
      scale: isRecap ? 0.62 : count >= 7 ? 0.68 : 0.76,
      zIndex: inBack ? 6 + rowIdx : 14 + rowIdx,
    };
  });
}

export function HubStage2D({
  teams,
  activeTeamId = null,
  isRecap = false,
  isMobile = false,
  reducedMotion = false,
}: HubStage2DProps) {
  const [bouncingIds, setBouncingIds] = useState<Record<string, number>>({});
  const timersRef = useRef<Record<string, number>>({});

  const visibleTeams = useMemo(() => teams.slice(0, MAX_HUB_TEAMS), [teams]);
  const activeIdx = useMemo(
    () => (activeTeamId ? visibleTeams.findIndex((t) => t.id === activeTeamId) : -1),
    [visibleTeams, activeTeamId]
  );

  const slots = useMemo(
    () => getSlots(visibleTeams.length, isRecap, activeIdx, isMobile),
    [visibleTeams.length, isRecap, activeIdx, isMobile]
  );

  const handleMascotTap = useCallback(
    (team: Team, e: React.MouseEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      const rect = e.currentTarget.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height * 0.42;
      const hex = TEAM_COLORS[team.colorId]?.hex ?? '#FFB800';

      audioEngine.unlock();
      audioEngine.playUiTap();
      haptics.tap();
      triggerMascotPop(cx, cy, hex);

      setBouncingIds((prev) => ({ ...prev, [team.id]: (prev[team.id] ?? 0) + 1 }));
      const prevTimer = timersRef.current[team.id];
      if (prevTimer) window.clearTimeout(prevTimer);
      timersRef.current[team.id] = window.setTimeout(() => {
        setBouncingIds((prev) => {
          const next = { ...prev };
          delete next[team.id];
          return next;
        });
      }, 480);
    },
    []
  );

  const baseMascotSize = isMobile ? 76 : 112;

  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      style={{
        background:
          'radial-gradient(circle at 72% 35%, #FFFFFF 0%, #FBF7EE 54%, #F1E8D6 100%)',
      }}
    >
      {/* Subtle halftone studio dots */}
      <div aria-hidden="true" className="studio-dots absolute inset-0 opacity-85" />

      {/* Slow rotating comic sunburst behind the showcase stage */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute ${
          isMobile
            ? 'left-1/2 top-[22dvh] h-[140vw] w-[140vw] -translate-x-1/2 -translate-y-1/2'
            : 'left-[77%] top-[48%] h-[110vh] w-[110vh] -translate-x-1/2 -translate-y-1/2'
        }`}
        style={{ opacity: 0.42 }}
      >
        <div
          className={`h-full w-full rounded-full ${!reducedMotion ? 'stagebox-sunburst-spin' : ''}`}
          style={{
            background:
              'repeating-conic-gradient(from 0deg, rgba(255,184,0,0.22) 0deg 14deg, transparent 14deg 28deg)',
            maskImage: 'radial-gradient(circle, black 10%, transparent 66%)',
            WebkitMaskImage: 'radial-gradient(circle, black 10%, transparent 66%)',
          }}
        />
      </div>

      {/* Decorative floating tabletop confetti shapes */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-75"
        viewBox="0 0 1000 700"
        preserveAspectRatio="xMidYMid slice"
      >
        <circle cx="885" cy="115" r="14" fill="#FFB800" stroke="#1B1A24" strokeWidth="3.5" />
        <rect x="615" y="130" width="22" height="22" rx="5" transform="rotate(18 626 141)" fill="#FF5A5F" stroke="#1B1A24" strokeWidth="3.5" />
        <polygon points="915,310 932,340 898,340" fill="#2E6BFF" stroke="#1B1A24" strokeWidth="3.5" strokeLinejoin="round" />
        <circle cx="645" cy="545" r="10" fill="#12B76A" stroke="#1B1A24" strokeWidth="3" />
        <rect x="920" y="520" width="18" height="18" rx="4" transform="rotate(-22 929 529)" fill="#FF9F1C" stroke="#1B1A24" strokeWidth="3" />
      </svg>

      {/* Open Showcase Window (Right 45% on desktop, Top ~36% on mobile) */}
      <div
        className={
          isMobile
            ? 'pointer-events-none fixed inset-x-0 top-12 h-[36dvh]'
            : 'pointer-events-none fixed inset-y-0 left-[55%] w-[45%]'
        }
      >
        <div className="relative mx-auto h-full w-full max-w-[600px]">
          {/* Chunky illustrated 2D arcade stage disc/turntable */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-[6%] bottom-[12%] h-[112px] sm:bottom-[15%] sm:h-[155px]"
          >
            {/* Stage floor drop shadow */}
            <div
              className="absolute inset-x-[4%] bottom-0 h-[56%] rounded-[50%] bg-[#1B1A24]/18"
              style={{ transform: 'translateY(10px)' }}
            />
            {/* Stage side rim band (extruded comic depth) */}
            <div className="absolute inset-x-0 bottom-[10%] h-[58%] rounded-[50%] border-[3.5px] border-[var(--ink-primary)] bg-[#1B1A24]" />
            {/* Gold accent trim */}
            <div className="absolute inset-x-[1.5%] bottom-[18%] h-[56%] rounded-[50%] border-[3px] border-[var(--ink-primary)] bg-[#FFB800]" />
            {/* Cream top deck */}
            <div
              className="absolute inset-x-[2.5%] bottom-[26%] h-[56%] rounded-[50%] border-[3.5px] border-[var(--ink-primary)]"
              style={{
                background: 'radial-gradient(ellipse at 50% 40%, #FFFFFF 0%, #F4ECDC 75%, #EADEC8 100%)',
              }}
            />
          </div>

          {/* Interactive 2D Team Mascot Parade */}
          {visibleTeams.map((team, idx) => {
            const slot = slots[idx];
            if (!slot) return null;
            const color = TEAM_COLORS[team.colorId] ?? TEAM_COLORS.vermilion;
            const isHighlighted = isRecap && activeTeamId === team.id;
            const boingSeq = bouncingIds[team.id] ?? 0;
            const size = Math.round(baseMascotSize * slot.scale);

            return (
              <button
                key={team.id}
                type="button"
                data-testid="hub-mascot"
                data-team-id={team.id}
                aria-label={`Cheer ${team.name}`}
                onClick={(e) => handleMascotTap(team, e)}
                className="pointer-events-auto absolute flex -translate-x-1/2 cursor-pointer flex-col items-center gap-0.5 bg-transparent p-0 focus-visible:outline-none"
                style={{
                  left: `${slot.leftPct}%`,
                  bottom: `${slot.bottomPct}%`,
                  zIndex: slot.zIndex,
                }}
              >
                {isHighlighted && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute left-1/2 top-1/2 h-[145%] w-[145%] -translate-x-1/2 -translate-y-1/2 rounded-full"
                    style={{
                      background: `radial-gradient(circle, ${color.hex}44 0%, transparent 68%)`,
                    }}
                  />
                )}

                <span
                  key={boingSeq > 0 ? `boing-${boingSeq}` : 'idle'}
                  className={
                    boingSeq > 0 && !reducedMotion
                      ? 'stagebox-mascot-boing'
                      : !reducedMotion
                        ? 'stagebox-mascot-bob'
                        : undefined
                  }
                  style={{
                    animationDelay: boingSeq > 0 ? '0s' : `${idx * -0.45}s`,
                  }}
                >
                  <TeamMascot2D
                    totemId={team.totemId}
                    colorId={team.colorId}
                    size={size}
                    mood={isHighlighted ? 'celebrate' : boingSeq > 0 ? 'hyped' : 'idle'}
                    reducedMotion={reducedMotion}
                  />
                </span>

                {/* Contact shadow */}
                <span
                  aria-hidden="true"
                  className="-mt-1.5 h-2.5 rounded-full bg-[#1B1A24]/25"
                  style={{ width: `${Math.round(size * 0.62)}px` }}
                />

                {/* Compact name pill */}
                <span
                  className="mt-1 max-w-[110px] truncate rounded-full border-[2px] border-[var(--ink-primary)] px-2 py-0.5 text-[10px] font-extrabold leading-none shadow-[0_2px_0_var(--ink-shadow)] sm:text-[11px]"
                  style={{ backgroundColor: color.hex, color: color.onColor }}
                >
                  {team.name}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
