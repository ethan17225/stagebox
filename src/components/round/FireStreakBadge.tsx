import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { getFireStreakSpec } from './fireStreakConfig';

export interface FireStreakBadgeProps {
  streak: number;
  isLandscape?: boolean;
  reducedMotion?: boolean;
}

/**
 * Tactile escalating fire streak emblem anchored over the top rim of the word card.
 * Grows bigger, brighter, hotter, and more animated as streak climbs across tiers 1–4.
 */
export function FireStreakBadge({
  streak,
  isLandscape = false,
  reducedMotion = false,
}: FireStreakBadgeProps) {
  const spec = getFireStreakSpec(streak);
  const [callout, setCallout] = useState<{ text: string; key: number } | null>(null);

  useEffect(() => {
    if (!spec.milestoneCallout) {
      return;
    }
    setCallout({ text: spec.milestoneCallout, key: streak });
    const id = window.setTimeout(() => {
      setCallout((prev) => (prev?.key === streak ? null : prev));
    }, 900);
    return () => window.clearTimeout(id);
  }, [streak, spec.milestoneCallout]);

  if (!spec.active) return null;

  const landscapeFactor = isLandscape ? 0.82 : 1;
  const effectiveScale = Number((spec.badgeScale * landscapeFactor).toFixed(3));
  const flameH = Math.round(spec.flameHeightPx * (isLandscape ? 0.85 : 1));
  const flameW = Math.round(flameH * 0.82);
  const coreOpacity = spec.tier >= 4 ? 1 : spec.tier === 3 ? 0.92 : spec.tier === 2 ? 0.78 : 0.6;
  const brightnessFilter =
    spec.tier >= 2
      ? `brightness(${spec.brightness.toFixed(2)}) drop-shadow(0 0 ${Math.round(spec.glowPx * 0.45)}px ${spec.palette.glow})`
      : `brightness(${spec.brightness.toFixed(2)})`;

  return (
    <div
      className={`pointer-events-none absolute left-1/2 z-30 flex -translate-x-1/2 flex-col items-center ${
        isLandscape ? '-top-5' : '-top-6 sm:-top-8'
      }`}
    >
      {/* Transient milestone burst callout floating above the scaled badge */}
      {callout && (
        <motion.span
          key={`callout-${callout.key}`}
          initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 8, scale: 0.72 }}
          animate={reducedMotion ? { opacity: 1 } : { opacity: 1, y: -12, scale: 1.04 }}
          transition={{ type: 'spring', stiffness: 460, damping: 22 }}
          className="font-display absolute bottom-full z-40 mb-3 whitespace-nowrap rounded-full border-[2px] border-[var(--ink-primary)] bg-[var(--stage-cream)] px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-[var(--ink-primary)] shadow-[0_3px_0_var(--ink-shadow)] sm:mb-4 sm:text-xs"
          style={{
            boxShadow: `0 3px 0 ${spec.palette.shadow}, 0 0 18px ${spec.palette.glowOuter}`,
          }}
          data-testid="fire-streak-callout"
        >
          {callout.text}
        </motion.span>
      )}

      {/* Main escalating flame pill */}
      <div
        data-testid="fire-streak-badge"
        data-streak={streak}
        data-streak-tier={spec.tier}
        data-streak-scale={effectiveScale.toFixed(2)}
        className="relative flex items-center justify-center rounded-full"
        style={{
          transform: `scale(${effectiveScale})`,
          transformOrigin: '50% 80%',
          transition: reducedMotion
            ? 'none'
            : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        {/* One-shot shockwave ring on every streak increment */}
        {!reducedMotion && (
          <span
            key={`wave-${streak}`}
            aria-hidden="true"
            className="fire-shockwave-ring"
            style={{ color: spec.palette.mid }}
          />
        )}

        {/* Radiant glow halo behind badge */}
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute -inset-2 rounded-full ${
            spec.tier >= 2 && !reducedMotion ? 'fire-card-aura' : ''
          }`}
          style={{
            background: `radial-gradient(ellipse at center, ${spec.palette.glow} 0%, ${spec.palette.glowOuter} 48%, transparent 74%)`,
            opacity: 0.55 + spec.intensity * 0.45,
          }}
        />

        <motion.div
          key={`pop-${streak}`}
          initial={reducedMotion ? false : { scale: 0.78, y: 4 }}
          animate={{ scale: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 520, damping: 20 }}
          className="relative flex items-center gap-1.5 rounded-full border-[2.5px] px-3 py-1 font-display font-extrabold leading-none sm:px-3.5 sm:py-1.5"
          style={{
            background: spec.palette.badgeBg,
            color: spec.palette.badgeFg,
            borderColor: spec.palette.border,
            boxShadow: `0 4px 0 ${spec.palette.shadow}, 0 0 ${spec.glowPx}px ${spec.palette.glow}, 0 0 ${Math.round(spec.glowPx * 1.5)}px ${spec.palette.glowOuter}`,
            filter: brightnessFilter,
          }}
          aria-label={`Fire streak ${streak}${spec.label ? `, ${spec.label}` : ''}`}
        >
          {/* Multi-layer animated SVG flame */}
          <svg
            width={flameW}
            height={flameH}
            viewBox="0 0 32 40"
            className="-my-2 -ml-1 shrink-0 overflow-visible"
            aria-hidden="true"
          >
            {/* Outer flame tongue */}
            <path
              className="fire-flame-outer"
              d="M16 1C18.5 8 27 12.5 27.5 23C28 31.5 22.8 38 16 38C9.2 38 4 31.5 4.5 23C5 15 11.2 12.8 11.2 7.5C13.3 9.2 14.3 10.6 15.2 12.4C14.8 8.3 15.2 4.3 16 1Z"
              fill={spec.palette.outer}
              stroke="#1B1A24"
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
            {/* Mid hot flame tongue */}
            <path
              className="fire-flame-mid"
              d="M16.2 10.5C18.2 15.2 23.2 18.6 23.2 25.4C23.2 31.2 19.9 35.4 16 35.4C12.1 35.4 8.8 31.2 8.8 25.4C8.8 20.6 11.8 17.5 13 14.2C14.2 15.5 14.9 16.5 15.5 17.6C15.5 15.1 15.8 12.6 16.2 10.5Z"
              fill={spec.palette.mid}
            />
            {/* Inner incandescent core */}
            <path
              className="fire-flame-core"
              d="M16 20.5C17.6 23.4 19.8 25.8 19.8 29.2C19.8 32.3 18.1 34.4 16 34.4C13.9 34.4 12.2 32.3 12.2 29.2C12.2 25.8 14.4 23.4 16 20.5Z"
              fill={spec.palette.core}
              opacity={coreOpacity}
            />
          </svg>

          <span className="font-mono-tabular text-base font-extrabold tracking-tight sm:text-lg">
            {streak}
          </span>

          {spec.label && (
            <span className="whitespace-nowrap text-[11px] font-extrabold uppercase tracking-wider sm:text-xs">
              {spec.label}
            </span>
          )}
        </motion.div>
      </div>
    </div>
  );
}
