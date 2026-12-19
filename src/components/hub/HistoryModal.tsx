import { useEffect, useState, type JSX } from 'react';
import { Award, Clock, Crown, Flame, History, Trash2, Trophy } from 'lucide-react';
import { ModalSheet } from '@/components/ui/ModalSheet';
import { TactileButton } from '@/components/ui/TactileButton';
import { audioEngine } from '@/engine/audioEngine';
import { haptics } from '@/engine/haptics';
import { clearMatchHistory, getMatchHistory } from '@/persistence/db';
import { useToastStore } from '@/store/useToastStore';
import {
  MODE_META,
  TEAM_COLORS,
  type MatchHistoryRecord,
} from '@/types/game';

export interface HistoryModalProps {
  open: boolean;
  onClose: () => void;
}

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

function formatTimestamp(ms: number): string {
  try {
    return dateFormatter.format(new Date(ms));
  } catch {
    return new Date(ms).toLocaleString();
  }
}

export function HistoryModal({
  open,
  onClose,
}: HistoryModalProps): JSX.Element {
  const pushToast = useToastStore((s) => s.pushToast);
  const [records, setRecords] = useState<MatchHistoryRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const loadHistory = async () => {
    setLoading(true);
    try {
      const list = await getMatchHistory(50);
      setRecords(list);
    } catch {
      pushToast({ message: 'Could not load match history', tone: 'urgent' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    setConfirmClear(false);
    void loadHistory();
  }, [open]);

  const handleClearHistory = async () => {
    audioEngine.unlock();
    audioEngine.playPass();
    haptics.pass();
    try {
      await clearMatchHistory();
      setRecords([]);
      setConfirmClear(false);
      pushToast({ message: 'Match history cleared', tone: 'info' });
    } catch {
      pushToast({ message: 'Failed to clear history', tone: 'urgent' });
    }
  };

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title="Match History"
      subtitle="Past showdowns, standings, streaks, and champions."
      wide
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            {records.length > 0 && (
              confirmClear ? (
                <div className="flex items-center gap-2">
                  <TactileButton
                    variant="neutral"
                    size="sm"
                    onClick={() => {
                      audioEngine.unlock();
                      audioEngine.playUiTap();
                      haptics.tap();
                      setConfirmClear(false);
                    }}
                  >
                    Cancel
                  </TactileButton>
                  <TactileButton
                    variant="urgent"
                    size="sm"
                    onClick={() => void handleClearHistory()}
                  >
                    Confirm Clear All
                  </TactileButton>
                </div>
              ) : (
                <TactileButton
                  variant="neutral"
                  size="sm"
                  onClick={() => {
                    audioEngine.unlock();
                    audioEngine.playUiTap();
                    haptics.tap();
                    setConfirmClear(true);
                  }}
                >
                  <Trash2 size={15} strokeWidth={2.5} aria-hidden="true" />
                  Clear History
                </TactileButton>
              )
            )}
          </div>

          <TactileButton
            variant="primary"
            size="md"
            onClick={() => {
              audioEngine.unlock();
              audioEngine.playUiTap();
              haptics.tap();
              onClose();
            }}
          >
            Close
          </TactileButton>
        </div>
      }
    >
      {loading ? (
        <div className="rounded-2xl border-2 border-dashed border-[var(--ink-primary)]/30 p-8 text-center text-sm font-semibold text-[var(--ink-muted)]">
          Loading match records...
        </div>
      ) : records.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-[24px] border-2 border-dashed border-[var(--ink-primary)]/30 bg-[var(--surface-card)] px-6 py-10 text-center">
          <span
            aria-hidden="true"
            className="flex h-14 w-14 items-center justify-center rounded-2xl border-[2.5px] border-[var(--ink-primary)] bg-[var(--accent-gold-tint)] shadow-[0_4px_0_var(--ink-shadow)]"
          >
            <History size={28} strokeWidth={2.5} className="text-[var(--ink-primary)]" />
          </span>
          <h2 className="font-display m-0 text-xl font-extrabold text-[var(--ink-primary)]">
            No matches played yet
          </h2>
          <p className="m-0 max-w-sm text-sm font-medium text-[var(--ink-muted)]">
            Finish a game of Silent Charades or Alpha One-Word and your podium standings will be saved here automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {records.map((rec, index) => {
            const isAlpha = rec.mode === 'ALPHA_CLUES';
            const modeMeta = MODE_META[rec.mode];
            const winners = rec.finalStandings.filter((s) =>
              rec.winnerTeamIds.includes(s.teamId)
            );
            const isCoChamps = rec.isCoChampions || winners.length > 1;

            return (
              <article
                key={rec.id ?? `${rec.playedAt}-${index}`}
                className="overflow-hidden rounded-[22px] border-[2.5px] border-[var(--ink-primary)] bg-[var(--surface-card)] shadow-[0_5px_0_var(--ink-shadow)]"
              >
                {/* Record header */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b-[2px] border-[var(--ink-primary)] bg-[var(--stage-cream-warm)] px-4 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="rounded-full border-[1.5px] border-[var(--ink-primary)] px-2.5 py-0.5 text-[11px] font-extrabold tracking-wide text-white uppercase"
                      style={{
                        backgroundColor: isAlpha
                          ? 'var(--accent-alpha)'
                          : 'var(--accent-charades)',
                      }}
                    >
                      {modeMeta.shortTitle}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[var(--ink-muted)]">
                      <Clock size={13} strokeWidth={2.5} aria-hidden="true" />
                      {formatTimestamp(rec.playedAt)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold text-[var(--ink-primary)]">
                    <span className="inline-flex items-center gap-1 rounded-full border border-[var(--ink-primary)]/40 bg-white px-2.5 py-0.5">
                      <Award size={13} strokeWidth={2.5} className="text-[var(--action-correct)]" aria-hidden="true" />
                      {rec.totalWordsGuessed} guessed
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-[var(--ink-primary)]/40 bg-white px-2.5 py-0.5">
                      <Flame size={13} strokeWidth={2.5} className="text-[var(--accent-charades)]" aria-hidden="true" />
                      Best streak {rec.bestStreak}
                    </span>
                  </div>
                </div>

                {/* Winner banner */}
                <div className="flex flex-wrap items-center gap-2 border-b border-[var(--ink-primary)]/15 bg-[var(--accent-gold-tint)]/70 px-4 py-2.5">
                  {isCoChamps ? (
                    <Crown size={17} strokeWidth={2.75} className="text-[var(--accent-gold-shadow)]" aria-hidden="true" />
                  ) : (
                    <Trophy size={17} strokeWidth={2.75} className="text-[var(--accent-gold-shadow)]" aria-hidden="true" />
                  )}
                  <span className="text-xs font-extrabold tracking-wide text-[var(--ink-secondary)] uppercase">
                    {isCoChamps ? 'Co-Champions:' : 'Champion:'}
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {winners.map((w) => (
                      <span
                        key={w.teamId}
                        className="inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-[var(--ink-primary)] bg-white px-2.5 py-0.5 text-xs font-extrabold text-[var(--ink-primary)]"
                      >
                        <span
                          aria-hidden="true"
                          className="h-2.5 w-2.5 rounded-full border border-[var(--ink-primary)]"
                          style={{
                            backgroundColor: TEAM_COLORS[w.colorId]?.hex ?? '#F04438',
                          }}
                        />
                        {w.name}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Standings table */}
                <div className="overflow-x-auto px-2 py-2">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-[var(--ink-primary)]/15 text-[11px] font-extrabold tracking-wide text-[var(--ink-muted)] uppercase">
                        <th scope="col" className="px-2.5 py-1.5">Rank</th>
                        <th scope="col" className="px-2.5 py-1.5">Team</th>
                        <th scope="col" className="px-2.5 py-1.5 text-right">Score</th>
                        <th scope="col" className="px-2.5 py-1.5 text-right">Guessed</th>
                        <th scope="col" className="px-2.5 py-1.5 text-right">Streak</th>
                        {isAlpha && (
                          <th scope="col" className="px-2.5 py-1.5 text-right">Wraps</th>
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {rec.finalStandings.map((row) => {
                        const color = TEAM_COLORS[row.colorId];
                        return (
                          <tr
                            key={row.teamId}
                            className="border-b border-[var(--ink-primary)]/10 last:border-b-0"
                          >
                            <td className="px-2.5 py-2 font-mono-tabular text-xs font-extrabold text-[var(--ink-secondary)]">
                              #{row.rank}
                              {row.isTied ? 'T' : ''}
                            </td>
                            <td className="px-2.5 py-2">
                              <span className="inline-flex items-center gap-2 font-bold text-[var(--ink-primary)]">
                                <span
                                  aria-hidden="true"
                                  className="h-3 w-3 shrink-0 rounded-full border-[1.5px] border-[var(--ink-primary)]"
                                  style={{ backgroundColor: color?.hex ?? '#F04438' }}
                                />
                                {row.name}
                              </span>
                            </td>
                            <td className="px-2.5 py-2 text-right font-mono-tabular font-extrabold text-[var(--ink-primary)]">
                              {row.score}
                            </td>
                            <td className="px-2.5 py-2 text-right font-mono-tabular font-semibold text-[var(--ink-secondary)]">
                              {row.totalCorrect}
                            </td>
                            <td className="px-2.5 py-2 text-right font-mono-tabular font-semibold text-[var(--ink-secondary)]">
                              {row.bestStreak}
                            </td>
                            {isAlpha && (
                              <td className="px-2.5 py-2 text-right font-mono-tabular font-semibold text-[var(--ink-secondary)]">
                                {row.alphabetCompletions}
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </ModalSheet>
  );
}
