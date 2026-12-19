import { Crown, Zap } from 'lucide-react';
import { TactileButton } from '@/components/ui';
import { TeamAvatar } from '@/components/ui/TeamAvatar';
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
      className="tactile-card flex flex-col items-center gap-5 border-[var(--accent-gold)]/80 bg-[var(--stage-theater-card)] p-6 text-center shadow-[0_12px_0_#05060B] sm:p-8"
      data-testid="tie-resolution-prompt"
    >
      <div className="inline-flex items-center gap-1.5 rounded-full border-[2px] border-[var(--ink-primary)] bg-[var(--accent-gold)] px-4 py-1 text-xs font-extrabold uppercase tracking-wider text-[var(--ink-primary)] shadow-[0_3px_0_#05060B]">
        <Zap size={14} strokeWidth={2.75} aria-hidden="true" />
        It&apos;s a Tie for 1st Place!
      </div>

      <h2 className="font-display m-0 text-3xl font-extrabold leading-tight text-[var(--stage-cream)] sm:text-4xl">
        How should we settle the crown?
      </h2>

      {/* Dramatic VS Face-Off Row */}
      <div className="flex w-full flex-wrap items-center justify-center gap-3 py-1 sm:gap-5">
        {tiedTeams.map((team, idx) => {
          const color = TEAM_COLORS[team.colorId] ?? TEAM_COLORS.vermilion;
          return (
            <div key={team.id} className="flex items-center gap-3 sm:gap-5">
              <div
                className="flex min-w-[116px] flex-col items-center gap-2 rounded-2xl border-[2.5px] border-white/20 bg-white/8 px-4 py-3"
                style={{ boxShadow: `0 0 28px ${color.hex}33` }}
              >
                <TeamAvatar totemId={team.totemId} colorId={team.colorId} size="lg" />
                <span
                  className="rounded-full border border-[var(--ink-primary)] px-2.5 py-0.5 text-xs font-extrabold"
                  style={{ backgroundColor: color.hex, color: color.onColor }}
                >
                  {team.name}
                </span>
              </div>
              {idx < tiedTeams.length - 1 && (
                <span
                  aria-hidden="true"
                  className="font-display flex h-10 w-10 items-center justify-center rounded-full border-[2.5px] border-[var(--ink-primary)] bg-[var(--accent-gold)] text-sm font-extrabold text-[var(--ink-primary)] shadow-[0_3px_0_#05060B]"
                >
                  VS
                </span>
              )}
            </div>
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
