import { Flame } from 'lucide-react';
import { TeamAvatar } from '@/components/ui/TeamAvatar';
import { TEAM_COLORS, type GameMode, type TeamStanding } from '@/types/game';

export interface LiveStandingsBarProps {
  standings: TeamStanding[];
  activeTeamId: string;
  mode: GameMode;
}

const RANK_BADGE: Record<number, { bg: string; fg: string }> = {
  1: { bg: '#FFBE0B', fg: '#15141F' },
  2: { bg: '#E5E7EB', fg: '#15141F' },
  3: { bg: '#D98A4E', fg: '#15141F' },
};

export function LiveStandingsBar({
  standings,
  activeTeamId,
  mode,
}: LiveStandingsBarProps) {
  const maxScore = Math.max(1, ...standings.map((s) => Math.max(0, s.score)));

  return (
    <div className="flex flex-col gap-2">
      <h2 className="font-display m-0 px-1 text-lg font-extrabold text-[var(--ink-primary)]">
        Live Standings
      </h2>

      <ul className="m-0 flex list-none flex-col gap-2 p-0" data-testid="live-standings-list">
        {standings.map((row) => {
          const color = TEAM_COLORS[row.colorId] ?? TEAM_COLORS.vermilion;
          const isCurrent = row.teamId === activeTeamId;
          const pct = Math.max(0, Math.min(100, (Math.max(0, row.score) / maxScore) * 100));
          const rankStyle = RANK_BADGE[row.rank];

          return (
            <li
              key={row.teamId}
              className={`relative flex flex-col gap-1.5 overflow-hidden rounded-2xl border-[2.5px] px-3 py-2.5 transition-colors ${
                isCurrent
                  ? 'border-[var(--ink-primary)] bg-[var(--accent-gold-tint)] shadow-[0_4px_0_var(--ink-shadow)]'
                  : 'border-[var(--ink-primary)]/85 bg-[var(--surface-card)] shadow-[0_3px_0_rgba(21,20,31,0.14)]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="font-mono-tabular flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-[2px] border-[var(--ink-primary)] text-xs font-extrabold"
                    style={
                      rankStyle
                        ? { backgroundColor: rankStyle.bg, color: rankStyle.fg }
                        : {
                            backgroundColor: 'var(--surface-muted)',
                            color: 'var(--ink-primary)',
                          }
                    }
                  >
                    #{row.rank}
                  </span>

                  <TeamAvatar
                    totemId={row.totemId}
                    colorId={row.colorId}
                    size="xs"
                    className="!h-8 !w-8 !rounded-xl"
                  />

                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-extrabold text-[var(--ink-primary)]">
                        {row.name}
                      </span>
                      {isCurrent && (
                        <span className="shrink-0 rounded-full bg-[var(--ink-primary)] px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-[var(--stage-cream)]">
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

                <span className="font-mono-tabular shrink-0 text-2xl font-extrabold text-[var(--ink-primary)]">
                  {row.score}
                </span>
              </div>

              {/* Proportional score bar */}
              <div
                aria-hidden="true"
                className="h-2 w-full overflow-hidden rounded-full border border-[var(--ink-primary)]/20 bg-[var(--surface-muted)]"
              >
                <div
                  className="h-full rounded-full transition-[width] duration-300 ease-out"
                  style={{
                    width: `${row.score > 0 ? Math.max(8, pct) : 0}%`,
                    backgroundColor: color.hex,
                  }}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
