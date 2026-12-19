import { Flame, Sparkles, Zap } from 'lucide-react';
import type { RoundSummary } from '@/types/game';

export interface MatchStatsCardProps {
  roundsHistory: RoundSummary[];
}

export function MatchStatsCard({ roundsHistory }: MatchStatsCardProps) {
  const longestStreak = roundsHistory.reduce(
    (best, r) => Math.max(best, r.maxStreak),
    0
  );
  const bestRound = roundsHistory.reduce(
    (best, r) => Math.max(best, r.totalPoints),
    0
  );
  const totalWordsGuessed = roundsHistory.reduce(
    (sum, r) => sum + r.correctCount,
    0
  );

  const stats = [
    {
      label: 'Longest Streak',
      value: `${longestStreak}`,
      icon: Flame,
      bg: 'var(--action-pass-tint)',
      fg: 'var(--action-pass-shadow)',
    },
    {
      label: 'Best Round',
      value: `+${bestRound}`,
      icon: Zap,
      bg: 'var(--accent-gold-tint)',
      fg: 'var(--accent-gold-shadow)',
    },
    {
      label: 'Words Guessed',
      value: `${totalWordsGuessed}`,
      icon: Sparkles,
      bg: 'var(--action-correct-tint)',
      fg: 'var(--action-correct-shadow)',
    },
  ];

  return (
    <div
      className="grid w-full max-w-2xl grid-cols-3 gap-2 sm:gap-3"
      data-testid="match-stats-card"
    >
      {stats.map(({ label, value, icon: Icon, bg, fg }) => (
        <div
          key={label}
          className="flex flex-col items-center gap-0.5 rounded-2xl border-[2.5px] border-[var(--ink-primary)] bg-[var(--surface-card)]/96 px-2 py-2 text-center shadow-[0_4px_0_#05060B] sm:px-3 sm:py-2.5 [@media(max-height:519px)]:flex-row [@media(max-height:519px)]:justify-center [@media(max-height:519px)]:gap-2 [@media(max-height:519px)]:py-1.5"
        >
          <span
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[var(--ink-primary)]"
            style={{ backgroundColor: bg, color: fg }}
          >
            <Icon size={14} strokeWidth={2.75} aria-hidden="true" />
          </span>
          <span className="font-mono-tabular text-xl font-extrabold leading-tight text-[var(--ink-primary)] sm:text-2xl [@media(max-height:519px)]:text-base">
            {value}
          </span>
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--ink-muted)] sm:text-[11px] [@media(max-height:519px)]:hidden">
            {label}
          </span>
        </div>
      ))}
    </div>
  );
}
