import { useEffect, useRef } from 'react';
import { TeamMascot2D } from '@/stage/TeamMascot2D';
import { curtainHoldProgressRef } from '@/stage/stageSignals';
import { TEAM_COLORS, type Team } from '@/types/game';

export interface CurtainStage2DProps {
  activeTeam: Team | null;
  isMobile?: boolean;
  reducedMotion?: boolean;
}

/**
 * Deep theater velvet stage with twin pleated 2D curtains that smoothly part
 * via rAF as `curtainHoldProgressRef.value` moves from 0 to 1.
 */
export function CurtainStage2D({
  activeTeam,
  isMobile = false,
  reducedMotion = false,
}: CurtainStage2DProps) {
  const leftRef = useRef<HTMLDivElement | null>(null);
  const rightRef = useRef<HTMLDivElement | null>(null);
  const poolRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let rafId = 0;
    let smoothOpen = curtainHoldProgressRef.value;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const target = Math.max(0, Math.min(1, curtainHoldProgressRef.value));
      smoothOpen += reducedMotion
        ? target - smoothOpen
        : (target - smoothOpen) * (1 - Math.exp(-10 * dt));

      const shiftPct = smoothOpen * 42;
      if (leftRef.current) {
        leftRef.current.style.transform = `translate3d(-${shiftPct.toFixed(2)}%, 0, 0)`;
      }
      if (rightRef.current) {
        rightRef.current.style.transform = `translate3d(${shiftPct.toFixed(2)}%, 0, 0)`;
      }
      if (poolRef.current) {
        poolRef.current.style.opacity = (0.38 + smoothOpen * 0.34).toFixed(2);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [reducedMotion]);

  const colorHex = activeTeam
    ? (TEAM_COLORS[activeTeam.colorId]?.hex ?? '#FFB800')
    : '#FFB800';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      style={{
        background:
          'radial-gradient(circle at 50% 42%, #2F2B47 0%, #1C1C2B 52%, #10111A 100%)',
      }}
    >
      {/* Warm center spotlight cone SVG */}
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full"
        viewBox="0 0 1000 800"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="curtain-spot-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFE8A3" stopOpacity="0.34" />
            <stop offset="65%" stopColor={colorHex} stopOpacity="0.16" />
            <stop offset="100%" stopColor={colorHex} stopOpacity="0" />
          </linearGradient>
        </defs>
        <polygon points="410,0 590,0 790,800 210,800" fill="url(#curtain-spot-grad)" />
      </svg>

      {/* Center floor spotlight glow pool */}
      <div
        ref={poolRef}
        className="absolute left-1/2 top-[56%] h-[110px] w-[280px] -translate-x-1/2 rounded-[50%] sm:h-[140px] sm:w-[400px]"
        style={{
          background: `radial-gradient(ellipse at center, ${colorHex}88 0%, ${colorHex}22 52%, transparent 74%)`,
          opacity: 0.42,
        }}
      />

      {/* Upcoming team's spotlighted bouncing 2D mascot */}
      {activeTeam && (
        <div className="absolute left-1/2 top-[51%] flex -translate-x-1/2 -translate-y-1/2 flex-col items-center">
          <div
            className={!reducedMotion ? 'stagebox-mascot-bob' : undefined}
          >
            <TeamMascot2D
              totemId={activeTeam.totemId}
              colorId={activeTeam.colorId}
              size={isMobile ? 132 : 176}
              mood="spotlight"
              reducedMotion={reducedMotion}
            />
          </div>
          <div className="-mt-2 h-4 w-28 rounded-[50%] bg-black/45 sm:w-36" />
        </div>
      )}

      {/* Left scalloped velvet stage curtain */}
      <div
        ref={leftRef}
        className="pointer-events-none absolute inset-y-0 left-0 w-[52%] will-change-transform"
        style={{
          background:
            'repeating-linear-gradient(90deg, #54162F 0px, #6D1D3E 22px, #3E1023 48px, #5E1936 74px)',
          borderRight: '5px solid #1B1A24',
          boxShadow: 'inset -18px 0 36px rgba(0,0,0,0.42)',
        }}
      >
        <div
          className="absolute inset-y-0 right-2 w-2.5 bg-[#FFB800]/80"
          style={{ borderLeft: '2px solid #1B1A24', borderRight: '2px solid #1B1A24' }}
        />
      </div>

      {/* Right scalloped velvet stage curtain */}
      <div
        ref={rightRef}
        className="pointer-events-none absolute inset-y-0 right-0 w-[52%] will-change-transform"
        style={{
          background:
            'repeating-linear-gradient(90deg, #5E1936 0px, #3E1023 26px, #6D1D3E 52px, #54162F 74px)',
          borderLeft: '5px solid #1B1A24',
          boxShadow: 'inset 18px 0 36px rgba(0,0,0,0.42)',
        }}
      >
        <div
          className="absolute inset-y-0 left-2 w-2.5 bg-[#FFB800]/80"
          style={{ borderLeft: '2px solid #1B1A24', borderRight: '2px solid #1B1A24' }}
        />
      </div>

      {/* Gold-trimmed top stage valance bar */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-5 border-b-[3.5px] border-[#1B1A24]"
        style={{
          background: 'linear-gradient(90deg, #2A1624 0%, #4A1C35 50%, #2A1624 100%)',
          boxShadow: '0 4px 0 #FFB800',
        }}
      />
    </div>
  );
}
