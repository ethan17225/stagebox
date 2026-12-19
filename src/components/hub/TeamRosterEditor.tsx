import { useState, type JSX } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bird,
  Bot,
  Check,
  Crown,
  Gem,
  Pencil,
  Plus,
  Rocket,
  RotateCcw,
  Sprout,
  Star,
  Trash2,
  Zap,
} from 'lucide-react';
import { ModalSheet } from '@/components/ui/ModalSheet';
import { TactileButton } from '@/components/ui/TactileButton';
import { audioEngine } from '@/engine/audioEngine';
import { haptics } from '@/engine/haptics';
import { MAX_TEAMS, MIN_TEAMS, useTeamStore } from '@/store/useTeamStore';
import { useToastStore } from '@/store/useToastStore';
import {
  TEAM_COLORS,
  TEAM_COLOR_LIST,
  TOTEM_LIST,
  TOTEM_META,
  type TotemId,
} from '@/types/game';

export interface TotemIconProps {
  totemId: TotemId;
  size?: number;
  className?: string;
}

export function TotemIcon({
  totemId,
  size = 16,
  className = '',
}: TotemIconProps): JSX.Element {
  const common = { size, strokeWidth: 2.5, className, 'aria-hidden': true as const };
  switch (totemId) {
    case 'ROCKET':
      return <Rocket {...common} />;
    case 'CROWN':
      return <Crown {...common} />;
    case 'BOLT':
      return <Zap {...common} />;
    case 'STAR':
      return <Star {...common} />;
    case 'ROBOT':
      return <Bot {...common} />;
    case 'GEM':
      return <Gem {...common} />;
    case 'CACTUS':
      return <Sprout {...common} />;
    case 'DUCK':
      return <Bird {...common} />;
  }
}

export interface TeamRosterEditorProps {
  compact?: boolean;
}

export function TeamRosterEditor({
  compact = false,
}: TeamRosterEditorProps): JSX.Element {
  const teams = useTeamStore((s) => s.teams);
  const addTeam = useTeamStore((s) => s.addTeam);
  const updateTeam = useTeamStore((s) => s.updateTeam);
  const removeTeam = useTeamStore((s) => s.removeTeam);
  const reorderTeams = useTeamStore((s) => s.reorderTeams);
  const resetTeams = useTeamStore((s) => s.resetTeams);
  const pushToast = useToastStore((s) => s.pushToast);

  const [editorOpen, setEditorOpen] = useState(false);
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);

  const canAdd = teams.length < MAX_TEAMS;
  const canRemove = teams.length > MIN_TEAMS;

  const handleQuickAdd = () => {
    audioEngine.unlock();
    const created = addTeam();
    if (created) {
      audioEngine.playCorrect(1);
      haptics.tap();
      setSelectedTeamId(created.id);
      pushToast({ message: `Added ${created.name}`, tone: 'success', durationMs: 1800 });
    }
  };

  const openEditorFor = (teamId: string | null) => {
    audioEngine.unlock();
    audioEngine.playUiTap();
    haptics.tap();
    setSelectedTeamId(teamId);
    setEditorOpen(true);
  };

  const focusedTeam =
    teams.find((t) => t.id === selectedTeamId) ?? teams[0] ?? null;
  const focusedIndex = focusedTeam
    ? teams.findIndex((t) => t.id === focusedTeam.id)
    : -1;

  return (
    <section aria-label="Teams on stage" className="w-full">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="font-display m-0 text-sm font-extrabold tracking-wide text-[var(--ink-secondary)] uppercase">
            Teams
          </h2>
          <span className="rounded-full border-[1.5px] border-[var(--ink-primary)] bg-white px-2 py-0.5 font-mono-tabular text-[11px] font-bold text-[var(--ink-primary)]">
            {teams.length}/{MAX_TEAMS}
          </span>
        </div>

        <button
          type="button"
          onClick={() => openEditorFor(teams[0]?.id ?? null)}
          className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full border-2 border-[var(--ink-primary)] bg-white px-3 text-xs font-extrabold text-[var(--ink-primary)] shadow-[0_3px_0_var(--ink-shadow)] transition-transform duration-100 active:translate-y-0.5"
        >
          <Pencil size={13} strokeWidth={2.75} aria-hidden="true" />
          Edit Teams
        </button>
      </div>

      {/* Horizontal teams-only strip */}
      <div className="stagebox-scroll flex items-center gap-2 overflow-x-auto pb-2">
        {teams.map((team) => {
          const color = TEAM_COLORS[team.colorId];
          return (
            <button
              key={team.id}
              type="button"
              onClick={() => openEditorFor(team.id)}
              aria-label={`Edit team ${team.name} (${TOTEM_META[team.totemId].label})`}
              className={`inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-full border-[2.5px] border-[var(--ink-primary)] bg-white shadow-[0_4px_0_var(--ink-shadow)] transition-transform duration-100 active:translate-y-0.5 ${
                compact ? 'min-h-[42px] py-1 pr-3 pl-1.5' : 'min-h-[46px] py-1.5 pr-3.5 pl-1.5'
              }`}
            >
              <span
                aria-hidden="true"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-[var(--ink-primary)]"
                style={{ backgroundColor: color.hex, color: color.onColor }}
              >
                <TotemIcon totemId={team.totemId} size={14} />
              </span>
              <span className="max-w-[140px] truncate text-sm font-extrabold text-[var(--ink-primary)]">
                {team.name}
              </span>
            </button>
          );
        })}

        {canAdd && (
          <button
            type="button"
            onClick={handleQuickAdd}
            aria-label="Add another team"
            className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border-[2.5px] border-dashed border-[var(--ink-primary)] bg-[var(--stage-cream-warm)] font-extrabold text-[var(--ink-primary)] transition-transform duration-100 hover:bg-white active:scale-95 ${
              compact ? 'min-h-[42px] px-3 text-xs' : 'min-h-[46px] px-3.5 text-sm'
            }`}
          >
            <Plus size={16} strokeWidth={3} aria-hidden="true" />
            Add Team
          </button>
        )}
      </div>

      {/* Team Studio Modal */}
      <ModalSheet
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title="Team Studio"
        subtitle="Changes sync live with the 3D totem turntable behind this sheet."
        wide
        footer={
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <TactileButton
                variant="neutral"
                size="sm"
                disabled={!canAdd}
                onClick={handleQuickAdd}
              >
                <Plus size={16} strokeWidth={2.75} aria-hidden="true" />
                Add Team ({teams.length}/{MAX_TEAMS})
              </TactileButton>
              <TactileButton
                variant="neutral"
                size="sm"
                onClick={() => {
                  audioEngine.unlock();
                  audioEngine.playUiTap();
                  haptics.tap();
                  resetTeams();
                  setSelectedTeamId(null);
                  pushToast({ message: 'Teams reset to defaults', tone: 'info', durationMs: 1800 });
                }}
                aria-label="Reset teams to defaults"
              >
                <RotateCcw size={14} strokeWidth={2.5} aria-hidden="true" />
                Reset
              </TactileButton>
            </div>
            <TactileButton
              variant="primary"
              size="md"
              onClick={() => {
                audioEngine.unlock();
                audioEngine.playUiTap();
                haptics.tap();
                setEditorOpen(false);
              }}
            >
              Done
            </TactileButton>
          </div>
        }
      >
        <div className="grid gap-4 md:grid-cols-[minmax(0,220px)_1fr]">
          {/* Turn order list */}
          <div className="space-y-2">
            <div className="text-xs font-extrabold tracking-wider text-[var(--ink-muted)] uppercase">
              Turn Order ({MIN_TEAMS}–{MAX_TEAMS})
            </div>
            <div className="space-y-2">
              {teams.map((team, idx) => {
                const color = TEAM_COLORS[team.colorId];
                const isSelected = focusedTeam?.id === team.id;
                return (
                  <button
                    key={team.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      audioEngine.unlock();
                      audioEngine.playUiTap();
                      haptics.tap();
                      setSelectedTeamId(team.id);
                    }}
                    className={`flex min-h-[48px] w-full cursor-pointer items-center gap-2.5 rounded-2xl border-[2.5px] px-3 py-2 text-left transition-transform duration-100 active:scale-[0.98] ${
                      isSelected
                        ? 'border-[var(--ink-primary)] bg-white shadow-[0_4px_0_var(--ink-shadow)]'
                        : 'border-[var(--ink-primary)]/40 bg-[var(--surface-muted)] hover:bg-white'
                    }`}
                  >
                    <span className="font-mono-tabular text-xs font-extrabold text-[var(--ink-muted)]">
                      {idx + 1}
                    </span>
                    <span
                      aria-hidden="true"
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-[var(--ink-primary)]"
                      style={{ backgroundColor: color.hex, color: color.onColor }}
                    >
                      <TotemIcon totemId={team.totemId} size={14} />
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm font-extrabold text-[var(--ink-primary)]">
                      {team.name || `Team ${idx + 1}`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active team editor */}
          {focusedTeam && (
            <div className="space-y-4 rounded-[22px] border-[2.5px] border-[var(--ink-primary)] bg-[var(--surface-card)] p-4 shadow-[0_5px_0_rgba(27,26,36,0.12)]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className="flex h-10 w-10 items-center justify-center rounded-2xl border-[2.5px] border-[var(--ink-primary)] shadow-[0_3px_0_rgba(27,26,36,0.18)]"
                    style={{
                      backgroundColor: TEAM_COLORS[focusedTeam.colorId].hex,
                      color: TEAM_COLORS[focusedTeam.colorId].onColor,
                    }}
                  >
                    <TotemIcon totemId={focusedTeam.totemId} size={20} />
                  </span>
                  <div>
                    <div className="text-xs font-extrabold tracking-wide text-[var(--ink-muted)] uppercase">
                      Slot #{focusedIndex + 1}
                    </div>
                    <div className="font-display text-lg font-extrabold text-[var(--ink-primary)]">
                      {focusedTeam.name || 'Unnamed Team'}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={focusedIndex <= 0}
                    aria-label={`Move ${focusedTeam.name} up in turn order`}
                    onClick={() => {
                      audioEngine.unlock();
                      audioEngine.playUiTap();
                      haptics.tap();
                      reorderTeams(focusedIndex, focusedIndex - 1);
                    }}
                    className="tactile-btn tactile-btn-sm !min-h-[40px] !min-w-[40px] !p-0"
                  >
                    <ArrowUp size={16} strokeWidth={2.75} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={focusedIndex >= teams.length - 1}
                    aria-label={`Move ${focusedTeam.name} down in turn order`}
                    onClick={() => {
                      audioEngine.unlock();
                      audioEngine.playUiTap();
                      haptics.tap();
                      reorderTeams(focusedIndex, focusedIndex + 1);
                    }}
                    className="tactile-btn tactile-btn-sm !min-h-[40px] !min-w-[40px] !p-0"
                  >
                    <ArrowDown size={16} strokeWidth={2.75} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={!canRemove}
                    aria-label={`Remove team ${focusedTeam.name}`}
                    onClick={() => {
                      audioEngine.unlock();
                      audioEngine.playPass();
                      haptics.pass();
                      const nextTeam =
                        teams[focusedIndex + 1] ?? teams[focusedIndex - 1] ?? null;
                      removeTeam(focusedTeam.id);
                      if (nextTeam) setSelectedTeamId(nextTeam.id);
                    }}
                    className="tactile-btn tactile-btn-sm !min-h-[40px] !min-w-[40px] !p-0"
                    style={{
                      ['--btn-bg' as string]: 'var(--action-urgent-tint)',
                      ['--btn-fg' as string]: 'var(--action-urgent-shadow)',
                      ['--btn-shadow' as string]: 'var(--action-urgent-shadow)',
                    }}
                  >
                    <Trash2 size={16} strokeWidth={2.5} aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Team name input */}
              <div>
                <label
                  htmlFor={`team-name-${focusedTeam.id}`}
                  className="mb-1.5 block text-xs font-extrabold tracking-wide text-[var(--ink-muted)] uppercase"
                >
                  Team Name
                </label>
                <input
                  id={`team-name-${focusedTeam.id}`}
                  type="text"
                  maxLength={28}
                  value={focusedTeam.name}
                  placeholder="Enter team name..."
                  onChange={(e) =>
                    updateTeam(focusedTeam.id, { name: e.target.value })
                  }
                  className="tactile-input text-base font-bold"
                />
              </div>

              {/* Color swatches */}
              <div>
                <div className="mb-2 text-xs font-extrabold tracking-wide text-[var(--ink-muted)] uppercase">
                  Team Color
                </div>
                <div
                  role="group"
                  aria-label="Choose team color"
                  className="grid grid-cols-4 gap-2 sm:grid-cols-8"
                >
                  {TEAM_COLOR_LIST.map((colorId) => {
                    const meta = TEAM_COLORS[colorId];
                    const active = focusedTeam.colorId === colorId;
                    return (
                      <button
                        key={colorId}
                        type="button"
                        aria-label={`${meta.label} color`}
                        aria-pressed={active}
                        onClick={() => {
                          audioEngine.unlock();
                          audioEngine.playUiTap();
                          haptics.tap();
                          updateTeam(focusedTeam.id, { colorId });
                        }}
                        className={`flex h-11 cursor-pointer items-center justify-center rounded-xl border-[2.5px] transition-transform duration-100 active:scale-95 ${
                          active
                            ? 'border-[var(--ink-primary)] ring-2 ring-[var(--ink-primary)] ring-offset-2'
                            : 'border-[var(--ink-primary)]/40 hover:border-[var(--ink-primary)]'
                        }`}
                        style={{
                          backgroundColor: meta.hex,
                          color: meta.onColor,
                          boxShadow: active ? `0 4px 0 ${meta.shadow}` : '0 2px 0 rgba(27,26,36,0.2)',
                        }}
                      >
                        {active && <Check size={18} strokeWidth={3.5} aria-hidden="true" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3D Totem picker */}
              <div>
                <div className="mb-2 text-xs font-extrabold tracking-wide text-[var(--ink-muted)] uppercase">
                  3D Stage Totem
                </div>
                <div
                  role="group"
                  aria-label="Choose 3D team totem"
                  className="grid grid-cols-2 gap-2 sm:grid-cols-4"
                >
                  {TOTEM_LIST.map((totemId) => {
                    const meta = TOTEM_META[totemId];
                    const active = focusedTeam.totemId === totemId;
                    const activeColor = TEAM_COLORS[focusedTeam.colorId];
                    return (
                      <button
                        key={totemId}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          audioEngine.unlock();
                          audioEngine.playUiTap();
                          haptics.tap();
                          updateTeam(focusedTeam.id, { totemId });
                        }}
                        className={`flex min-h-[58px] cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-[2.5px] px-2 py-2 transition-transform duration-100 active:scale-95 ${
                          active
                            ? 'border-[var(--ink-primary)] shadow-[0_4px_0_var(--ink-shadow)]'
                            : 'border-[var(--ink-primary)]/35 bg-[var(--surface-muted)] hover:bg-white'
                        }`}
                        style={
                          active
                            ? {
                                backgroundColor: activeColor.tint,
                              }
                            : undefined
                        }
                      >
                        <TotemIcon totemId={totemId} size={20} />
                        <span className="text-xs font-extrabold text-[var(--ink-primary)]">
                          {meta.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </ModalSheet>
    </section>
  );
}
