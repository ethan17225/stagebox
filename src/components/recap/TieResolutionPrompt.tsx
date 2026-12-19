import { Crown, Zap } from 'lucide-react';
import { TactileButton } from '@/components/ui';
import { TEAM_COLORS, type Team } from '@/types/game';

export interface TieResolutionPromptProps {
  tiedTeams: Team[];
  onStartSuddenDeath: (tiedTeamIds: string[]) => void;
  onCrownCoChampions: () => void;
}

export function TieResolutionPrompt({
  tiedTeams,
  onStartSuddenDeath,
  onCrownCoChampions,
}: TieResolutionPromptProps) {
  const tiedIds = tiedTeams.map((t) => t.id);

  return (
    <div
      className="tactile-card flex flex-col items-center gap-4 bg-[var(--accent-gold-tint)] p-5 text-center sm:p-6"
      data-testid="tie-resolution-prompt"
    >
      <div className="inline-flex items-center gap-1.5 rounded-full border-[2px] border-[var(--ink-primary)] bg-[var(--accent-gold)] px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-[var(--ink-primary)]">
        <Zap size={14} strokeWidth={2.75} aria-hidden="true" />
        It&apos;s a Tie for 1st Place!
      </div>

      <h2 className="font-display text-2xl font-extrabold leading-tight text-[var(--ink-primary)] sm:text-3xl">
        How should we settle the crown?
      </h2>

      <div className="flex flex-wrap items-center justify-center gap-2">
        {tiedTeams.map((team) => {
          const color = TEAM_COLORS[team.colorId] ?? TEAM_COLORS.vermilion;
          return (
            <span
              key={team.id}
              className="tactile-pill px-3 py-1 text-sm font-extrabold"
              style={{ backgroundColor: color.hex, color: color.onColor }}
            >
              {team.name}
            </span>
          );
        })}
      </div>

      <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2">
        <TactileButton
          variant="urgent"
          size="lg"
          fullWidth
          onClick={() => onStartSuddenDeath(tiedIds)}
          data-testid="sudden-death-btn"
        >
          <Zap size={18} strokeWidth={2.75} aria-hidden="true" />
          Sudden-Death (30s each)
        </TactileButton>

        <TactileButton
          variant="gold"
          size="lg"
          fullWidth
          onClick={onCrownCoChampions}
          data-testid="co-champions-btn"
        >
          <Crown size={18} strokeWidth={2.75} aria-hidden="true" />
          Crown Co-Champions
        </TactileButton>
      </div>
    </div>
  );
}
