import { RotateCcw } from 'lucide-react';
import type { GameMode, RoundEvent, RoundOutcome } from '@/types/game';

export interface WordAuditListProps {
  events: RoundEvent[];
  mode: GameMode;
  showVietnameseMeaning: boolean;
  onToggleOutcome: (eventId: string) => void;
}

const OUTCOME_BADGE: Record<
  RoundOutcome,
  { bg: string; fg: string; shadow: string; stripe: string; label: string }
> = {
  CORRECT: {
    bg: 'var(--action-correct)',
    fg: '#FFFFFF',
    shadow: 'var(--action-correct-shadow)',
    stripe: 'var(--action-correct)',
    label: 'Correct',
  },
  PASSED: {
    bg: 'var(--action-pass)',
    fg: 'var(--ink-primary)',
    shadow: 'var(--action-pass-shadow)',
    stripe: 'var(--action-pass)',
    label: 'Passed',
  },
  VOIDED: {
    bg: 'var(--surface-muted)',
    fg: 'var(--ink-secondary)',
    shadow: 'var(--ink-shadow)',
    stripe: '#9CA3AF',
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
        <p className="font-display m-0 text-lg font-extrabold text-[var(--ink-primary)]">
          No words played this turn
        </p>
        <p className="m-0 text-sm font-medium text-[var(--ink-muted)]">
          Words guessed, passed, or caught on the buzzer will appear here to audit.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between px-1">
        <h2 className="font-display m-0 text-lg font-extrabold text-[var(--ink-primary)]">
          Word Audit ({events.length})
        </h2>
        <span className="text-xs font-bold text-[var(--ink-muted)]">
          Tap badge to cycle status
        </span>
      </div>

      <ul className="m-0 flex list-none flex-col gap-2 p-0" data-testid="word-audit-list">
        {events.map((ev) => {
          const badge = OUTCOME_BADGE[ev.outcome];
          const isBuzzerVoid =
            ev.outcome === 'VOIDED' && ev.voidReason === 'BUZZER_UNRESOLVED';
          const pillLabel = isBuzzerVoid ? 'Voided (Buzzer)' : badge.label;

          return (
            <li
              key={ev.id}
              className="relative flex items-center justify-between gap-3 overflow-hidden rounded-2xl border-[2.5px] border-[var(--ink-primary)] bg-[var(--surface-card)] py-2.5 pr-3 pl-4 shadow-[0_3px_0_rgba(21,20,31,0.14)]"
            >
              <span
                aria-hidden="true"
                className="absolute inset-y-0 left-0 w-1.5"
                style={{
                  backgroundColor: isBuzzerVoid
                    ? 'var(--action-urgent)'
                    : badge.stripe,
                }}
              />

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
                      className="m-0 truncate text-xs font-semibold text-[var(--ink-muted)]"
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
                  className="tactile-btn tactile-btn-sm !min-h-[38px] !rounded-full !px-3 !text-xs !font-extrabold"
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
