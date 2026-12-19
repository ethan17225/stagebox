import { useEffect, useRef, useState } from 'react';
import { TeamMascot2D } from '@/stage/TeamMascot2D';
import {
  cardGestureRef,
  roundBurstRef,
  stageTimerRef,
} from '@/stage/stageSignals';
import type { GameMode, Team } from '@/types/game';

export interface RoundStage2DProps {
  mode: GameMode;
  activeTeam: Team | null;
  activeLetter?: string;
  streak: number;
  isMobile?: boolean;
  reducedMotion?: boolean;
}

/**
 * Clean, high-legibility 2D arcade arena behind the active word card:
 * mode-tinted sunburst backdrop, 60fps top timer progress bar, reactive
 * swipe-direction wash, Alpha watermark letter, and cheering desktop corner mascot.
 */
export function RoundStage2D({
  mode,
  activeTeam,
  activeLetter = 'A',
  streak,
  isMobile = false,
  reducedMotion = false,
}: RoundStage2DProps) {
  const timerBarRef = useRef<HTMLDivElement | null>(null);
  const dragWashRef = useRef<HTMLDivElement | null>(null);
  const [cheerSeq, setCheerSeq] = useState(0);

  useEffect(() => {
    let rafId = 0;
    let lastBurstSeq = roundBurstRef.seq;

    const tick = () => {
      // 60fps top arcade timer bar
      const bar = timerBarRef.current;
      if (bar) {
        const p = Math.max(0, Math.min(1, stageTimerRef.progress));
        bar.style.transform = `scaleX(${p.toFixed(4)})`;
        if (stageTimerRef.isCritical) {
          bar.style.backgroundColor = '#F04438';
        } else if (stageTimerRef.isUrgent) {
          bar.style.backgroundColor = '#FF7A00';
        } else if (p < 0.4) {
          bar.style.backgroundColor = '#FFB800';
        } else {
          bar.style.backgroundColor = '#12B76A';
        }
      }

      // Subtle directional drag tint behind the card
      const wash = dragWashRef.current;
      if (wash) {
        const dp = cardGestureRef.dragProgress;
        if (Math.abs(dp) > 0.04) {
          const alpha = Math.min(0.24, Math.abs(dp) * 0.24);
          wash.style.backgroundColor =
            dp > 0
              ? `rgba(18, 183, 106, ${alpha.toFixed(3)})`
              : `rgba(255, 159, 28, ${alpha.toFixed(3)})`;
        } else {
          wash.style.backgroundColor = 'transparent';
        }
      }

      // Corner mascot celebratory hop on CORRECT
      if (roundBurstRef.seq !== lastBurstSeq) {
        lastBurstSeq = roundBurstRef.seq;
        if (roundBurstRef.kind === 'CORRECT' || roundBurstRef.kind === 'ALPHA') {
          setCheerSeq((s) => s + 1);
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const isAlpha = mode === 'ALPHA_CLUES';
  const baseBg = isAlpha
    ? 'radial-gradient(circle at 50% 42%, #FFFFFF 0%, #F1F6FF 58%, #E1ECFF 100%)'
    : 'radial-gradient(circle at 50% 42%, #FFFFFF 0%, #FFF7F4 58%, #FFEAE5 100%)';
  const rayColor = isAlpha ? 'rgba(46,107,255,0.09)' : 'rgba(255,90,95,0.09)';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      style={{ background: baseBg }}
    >
      {/* Halftone studio dots */}
      <div className="studio-dots absolute inset-0 opacity-65" />

      {/* Subtle rotating comic sunburst rays */}
      <div
        className="pointer-events-none absolute left-1/2 top-1/2 h-[145vmax] w-[145vmax] -translate-x-1/2 -translate-y-1/2"
      >
        <div
          className={`h-full w-full rounded-full ${!reducedMotion ? 'stagebox-sunburst-spin' : ''}`}
          style={{
            background: `repeating-conic-gradient(from 0deg, ${rayColor} 0deg 12deg, transparent 12deg 24deg)`,
            animationDuration: streak >= 5 ? '18s' : '42s',
          }}
        />
      </div>

      {/* Alpha One-Word giant soft watermark letter */}
      {isAlpha && activeLetter && (
        <div
          key={activeLetter}
          className="font-display pointer-events-none fixed inset-0 flex items-center justify-center select-none font-extrabold leading-none text-[#2E6BFF]/[0.07]"
          style={{
            fontSize: 'clamp(14rem, 48vw, 34rem)',
          }}
        >
          {activeLetter}
        </div>
      )}

      {/* Reactive swipe-direction wash */}
      <div
        ref={dragWashRef}
        className="pointer-events-none fixed inset-0 transition-colors duration-75"
      />

      {/* Full-width 60fps arcade timer progress bar pinned to top viewport edge */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-30 h-2.5 border-b-[2px] border-[var(--ink-primary)] bg-[var(--ink-primary)]/12">
        <div
          ref={timerBarRef}
          className="h-full w-full origin-left will-change-transform"
          style={{
            backgroundColor: '#12B76A',
            transform: 'scaleX(1)',
          }}
        />
      </div>

      {/* Cheering mini team mascot in bottom-left corner on desktop */}
      {!isMobile && activeTeam && (
        <div className="pointer-events-none fixed bottom-5 left-6 z-0 hidden items-end gap-2 lg:flex">
          <div
            key={cheerSeq > 0 ? `cheer-${cheerSeq}` : 'idle'}
            className={
              cheerSeq > 0 && !reducedMotion
                ? 'stagebox-mascot-boing'
                : !reducedMotion
                  ? 'stagebox-mascot-bob'
                  : undefined
            }
          >
            <TeamMascot2D
              totemId={activeTeam.totemId}
              colorId={activeTeam.colorId}
              size={92}
              mood={streak >= 3 ? 'hyped' : cheerSeq > 0 ? 'celebrate' : 'idle'}
              reducedMotion={reducedMotion}
            />
          </div>
        </div>
      )}
    </div>
  );
}
