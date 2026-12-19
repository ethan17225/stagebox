import { useState, type JSX } from 'react';
import { Play, RotateCcw, Trash2 } from 'lucide-react';
import { audioEngine } from '@/engine/audioEngine';
import { haptics } from '@/engine/haptics';
import { useGameStore } from '@/store/useGameStore';
import { useToastStore } from '@/store/useToastStore';
import { MODE_META, TEAM_COLORS } from '@/types/game';

export interface ResumeMatchBannerProps {
  onResumeMatch: () => void;
}

function formatRelativeTime(timestampMs: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestampMs) / 1000));
  if (diffSec < 60) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

export function ResumeMatchBanner({
  onResumeMatch,
}: ResumeMatchBannerProps): JSX.Element | null {
  const hasSnapshot = useGameStore((s) => s.hasResumableSnapshot);
  const snapshot = useGameStore((s) => s.resumableSnapshot);
  const discardSnapshot = useGameStore((s) => s.discardSnapshot);
  const pushToast = useToastStore((s) => s.pushToast);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  if (!hasSnapshot || !snapshot) return null;

  const modeMeta = MODE_META[snapshot.rules.mode];
  const currentTeamId =
    snapshot.suddenDeathTeamIds.length > 0
      ? snapshot.suddenDeathTeamIds[snapshot.currentTurnIndex]
      : snapshot.turnOrder[snapshot.currentTurnIndex];
  const activeTeam = snapshot.teams.find((t) => t.id === currentTeamId);
  const activeColor = activeTeam ? TEAM_COLORS[activeTeam.colorId] : undefined;

  return (
    <section
      aria-label="Unfinished match available"
      className="flex flex-col gap-2.5 rounded-[22px] border-[2.5px] border-[var(--ink-primary)] bg-[var(--accent-gold-tint)] p-3.5 shadow-[0_5px_0_var(--accent-gold-shadow)] sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex min-w-0 items-center gap-3">
        <span
          aria-hidden="true"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-[2.5px] border-[var(--ink-primary)] bg-[var(--accent-gold)] text-[var(--ink-primary)] shadow-[0_3px_0_rgba(27,26,36,0.2)]"
        >
          <RotateCcw size={18} strokeWidth={2.75} />
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-display text-sm font-extrabold text-[var(--ink-primary)]">
              Unfinished {modeMeta.shortTitle}
            </span>
            <span className="rounded-full border border-[var(--ink-primary)]/40 bg-white px-2 py-0.5 text-[11px] font-bold text-[var(--ink-secondary)]">
              Round {snapshot.currentRoundNumber}
            </span>
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[var(--ink-secondary)]">
            {activeTeam && (
              <span className="inline-flex items-center gap-1">
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 rounded-full border border-[var(--ink-primary)]"
                  style={{ backgroundColor: activeColor?.hex ?? '#F04438' }}
                />
                <span>{activeTeam.name}</span>
              </span>
            )}
            <span aria-hidden="true">·</span>
            <span>{snapshot.teams.length} teams</span>
            <span aria-hidden="true">·</span>
            <span>{formatRelativeTime(snapshot.savedAt)}</span>
          </div>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {confirmDiscard ? (
          <>
            <button
              type="button"
              onClick={() => {
                audioEngine.unlock();
                audioEngine.playUiTap();
                haptics.tap();
                setConfirmDiscard(false);
              }}
              className="tactile-btn tactile-btn-sm !min-h-[40px] px-3 text-xs"
            >
              Keep
            </button>
            <button
              type="button"
              onClick={() => {
                audioEngine.unlock();
                audioEngine.playPass();
                haptics.pass();
                discardSnapshot();
                setConfirmDiscard(false);
                pushToast({ message: 'Saved match discarded', tone: 'info' });
              }}
              className="tactile-btn tactile-btn-sm !min-h-[40px] px-3 text-xs"
              style={{
                ['--btn-bg' as string]: 'var(--action-urgent)',
                ['--btn-fg' as string]: '#FFFFFF',
                ['--btn-shadow' as string]: 'var(--action-urgent-shadow)',
              }}
            >
              Discard
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => {
                audioEngine.unlock();
                audioEngine.playUiTap();
                haptics.tap();
                setConfirmDiscard(true);
              }}
              aria-label="Discard saved match"
              className="tactile-btn tactile-btn-sm !min-h-[44px] !min-w-[44px] !p-0"
              style={{
                ['--btn-bg' as string]: '#FFFFFF',
                ['--btn-fg' as string]: 'var(--ink-secondary)',
                ['--btn-shadow' as string]: 'var(--ink-shadow)',
              }}
            >
              <Trash2 size={16} strokeWidth={2.5} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => {
                audioEngine.unlock();
                audioEngine.playUiTap();
                haptics.tap();
                onResumeMatch();
              }}
              className="tactile-btn tactile-btn-sm !min-h-[44px] flex-1 px-4 text-sm sm:flex-none"
              style={{
                ['--btn-bg' as string]: 'var(--action-correct)',
                ['--btn-fg' as string]: '#FFFFFF',
                ['--btn-shadow' as string]: 'var(--action-correct-shadow)',
              }}
            >
              <Play size={15} strokeWidth={3} fill="currentColor" aria-hidden="true" />
              Resume Match
            </button>
          </>
        )}
      </div>
    </section>
  );
}
