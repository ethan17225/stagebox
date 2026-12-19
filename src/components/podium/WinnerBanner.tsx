import { motion } from 'motion/react';
import { Crown, Sparkles } from 'lucide-react';
import { TEAM_COLORS, TOTEM_META, type TeamStanding } from '@/types/game';

export interface WinnerBannerProps {
  winners: TeamStanding[];
  isCoChampions: boolean;
  reducedMotion?: boolean;
}

export function WinnerBanner({
  winners,
  isCoChampions,
  reducedMotion = false,
}: WinnerBannerProps) {
  if (winners.length === 0) return null;
  const topScore = winners[0].score;

  return (
    <motion.div
      initial={reducedMotion ? false : { opacity: 0, y: -24, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 360, damping: 24 }}
      className="flex flex-col items-center gap-2 text-center"
      data-testid="winner-banner"
    >
      <span className="tactile-pill border-[var(--ink-primary)] bg-[var(--accent-gold)] px-4 py-1 text-xs font-extrabold uppercase tracking-wider text-[var(--ink-primary)] shadow-[0_4px_0_#0B0C12]">
        <Crown size={15} strokeWidth={2.75} aria-hidden="true" />
        {isCoChampions ? 'Co-Champions!' : 'Grand Champion!'}
        <Sparkles size={14} strokeWidth={2.75} aria-hidden="true" />
      </span>

      <h1 className="font-display text-4xl font-extrabold leading-tight tracking-tight text-[var(--stage-cream)] drop-shadow-[0_4px_0_rgba(0,0,0,0.75)] sm:text-6xl">
        {isCoChampions
          ? winners.map((w) => w.name).join(' & ')
          : winners[0].name}
      </h1>

      <div className="flex flex-wrap items-center justify-center gap-2">
        {winners.map((w) => {
          const color = TEAM_COLORS[w.colorId] ?? TEAM_COLORS.marigold;
          const totem = TOTEM_META[w.totemId];
          return (
            <span
              key={w.teamId}
              className="tactile-pill px-3.5 py-1 text-sm font-extrabold shadow-[0_3px_0_#0B0C12]"
              style={{ backgroundColor: color.hex, color: color.onColor }}
            >
              {w.name} • {totem.label}
            </span>
          );
        })}
        <span className="font-mono-tabular tactile-pill bg-[var(--stage-cream)] px-3.5 py-1 text-sm font-extrabold text-[var(--ink-primary)] shadow-[0_3px_0_#0B0C12]">
          {topScore} pts
        </span>
      </div>
    </motion.div>
  );
}
