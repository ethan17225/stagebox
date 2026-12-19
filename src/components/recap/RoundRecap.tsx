import { ArrowRight, Flame, Settings2, Sparkles, Trophy } from 'lucide-react';
import { TactileButton } from '@/components/ui';
import { TeamAvatar } from '@/components/ui/TeamAvatar';
import { LiveStandingsBar } from './LiveStandingsBar';
import { WordAuditList } from './WordAuditList';
import {
  TEAM_COLORS,
  type MatchRules,
  type RoundSummary,
  type Team,
  type TeamStanding,
} from '@/types/game';

export interface RoundRecapProps {
  recap: RoundSummary;
  team: Team;
  rules: MatchRules;
  standings: TeamStanding[];
  showVietnameseMeaning: boolean;
  continueLabel: string;
  onToggleOutcome: (eventId: string) => void;
  onContinue: () => void;
  onEditRules: () => void;
  onFinishEarly: () => void;
}

export function RoundRecap({
  recap,
  team,
  rules,
  standings,
  showVietnameseMeaning,
  continueLabel,
  onToggleOutcome,
  onContinue,
  onEditRules,
  onFinishEarly,
}: RoundRecapProps) {
  const color = TEAM_COLORS[team.colorId] ?? TEAM_COLORS.vermilion;
  const scoreHeadline =
    recap.totalPoints >= 0
      ? `+${recap.totalPoints} ${recap.totalPoints === 1 ? 'Point!' : 'Points!'}`
      : `${recap.totalPoints} Points`;

  return (
    <div
      className="studio-grid fixed inset-0 z-20 flex flex-col px-safe pt-safe pb-safe"
      style={{
        backgroundImage: `
          radial-gradient(circle at 50% 0%, ${color.hex}22 0%, transparent 45%),
          radial-gradient(rgba(21,20,31,0.06) 1.35px, transparent 1.35px)
        `,
        backgroundSize: '100% 100%, 22px 22px',
      }}
      data-testid="round-recap"
    >
      {/* Celebratory Header Strip */}
      <header className="mx-auto flex w-full max-w-5xl shrink-0 flex-col items-center gap-2 pb-3 text-center">
        <div className="flex flex-wrap items-center justify-center gap-2">
          <span
            className="tactile-pill gap-1.5 py-0.5 pr-3.5 pl-1 text-xs font-extrabold"
            style={{ backgroundColor: color.hex, color: color.onColor }}
          >
            <TeamAvatar
              totemId={team.totemId}
              colorId={team.colorId}
              size="xs"
              className="!border-white/60 !shadow-none"
            />
            {team.name}
          </span>
          <span className="tactile-pill bg-[var(--surface-card)] px-3 py-1 text-xs font-extrabold uppercase tracking-wide text-[var(--ink-secondary)]">
            {recap.isSuddenDeath ? 'Sudden-Death' : `Round ${recap.roundNumber}`}
          </span>
        </div>

        <h1 className="font-display m-0 text-4xl font-extrabold leading-none tracking-tight text-[var(--ink-primary)] sm:text-5xl">
          {scoreHeadline}
        </h1>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <span className="rounded-full border-[2px] border-[var(--ink-primary)]/20 bg-[var(--action-correct-tint)] px-3 py-0.5 text-xs font-extrabold text-[var(--action-correct-shadow)]">
            {recap.correctCount} Correct
          </span>
          <span className="rounded-full border-[2px] border-[var(--ink-primary)]/20 bg-[var(--action-pass-tint)] px-3 py-0.5 text-xs font-extrabold text-[var(--action-pass-shadow)]">
            {recap.passCount} Passed
          </span>
          {recap.streakBonusTotal > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full border-[2px] border-[var(--ink-primary)] bg-[var(--accent-gold-tint)] px-3 py-0.5 text-xs font-extrabold text-[var(--ink-primary)]">
              <Flame size={12} strokeWidth={2.75} aria-hidden="true" />
              +{recap.streakBonusTotal} Streak Bonus
            </span>
          )}
          {recap.alphabetCompletions > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full border-[2px] border-[var(--ink-primary)] bg-[var(--accent-gold)] px-3 py-0.5 text-xs font-extrabold uppercase tracking-wide text-[var(--ink-primary)] shadow-[0_2px_0_var(--ink-shadow)]">
              <Sparkles size={12} strokeWidth={2.75} aria-hidden="true" />
              ALPHABET COMPLETE!
              {recap.alphaBonusTotal > 0 ? ` +${recap.alphaBonusTotal}` : ''}
            </span>
          )}
        </div>
      </header>

      {/* Main Content: Desktop 2-col, Mobile 1-col scroll */}
      <main className="stagebox-scroll mx-auto grid w-full max-w-5xl min-h-0 flex-1 grid-cols-1 gap-5 overflow-y-auto pb-4 lg:grid-cols-[1.25fr_0.9fr] lg:items-start">
        <WordAuditList
          events={recap.events}
          mode={rules.mode}
          showVietnameseMeaning={showVietnameseMeaning}
          onToggleOutcome={onToggleOutcome}
        />

        <div className="flex flex-col gap-4">
          <LiveStandingsBar
            standings={standings}
            activeTeamId={team.id}
            mode={rules.mode}
          />

          <div className="grid grid-cols-2 gap-2.5">
            <TactileButton variant="neutral" size="sm" fullWidth onClick={onEditRules}>
              <Settings2 size={15} strokeWidth={2.5} aria-hidden="true" />
              Edit Rules
            </TactileButton>
            <TactileButton variant="gold" size="sm" fullWidth onClick={onFinishEarly}>
              <Trophy size={15} strokeWidth={2.5} aria-hidden="true" />
              Finish Early
            </TactileButton>
          </div>
        </div>
      </main>

      {/* Pinned Bottom Continue CTA */}
      <footer className="mx-auto w-full max-w-5xl shrink-0 border-t-[2px] border-[var(--ink-primary)]/15 pt-3">
        <TactileButton
          variant="primary"
          size="xl"
          fullWidth
          onClick={onContinue}
          data-testid="recap-continue-btn"
        >
          <span>{continueLabel}</span>
          <ArrowRight size={22} strokeWidth={2.75} aria-hidden="true" />
        </TactileButton>
      </footer>
    </div>
  );
}
