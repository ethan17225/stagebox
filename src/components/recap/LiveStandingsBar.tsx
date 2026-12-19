import { Flame } from 'lucide-react';
import { TEAM_COLORS, type GameMode, type TeamStanding } from '@/types/game';

export interface LiveStandingsBarProps {
  standings: TeamStanding[];
  activeTeamId: string;
  mode: GameMode;
}

export function LiveStandingsBar({
  standings,
  activeTeamId,
  mode,
}: LiveStandingsBarProps) {
  return (
    <div className="flex flex-col gap-2">
      <h2 className="font-display px-1 text-lg font-extrabold text-[var(--ink-primary)]">
        Live Standings
      </h2>

      <ul className="flex flex-col gap-2" data-testid="live-standings-list">
        {standings.map((row) => {
          const color = TEAM_COLORS[row.colorId] ?? TEAM_COLORS.vermilion;
          const isCurrent = row.teamId === activeTeamId;

          return (
            <li
              key={row.teamId}
              className={`flex items-center justify-between gap-2 rounded-2xl border-[2.5px] px-3 py-2 transition-colors ${
                isCurrent
                  ? 'border-[var(--ink-primary)] bg-[var(--accent-gold-tint)] shadow-[0_4px_0_var(--ink-shadow)]'
                  : 'border-[var(--ink-primary)]/80 bg-[var(--surface-card)] shadow-[0_3px_0_rgba(27,26,36,0.14)]'
              }`}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="font-mono-tabular flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-[2px] border-[var(--ink-primary)] bg-[var(--surface-card)] text-xs font-extrabold text-[var(--ink-primary)]">
                  #{row.rank}
                </span>

                <span
                  className="h-3.5 w-3.5 shrink-0 rounded-full border-[2px] border-[var(--ink-primary)]"
                  style={{ backgroundColor: color.hex }}
                  aria-hidden="true"
                />

                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-extrabold text-[var(--ink-primary)]">
                      {row.name}
                    </span>
                    {isCurrent && (
                      <span className="rounded-full bg-[var(--ink-primary)] px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-[var(--stage-cream)]">
                        Just played
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-[11px] font-bold text-[var(--ink-muted)]">
                    {mode === 'ALPHA_CLUES' && row.currentLetter && (
                      <span>Next: {row.currentLetter}</span>
                    )}
                    {row.bestStreak >= 2 && (
                      <span className="inline-flex items-center gap-0.5 text-[var(--action-pass-shadow)]">
                        <Flame size={11} strokeWidth={2.75} aria-hidden="true" />
                        {row.bestStreak}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <span className="font-mono-tabular shrink-0 text-xl font-extrabold text-[var(--ink-primary)]">
                {row.score}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
