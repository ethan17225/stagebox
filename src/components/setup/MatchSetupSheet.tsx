import { useEffect, useId, useMemo, useState, type JSX } from 'react';
import {
  Check,
  Clock,
  Flame,
  Layers,
  Play,
  Repeat,
  Save,
  Sparkles,
  Type,
} from 'lucide-react';
import { ModalSheet } from '@/components/ui/ModalSheet';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { TactileButton } from '@/components/ui/TactileButton';
import { TogglePill } from '@/components/ui/TogglePill';
import { ALL_BUILT_IN_PACKS } from '@/data';
import { audioEngine } from '@/engine/audioEngine';
import { haptics } from '@/engine/haptics';
import { getAllWordPacks } from '@/persistence/db';
import { loadLastRules } from '@/persistence/localPrefs';
import { useGameStore } from '@/store/useGameStore';
import { useToastStore } from '@/store/useToastStore';
import {
  ALPHABET,
  MODE_META,
  type AlphaEndCondition,
  type Difficulty,
  type GameMode,
  type MatchRules,
  type WordPack,
} from '@/types/game';

export interface MatchSetupSheetProps {
  open: boolean;
  onClose: () => void;
  onStartMatch: () => void;
  isMidMatch?: boolean;
}

const TIMER_PRESETS = [30, 45, 60, 90, 120] as const;
const DIFFICULTY_META: Record<Difficulty, { label: string; color: string; tint: string }> = {
  EASY: {
    label: 'Easy',
    color: 'var(--action-correct)',
    tint: 'var(--action-correct-tint)',
  },
  MEDIUM: {
    label: 'Medium',
    color: 'var(--action-pass)',
    tint: 'var(--action-pass-tint)',
  },
  HARD: {
    label: 'Hard',
    color: 'var(--action-urgent)',
    tint: 'var(--action-urgent-tint)',
  },
};

function tapFeedback(): void {
  audioEngine.unlock();
  audioEngine.playUiTap();
  haptics.tap();
}

function fallbackPacksForMode(mode: GameMode): WordPack[] {
  return ALL_BUILT_IN_PACKS.filter((p) => p.mode === mode || p.mode === 'BOTH');
}

export function MatchSetupSheet({
  open,
  onClose,
  onStartMatch,
  isMidMatch = false,
}: MatchSetupSheetProps): JSX.Element {
  const storeRules = useGameStore((s) => s.rules);
  const updateRules = useGameStore((s) => s.updateRules);
  const editRulesMidMatch = useGameStore((s) => s.editRulesMidMatch);
  const pushToast = useToastStore((s) => s.pushToast);

  const [draft, setDraft] = useState<MatchRules>(() => ({
    ...storeRules,
    difficultyTiers: [...storeRules.difficultyTiers],
    selectedPackIds: [...storeRules.selectedPackIds],
  }));
  const [packs, setPacks] = useState<WordPack[]>(() =>
    fallbackPacksForMode(storeRules.mode)
  );
  const [loadingPacks, setLoadingPacks] = useState(false);

  const customTimerId = useId();
  const roundsInputId = useId();
  const passLimitInputId = useId();
  const alphaStartId = useId();
  const alphaEndId = useId();
  const alphaBonusId = useId();

  // Sync draft whenever modal opens
  useEffect(() => {
    if (!open) return;
    const latest = useGameStore.getState().rules;
    setDraft({
      ...latest,
      difficultyTiers: [...latest.difficultyTiers],
      selectedPackIds: [...latest.selectedPackIds],
    });
  }, [open]);

  // Load built-in + custom word packs from Dexie for the selected mode
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoadingPacks(true);

    getAllWordPacks(draft.mode)
      .then((loaded) => {
        if (cancelled) return;
        const resolved =
          loaded.length > 0 ? loaded : fallbackPacksForMode(draft.mode);
        setPacks(resolved);
      })
      .catch(() => {
        if (cancelled) return;
        setPacks(fallbackPacksForMode(draft.mode));
      })
      .finally(() => {
        if (!cancelled) setLoadingPacks(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, draft.mode]);

  const isAlpha = draft.mode === 'ALPHA_CLUES';
  const accentColor = isAlpha ? 'var(--accent-alpha)' : 'var(--accent-charades)';

  const matchingWordTotal = useMemo(() => {
    const selectedSet = new Set(draft.selectedPackIds);
    const matched = packs.filter((p) => selectedSet.has(p.id));
    const activePacks = matched.length > 0 ? matched : packs;
    const tiers = new Set(draft.difficultyTiers);
    const seen = new Set<string>();
    for (const pack of activePacks) {
      for (const word of pack.words) {
        if (tiers.size === 0 || tiers.has(word.difficulty)) {
          seen.add(word.text.toLowerCase());
        }
      }
    }
    return seen.size;
  }, [packs, draft.selectedPackIds, draft.difficultyTiers]);

  const handleModeSwitch = (nextMode: GameMode) => {
    if (isMidMatch || nextMode === draft.mode) return;
    tapFeedback();
    const savedForMode = loadLastRules(nextMode);
    setDraft({
      ...savedForMode,
      difficultyTiers: [...savedForMode.difficultyTiers],
      selectedPackIds: [...savedForMode.selectedPackIds],
    });
  };

  const toggleDifficulty = (tier: Difficulty) => {
    tapFeedback();
    setDraft((prev) => {
      const exists = prev.difficultyTiers.includes(tier);
      if (exists && prev.difficultyTiers.length <= 1) {
        pushToast({
          message: 'Keep at least one difficulty active',
          tone: 'warn',
          durationMs: 2000,
        });
        return prev;
      }
      const next = exists
        ? prev.difficultyTiers.filter((t) => t !== tier)
        : [...prev.difficultyTiers, tier];
      return { ...prev, difficultyTiers: next };
    });
  };

  const togglePack = (packId: string) => {
    tapFeedback();
    setDraft((prev) => {
      const exists = prev.selectedPackIds.includes(packId);
      if (exists && prev.selectedPackIds.length <= 1) {
        pushToast({
          message: 'Select at least one word pack',
          tone: 'warn',
          durationMs: 2000,
        });
        return prev;
      }
      const next = exists
        ? prev.selectedPackIds.filter((id) => id !== packId)
        : [...prev.selectedPackIds, packId];
      return { ...prev, selectedPackIds: next };
    });
  };

  const handleAlphaStartChange = (nextStart: string) => {
    tapFeedback();
    setDraft((prev) => {
      const startIdx = ALPHABET.indexOf(nextStart);
      const endIdx = ALPHABET.indexOf(prev.alphaRangeEnd);
      return {
        ...prev,
        alphaRangeStart: nextStart,
        alphaRangeEnd: endIdx < startIdx ? nextStart : prev.alphaRangeEnd,
      };
    });
  };

  const handleAlphaEndChange = (nextEnd: string) => {
    tapFeedback();
    setDraft((prev) => {
      const startIdx = ALPHABET.indexOf(prev.alphaRangeStart);
      const endIdx = ALPHABET.indexOf(nextEnd);
      return {
        ...prev,
        alphaRangeStart: startIdx > endIdx ? nextEnd : prev.alphaRangeStart,
        alphaRangeEnd: nextEnd,
      };
    });
  };

  const handlePrimaryAction = () => {
    tapFeedback();
    const clampedDuration = Math.min(
      300,
      Math.max(15, Math.round(draft.roundDurationSec || 60))
    );
    const clampedRounds = Math.min(
      10,
      Math.max(1, Math.round(draft.roundsPerTeam || 3))
    );
    const clampedAlphaBonus = Math.min(
      10,
      Math.max(0, Math.round(draft.alphaCompleteBonusPoints || 0))
    );
    const validSelectedIds = draft.selectedPackIds.filter((id) =>
      packs.some((p) => p.id === id)
    );
    const finalPackIds =
      validSelectedIds.length > 0
        ? validSelectedIds
        : packs.map((p) => p.id);

    const finalized: MatchRules = {
      ...draft,
      roundDurationSec: clampedDuration,
      roundsPerTeam: clampedRounds,
      alphaCompleteBonusPoints: clampedAlphaBonus,
      selectedPackIds: finalPackIds,
      difficultyTiers:
        draft.difficultyTiers.length > 0
          ? draft.difficultyTiers
          : ['EASY', 'MEDIUM', 'HARD'],
    };

    if (isMidMatch) {
      editRulesMidMatch(finalized);
      pushToast({ message: 'Match rules updated', tone: 'success', durationMs: 2000 });
      onClose();
    } else {
      updateRules(finalized);
      onStartMatch();
    }
  };

  const isUnlimitedPass = draft.passLimitPerRound === null;

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title={isMidMatch ? 'Adjust Match Rules' : 'Match Setup'}
      subtitle={
        isMidMatch
          ? 'Updates apply to upcoming turns in the current match.'
          : 'Tune the rules, pick your packs, and launch the stage.'
      }
      wide
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold text-[var(--ink-muted)]">
            <Layers size={15} strokeWidth={2.5} aria-hidden="true" />
            <span>
              <strong className="font-mono-tabular text-[var(--ink-primary)]">
                {matchingWordTotal}
              </strong>{' '}
              ready words
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <TactileButton
              variant="neutral"
              size="md"
              onClick={() => {
                tapFeedback();
                onClose();
              }}
            >
              Cancel
            </TactileButton>
            <TactileButton
              variant={isAlpha ? 'alpha' : 'charades'}
              size="md"
              onClick={handlePrimaryAction}
            >
              {isMidMatch ? (
                <>
                  <Save size={18} strokeWidth={2.75} aria-hidden="true" />
                  Save Rules
                </>
              ) : (
                <>
                  <Play size={18} strokeWidth={3} fill="currentColor" aria-hidden="true" />
                  Start Match
                </>
              )}
            </TactileButton>
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Mode switcher */}
        <section aria-label="Game mode" className="space-y-2">
          <div className="text-xs font-extrabold tracking-wider text-[var(--ink-muted)] uppercase">
            Game Mode
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {(['CHARADES', 'ALPHA_CLUES'] as GameMode[]).map((mode) => {
              const active = draft.mode === mode;
              const meta = MODE_META[mode];
              const mAccent =
                mode === 'CHARADES'
                  ? 'var(--accent-charades)'
                  : 'var(--accent-alpha)';
              const mTint =
                mode === 'CHARADES'
                  ? 'var(--accent-charades-tint)'
                  : 'var(--accent-alpha-tint)';
              return (
                <button
                  key={mode}
                  type="button"
                  disabled={isMidMatch}
                  aria-pressed={active}
                  onClick={() => handleModeSwitch(mode)}
                  className={`flex min-h-[54px] cursor-pointer items-center justify-between rounded-2xl border-[2.5px] px-3.5 py-2.5 text-left transition-transform duration-100 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 ${
                    active
                      ? 'border-[var(--ink-primary)] shadow-[0_4px_0_var(--ink-shadow)]'
                      : 'border-[var(--ink-primary)]/40 bg-white hover:border-[var(--ink-primary)]'
                  }`}
                  style={active ? { backgroundColor: mTint } : undefined}
                >
                  <div>
                    <div className="font-display text-base font-extrabold text-[var(--ink-primary)]">
                      {meta.title}
                    </div>
                    <div className="text-[11px] font-semibold text-[var(--ink-muted)]">
                      {mode === 'CHARADES' ? 'Act silently' : 'A→Z one-word clues'}
                    </div>
                  </div>
                  <span
                    aria-hidden="true"
                    className="h-3.5 w-3.5 shrink-0 rounded-full border-2 border-[var(--ink-primary)]"
                    style={{ backgroundColor: active ? mAccent : '#FFFFFF' }}
                  />
                </button>
              );
            })}
          </div>
          {isMidMatch && (
            <p className="m-0 text-xs font-semibold text-[var(--ink-muted)]">
              Mode is locked while a match is in progress.
            </p>
          )}
        </section>

        {/* Timer & Rounds grid */}
        <div className="grid gap-4 sm:grid-cols-2">
          {/* Timer */}
          <section className="space-y-2.5 rounded-[20px] border-[2.5px] border-[var(--ink-primary)] bg-[var(--surface-card)] p-4">
            <div className="flex items-center gap-2">
              <Clock size={16} strokeWidth={2.75} className="text-[var(--ink-secondary)]" aria-hidden="true" />
              <span className="font-display text-sm font-extrabold text-[var(--ink-primary)]">
                Round Timer
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {TIMER_PRESETS.map((sec) => {
                const active = draft.roundDurationSec === sec;
                return (
                  <button
                    key={sec}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      tapFeedback();
                      setDraft((prev) => ({ ...prev, roundDurationSec: sec }));
                    }}
                    className={`min-h-[40px] cursor-pointer rounded-xl border-2 px-3 font-mono-tabular text-sm font-bold transition-transform active:scale-95 ${
                      active
                        ? 'border-[var(--ink-primary)] text-white shadow-[0_3px_0_var(--ink-shadow)]'
                        : 'border-[var(--ink-primary)]/35 bg-[var(--surface-muted)] text-[var(--ink-primary)] hover:bg-white'
                    }`}
                    style={active ? { backgroundColor: accentColor } : undefined}
                  >
                    {sec}s
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 pt-1">
              <label
                htmlFor={customTimerId}
                className="text-xs font-bold text-[var(--ink-muted)]"
              >
                Custom (15–300s)
              </label>
              <input
                id={customTimerId}
                type="number"
                min={15}
                max={300}
                value={draft.roundDurationSec}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    roundDurationSec: Number(e.target.value),
                  }))
                }
                onBlur={() =>
                  setDraft((prev) => ({
                    ...prev,
                    roundDurationSec: Math.min(
                      300,
                      Math.max(15, Math.round(prev.roundDurationSec || 60))
                    ),
                  }))
                }
                className="tactile-input !w-24 !py-1.5 font-mono-tabular text-sm"
              />
            </div>
          </section>

          {/* Rounds per team */}
          <section className="space-y-2.5 rounded-[20px] border-[2.5px] border-[var(--ink-primary)] bg-[var(--surface-card)] p-4">
            <div className="flex items-center gap-2">
              <Repeat size={16} strokeWidth={2.75} className="text-[var(--ink-secondary)]" aria-hidden="true" />
              <label
                htmlFor={roundsInputId}
                className="font-display text-sm font-extrabold text-[var(--ink-primary)]"
              >
                Rounds per Team
              </label>
            </div>

            {isAlpha && draft.alphaEndCondition === 'COMPLETE_ALPHABET' ? (
              <div className="rounded-xl border-2 border-dashed border-[var(--accent-alpha)] bg-[var(--accent-alpha-tint)] p-3 text-xs font-bold text-[var(--ink-secondary)]">
                Race mode active: match finishes once a team completes{' '}
                <span className="font-mono-tabular">
                  {draft.alphaRangeStart}→{draft.alphaRangeEnd}
                </span>{' '}
                (round finishes evenly for all teams).
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Decrease rounds per team"
                  disabled={draft.roundsPerTeam <= 1}
                  onClick={() => {
                    tapFeedback();
                    setDraft((prev) => ({
                      ...prev,
                      roundsPerTeam: Math.max(1, prev.roundsPerTeam - 1),
                    }));
                  }}
                  className="tactile-btn tactile-btn-sm !min-h-[44px] !min-w-[44px]"
                >
                  −
                </button>
                <input
                  id={roundsInputId}
                  type="number"
                  min={1}
                  max={10}
                  value={draft.roundsPerTeam}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      roundsPerTeam: Math.min(10, Math.max(1, Number(e.target.value) || 1)),
                    }))
                  }
                  className="tactile-input !w-20 text-center font-mono-tabular text-lg font-extrabold"
                />
                <button
                  type="button"
                  aria-label="Increase rounds per team"
                  disabled={draft.roundsPerTeam >= 10}
                  onClick={() => {
                    tapFeedback();
                    setDraft((prev) => ({
                      ...prev,
                      roundsPerTeam: Math.min(10, prev.roundsPerTeam + 1),
                    }));
                  }}
                  className="tactile-btn tactile-btn-sm !min-h-[44px] !min-w-[44px]"
                >
                  +
                </button>
                <span className="text-xs font-semibold text-[var(--ink-muted)]">
                  turns each
                </span>
              </div>
            )}
          </section>
        </div>

        {/* Pass & Streak Scoring */}
        <div className="grid gap-4 sm:grid-cols-2">
          {/* Pass limit & penalty */}
          <section className="space-y-3 rounded-[20px] border-[2.5px] border-[var(--ink-primary)] bg-[var(--surface-card)] p-4">
            <div className="font-display text-sm font-extrabold text-[var(--ink-primary)]">
              Passes &amp; Penalty
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                aria-pressed={isUnlimitedPass}
                onClick={() => {
                  tapFeedback();
                  setDraft((prev) => ({ ...prev, passLimitPerRound: null }));
                }}
                className={`min-h-[40px] cursor-pointer rounded-xl border-2 px-3 text-xs font-extrabold ${
                  isUnlimitedPass
                    ? 'border-[var(--ink-primary)] bg-[var(--action-pass)] text-[var(--ink-primary)] shadow-[0_3px_0_var(--action-pass-shadow)]'
                    : 'border-[var(--ink-primary)]/35 bg-[var(--surface-muted)] text-[var(--ink-primary)]'
                }`}
              >
                Unlimited
              </button>

              <button
                type="button"
                aria-pressed={!isUnlimitedPass}
                onClick={() => {
                  tapFeedback();
                  setDraft((prev) => ({
                    ...prev,
                    passLimitPerRound: prev.passLimitPerRound ?? 3,
                  }));
                }}
                className={`min-h-[40px] cursor-pointer rounded-xl border-2 px-3 text-xs font-extrabold ${
                  !isUnlimitedPass
                    ? 'border-[var(--ink-primary)] bg-[var(--ink-primary)] text-white shadow-[0_3px_0_var(--ink-shadow)]'
                    : 'border-[var(--ink-primary)]/35 bg-[var(--surface-muted)] text-[var(--ink-primary)]'
                }`}
              >
                Limited
              </button>

              {!isUnlimitedPass && (
                <div className="flex items-center gap-1.5">
                  <label htmlFor={passLimitInputId} className="visually-hidden">
                    Pass limit per round
                  </label>
                  <input
                    id={passLimitInputId}
                    type="number"
                    min={0}
                    max={10}
                    value={draft.passLimitPerRound ?? 0}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        passLimitPerRound: Math.min(
                          10,
                          Math.max(0, Math.round(Number(e.target.value) || 0))
                        ),
                      }))
                    }
                    className="tactile-input !w-16 !py-1.5 text-center font-mono-tabular text-sm font-bold"
                  />
                  <span className="text-xs font-semibold text-[var(--ink-muted)]">/turn</span>
                </div>
              )}
            </div>

            <div>
              <div className="mb-1.5 text-xs font-bold text-[var(--ink-muted)]">
                Penalty per Pass
              </div>
              <SegmentedControl<number>
                ariaLabel="Pass penalty points"
                size="sm"
                fullWidth
                accentColor="var(--action-pass)"
                value={draft.passPenaltyPoints > 0 ? 1 : 0}
                onChange={(val) => {
                  tapFeedback();
                  setDraft((prev) => ({ ...prev, passPenaltyPoints: val }));
                }}
                options={[
                  { value: 0, label: '0 (Free)' },
                  { value: 1, label: '−1 Point' },
                ]}
              />
            </div>
          </section>

          {/* Streak Bonus */}
          <section className="space-y-3 rounded-[20px] border-[2.5px] border-[var(--ink-primary)] bg-[var(--surface-card)] p-4">
            <div className="flex items-center gap-2">
              <Flame size={16} strokeWidth={2.75} className="text-[var(--accent-charades)]" aria-hidden="true" />
              <span className="font-display text-sm font-extrabold text-[var(--ink-primary)]">
                Streak Bonus
              </span>
            </div>

            <div>
              <div className="mb-1.5 text-xs font-bold text-[var(--ink-muted)]">
                Trigger every N in a row
              </div>
              <SegmentedControl<number>
                ariaLabel="Streak bonus threshold"
                size="sm"
                fullWidth
                accentColor="var(--action-correct)"
                value={draft.streakBonusThreshold}
                onChange={(val) => {
                  tapFeedback();
                  setDraft((prev) => ({ ...prev, streakBonusThreshold: val }));
                }}
                options={[
                  { value: 0, label: 'Off' },
                  { value: 2, label: '2' },
                  { value: 3, label: '3' },
                  { value: 4, label: '4' },
                  { value: 5, label: '5' },
                ]}
              />
            </div>

            {draft.streakBonusThreshold > 0 && (
              <div>
                <div className="mb-1.5 text-xs font-bold text-[var(--ink-muted)]">
                  Bonus Award
                </div>
                <SegmentedControl<number>
                  ariaLabel="Streak bonus points"
                  size="sm"
                  fullWidth
                  accentColor="var(--accent-gold)"
                  value={draft.streakBonusPoints === 2 ? 2 : 1}
                  onChange={(val) => {
                    tapFeedback();
                    setDraft((prev) => ({ ...prev, streakBonusPoints: val }));
                  }}
                  options={[
                    { value: 1, label: '+1 Point' },
                    { value: 2, label: '+2 Points' },
                  ]}
                />
              </div>
            )}
          </section>
        </div>

        {/* Game 2 (ALPHA_CLUES) Specific Settings */}
        {isAlpha && (
          <section
            aria-label="Alpha One-Word rules"
            className="space-y-3.5 rounded-[22px] border-[2.5px] border-[var(--ink-primary)] bg-[var(--accent-alpha-tint)] p-4 shadow-[0_5px_0_var(--accent-alpha-shadow)]"
          >
            <div className="flex items-center gap-2">
              <Type size={18} strokeWidth={2.75} className="text-[var(--accent-alpha-shadow)]" aria-hidden="true" />
              <h2 className="font-display m-0 text-base font-extrabold text-[var(--ink-primary)]">
                Alpha One-Word Rules
              </h2>
            </div>

            <div>
              <div className="mb-1.5 text-xs font-extrabold tracking-wide text-[var(--ink-secondary)] uppercase">
                End Condition
              </div>
              <SegmentedControl<AlphaEndCondition>
                ariaLabel="Alpha end condition"
                fullWidth
                accentColor="var(--accent-alpha)"
                value={draft.alphaEndCondition}
                onChange={(val) => {
                  tapFeedback();
                  setDraft((prev) => ({ ...prev, alphaEndCondition: val }));
                }}
                options={[
                  {
                    value: 'FIXED_ROUNDS',
                    label: 'Fixed Rounds',
                    sublabel: `+${draft.alphaCompleteBonusPoints} wrap bonus`,
                  },
                  {
                    value: 'COMPLETE_ALPHABET',
                    label: 'Race A→Z',
                    sublabel: 'First team to finish wins',
                  },
                ]}
              />
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div>
                <label
                  htmlFor={alphaStartId}
                  className="mb-1 block text-xs font-bold text-[var(--ink-secondary)]"
                >
                  Start Letter
                </label>
                <select
                  id={alphaStartId}
                  value={draft.alphaRangeStart}
                  onChange={(e) => handleAlphaStartChange(e.target.value)}
                  className="tactile-input font-mono-tabular text-base font-extrabold"
                >
                  {ALPHABET.map((letter) => (
                    <option key={letter} value={letter}>
                      {letter}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor={alphaEndId}
                  className="mb-1 block text-xs font-bold text-[var(--ink-secondary)]"
                >
                  End Letter
                </label>
                <select
                  id={alphaEndId}
                  value={draft.alphaRangeEnd}
                  onChange={(e) => handleAlphaEndChange(e.target.value)}
                  className="tactile-input font-mono-tabular text-base font-extrabold"
                >
                  {ALPHABET.map((letter) => (
                    <option key={letter} value={letter}>
                      {letter}
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-span-2 sm:col-span-1">
                <label
                  htmlFor={alphaBonusId}
                  className="mb-1 block text-xs font-bold text-[var(--ink-secondary)]"
                >
                  Wrap Bonus (0–10)
                </label>
                <input
                  id={alphaBonusId}
                  type="number"
                  min={0}
                  max={10}
                  disabled={draft.alphaEndCondition === 'COMPLETE_ALPHABET'}
                  value={draft.alphaCompleteBonusPoints}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      alphaCompleteBonusPoints: Math.min(
                        10,
                        Math.max(0, Math.round(Number(e.target.value) || 0))
                      ),
                    }))
                  }
                  className="tactile-input font-mono-tabular text-base font-extrabold disabled:opacity-50"
                />
              </div>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              <TogglePill
                checked={draft.alphaAdvanceOnPass}
                onChange={(checked) => {
                  tapFeedback();
                  setDraft((prev) => ({ ...prev, alphaAdvanceOnPass: checked }));
                }}
                label="Advance letter on Pass"
                description="Skip to next letter when passing"
                accentColor="var(--accent-alpha)"
              />
              <TogglePill
                checked={draft.alphaResetPerRound}
                onChange={(checked) => {
                  tapFeedback();
                  setDraft((prev) => ({ ...prev, alphaResetPerRound: checked }));
                }}
                label="Reset A→Z each round"
                description="Restart from start letter every turn"
                accentColor="var(--accent-alpha)"
              />
            </div>
          </section>
        )}

        {/* Difficulty Filter Pills */}
        <section className="space-y-2">
          <div className="flex items-center gap-2">
            <Sparkles size={15} strokeWidth={2.75} className="text-[var(--ink-secondary)]" aria-hidden="true" />
            <span className="text-xs font-extrabold tracking-wider text-[var(--ink-muted)] uppercase">
              Difficulty Filter
            </span>
          </div>
          <div role="group" aria-label="Difficulty tiers" className="flex flex-wrap gap-2">
            {(['EASY', 'MEDIUM', 'HARD'] as Difficulty[]).map((tier) => {
              const active = draft.difficultyTiers.includes(tier);
              const meta = DIFFICULTY_META[tier];
              return (
                <button
                  key={tier}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleDifficulty(tier)}
                  className={`inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full border-[2.5px] px-4 text-sm font-extrabold transition-transform active:scale-95 ${
                    active
                      ? 'border-[var(--ink-primary)] shadow-[0_4px_0_var(--ink-shadow)]'
                      : 'border-[var(--ink-primary)]/35 bg-white text-[var(--ink-muted)]'
                  }`}
                  style={
                    active
                      ? { backgroundColor: meta.tint, color: 'var(--ink-primary)' }
                      : undefined
                  }
                >
                  <span
                    aria-hidden="true"
                    className="flex h-5 w-5 items-center justify-center rounded-full border-[2px] border-[var(--ink-primary)]"
                    style={{ backgroundColor: active ? meta.color : '#FFFFFF' }}
                  >
                    {active && <Check size={12} strokeWidth={3.5} className="text-white" />}
                  </span>
                  {meta.label}
                </button>
              );
            })}
          </div>
        </section>

        {/* Word Packs Checkboxes */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-extrabold tracking-wider text-[var(--ink-muted)] uppercase">
              Word Packs ({draft.mode === 'CHARADES' ? 'Charades' : 'Alpha Clues'})
            </div>
            <button
              type="button"
              onClick={() => {
                tapFeedback();
                setDraft((prev) => ({
                  ...prev,
                  selectedPackIds: packs.map((p) => p.id),
                }));
              }}
              className="cursor-pointer text-xs font-extrabold text-[var(--accent-alpha)] underline-offset-2 hover:underline"
            >
              Select all
            </button>
          </div>

          {loadingPacks && packs.length === 0 ? (
            <div className="rounded-2xl border-2 border-dashed border-[var(--ink-primary)]/30 p-4 text-center text-sm font-semibold text-[var(--ink-muted)]">
              Loading word packs...
            </div>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {packs.map((pack) => {
                const checked = draft.selectedPackIds.includes(pack.id);
                const matchingCount = pack.words.filter((w) =>
                  draft.difficultyTiers.includes(w.difficulty)
                ).length;
                const checkboxId = `setup-pack-${pack.id}`;

                return (
                  <label
                    key={pack.id}
                    htmlFor={checkboxId}
                    className={`flex min-h-[60px] cursor-pointer items-start gap-3 rounded-2xl border-[2.5px] p-3 transition-colors ${
                      checked
                        ? 'border-[var(--ink-primary)] bg-white shadow-[0_4px_0_var(--ink-shadow)]'
                        : 'border-[var(--ink-primary)]/35 bg-[var(--surface-muted)] hover:bg-white'
                    }`}
                  >
                    <input
                      id={checkboxId}
                      type="checkbox"
                      checked={checked}
                      onChange={() => togglePack(pack.id)}
                      className="mt-1 h-5 w-5 shrink-0 cursor-pointer accent-[var(--ink-primary)]"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold text-sm text-[var(--ink-primary)]">
                          {pack.name}
                        </span>
                        {!pack.isBuiltIn && (
                          <span className="rounded-full border border-[var(--ink-primary)] bg-[var(--accent-gold-tint)] px-1.5 py-0.5 text-[10px] font-extrabold text-[var(--ink-primary)]">
                            CUSTOM
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 font-mono-tabular text-xs font-semibold text-[var(--ink-muted)]">
                        {matchingCount} matching · {pack.words.length} total
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </ModalSheet>
  );
}
