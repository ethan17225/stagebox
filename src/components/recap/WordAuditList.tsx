import { RotateCcw } from 'lucide-react';
import type { GameMode, RoundEvent, RoundOutcome } from '@/types/game';

export interface WordAuditListProps {
  events: RoundEvent[];
  mode: GameMode;
  showVietnameseMeaning: boolean;
  onToggleOutcome: (eventId: string) => void;
}

const OUTCOME_BADGE: Record<RoundOutcome, { bg: string; fg: string; shadow: string; label: string }> = {
  CORRECT: {
    bg: 'var(--action-correct)',
    fg: '#FFFFFF',
    shadow: 'var(--action-correct-shadow)',
    label: 'Correct',
  },
  PASSED: {
    bg: 'var(--action-pass)',
    fg: 'var(--ink-primary)',
    shadow: 'var(--action-pass-shadow)',
    label: 'Passed',
  },
  VOIDED: {
    bg: 'var(--surface-muted)',
    fg: 'var(--ink-secondary)',
    shadow: 'var(--ink-shadow)',
    label: 'Voided',
  },
};

export function WordAuditList({
  events,
  mode,
  showVietnameseMeaning,
  onToggleOutcome,
}: WordAuditListProps) {
  if (events.length === 0) {
    return (
      <div className="tactile-card-soft flex flex-col items-center justify-center gap-1 bg-[var(--surface-card)] px-5 py-8 text-center">
        <p className="font-display text-lg font-extrabold text-[var(--ink-primary)]">
          No words played this turn
        </p>
        <p className="text-sm font-medium text-[var(--ink-muted)]">
          Words guessed, passed, or caught on the buzzer will appear here to audit.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between px-1">
        <h2 className="font-display text-lg font-extrabold text-[var(--ink-primary)]">
          Word Audit ({events.length})
        </h2>
        <span className="text-xs font-bold text-[var(--ink-muted)]">
          Tap badge to cycle status
        </span>
      </div>

      <ul className="flex flex-col gap-2" data-testid="word-audit-list">
        {events.map((ev) => {
          const badge = OUTCOME_BADGE[ev.outcome];
          const isBuzzerVoid =
            ev.outcome === 'VOIDED' && ev.voidReason === 'BUZZER_UNRESOLVED';
          const pillLabel = isBuzzerVoid ? 'Voided (Buzzer)' : badge.label;

          return (
            <li
              key={ev.id}
              className="flex items-center justify-between gap-3 rounded-2xl border-[2px] border-[var(--ink-primary)] bg-[var(--surface-card)] px-3.5 py-2.5 shadow-[0_3px_0_rgba(27,26,36,0.14)]"
            >
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                {mode === 'ALPHA_CLUES' && ev.letter && (
                  <span className="font-display inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-[2px] border-[var(--ink-primary)] bg-[var(--accent-gold-tint)] text-base font-extrabold text-[var(--ink-primary)]">
                    {ev.letter}
                  </span>
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="line-clamp-2 break-words text-base font-extrabold leading-tight text-[var(--ink-primary)]">
                      {ev.wordText}
                    </span>
                    {ev.alphaWrapBonus && ev.alphaWrapBonus > 0 && (
                      <span className="rounded-full border border-[var(--ink-primary)] bg-[var(--accent-gold)] px-1.5 py-0.5 text-[10px] font-extrabold text-[var(--ink-primary)]">
                        +{ev.alphaWrapBonus} A→Z
                      </span>
                    )}
                  </div>
                  {showVietnameseMeaning && ev.meaningVi && (
                    <p
                      lang="vi"
                      className="truncate text-xs font-semibold text-[var(--ink-muted)]"
                    >
                      {ev.meaningVi}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <span
                  className={`font-mono-tabular text-xs font-extrabold ${
                    ev.awardedPoints > 0
                      ? 'text-[var(--action-correct-shadow)]'
                      : ev.awardedPoints < 0
                        ? 'text-[var(--action-urgent-shadow)]'
                        : 'text-[var(--ink-muted)]'
                  }`}
                >
                  {ev.awardedPoints > 0 ? `+${ev.awardedPoints}` : ev.awardedPoints}
                </span>

                <button
                  type="button"
                  onClick={() => onToggleOutcome(ev.id)}
                  className="tactile-btn tactile-btn-sm !min-h-[36px] !rounded-full !px-3 !text-xs !font-extrabold"
                  style={{
                    ['--btn-bg' as string]: isBuzzerVoid
                      ? 'var(--action-urgent-tint)'
                      : badge.bg,
                    ['--btn-fg' as string]: isBuzzerVoid
                      ? 'var(--action-urgent-shadow)'
                      : badge.fg,
                    ['--btn-shadow' as string]: isBuzzerVoid
                      ? 'var(--action-urgent-shadow)'
                      : badge.shadow,
                  }}
                  aria-label={`${ev.wordText}: ${pillLabel}. Tap to change outcome.`}
                  data-testid={`audit-toggle-${ev.id}`}
                >
                  <RotateCcw size={12} strokeWidth={2.75} aria-hidden="true" />
                  <span>{pillLabel}</span>
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
