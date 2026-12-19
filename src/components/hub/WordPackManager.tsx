import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type JSX,
} from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Download,
  Lock,
  Pencil,
  Plus,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { ModalSheet } from '@/components/ui/ModalSheet';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { TactileButton } from '@/components/ui/TactileButton';
import { audioEngine } from '@/engine/audioEngine';
import { haptics } from '@/engine/haptics';
import {
  deleteCustomPack,
  exportPacksJson,
  getAllWordPacks,
  importPacksJson,
  parseBulkWordLines,
  saveCustomPack,
} from '@/persistence/db';
import { useToastStore } from '@/store/useToastStore';
import type { Difficulty, GameMode, WordPack } from '@/types/game';

export interface WordPackManagerProps {
  open: boolean;
  onClose: () => void;
}

type StudioTab = 'BROWSE' | 'EDITOR';
type PackMode = GameMode | 'BOTH';

function tapFeedback(): void {
  audioEngine.unlock();
  audioEngine.playUiTap();
  haptics.tap();
}

function formatModeBadge(mode: PackMode): { label: string; bg: string; fg: string } {
  if (mode === 'CHARADES') {
    return {
      label: 'Charades',
      bg: 'var(--accent-charades-tint)',
      fg: 'var(--accent-charades-shadow)',
    };
  }
  if (mode === 'ALPHA_CLUES') {
    return {
      label: 'Alpha Clues',
      bg: 'var(--accent-alpha-tint)',
      fg: 'var(--accent-alpha-shadow)',
    };
  }
  return {
    label: 'Both Modes',
    bg: 'var(--accent-gold-tint)',
    fg: 'var(--ink-primary)',
  };
}

export function WordPackManager({
  open,
  onClose,
}: WordPackManagerProps): JSX.Element {
  const pushToast = useToastStore((s) => s.pushToast);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [tab, setTab] = useState<StudioTab>('BROWSE');
  const [packs, setPacks] = useState<WordPack[]>([]);
  const [loading, setLoading] = useState(false);
  const [expandedPackId, setExpandedPackId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Editor state
  const [editingPackId, setEditingPackId] = useState<string | null>(null);
  const [packName, setPackName] = useState('');
  const [packDescription, setPackDescription] = useState('');
  const [packMode, setPackMode] = useState<PackMode>('BOTH');
  const [defaultCategory, setDefaultCategory] = useState('Custom');
  const [defaultDifficulty, setDefaultDifficulty] = useState<Difficulty>('MEDIUM');
  const [bulkText, setBulkText] = useState('');
  const [saving, setSaving] = useState(false);

  const nameId = useId();
  const descId = useId();
  const categoryId = useId();
  const bulkId = useId();

  const refreshPacks = async () => {
    setLoading(true);
    try {
      const all = await getAllWordPacks();
      setPacks(all);
    } catch {
      pushToast({ message: 'Could not load word packs', tone: 'urgent' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    setTab('BROWSE');
    setConfirmDeleteId(null);
    void refreshPacks();
  }, [open]);

  const parsedPreview = useMemo(
    () =>
      parseBulkWordLines(bulkText, {
        mode: packMode,
        category: defaultCategory,
        difficulty: defaultDifficulty,
        packPrefix: editingPackId ?? (packName || 'custom'),
      }),
    [bulkText, packMode, defaultCategory, defaultDifficulty, editingPackId, packName]
  );

  const resetEditor = () => {
    setEditingPackId(null);
    setPackName('');
    setPackDescription('');
    setPackMode('BOTH');
    setDefaultCategory('Custom');
    setDefaultDifficulty('MEDIUM');
    setBulkText('');
  };

  const openCreateEditor = () => {
    tapFeedback();
    resetEditor();
    setTab('EDITOR');
  };

  const openEditPack = (pack: WordPack) => {
    tapFeedback();
    setEditingPackId(pack.id);
    setPackName(pack.name);
    setPackDescription(pack.description ?? '');
    setPackMode(pack.mode);
    setDefaultCategory(pack.words[0]?.category ?? 'Custom');
    setDefaultDifficulty(pack.words[0]?.difficulty ?? 'MEDIUM');
    setBulkText(
      pack.words
        .map((w) => (w.meaningVi ? `${w.text} | ${w.meaningVi}` : w.text))
        .join('\n')
    );
    setTab('EDITOR');
  };

  const handleSavePack = async () => {
    const trimmedName = packName.trim();
    if (!trimmedName) {
      pushToast({ message: 'Enter a pack name first', tone: 'warn' });
      return;
    }
    if (parsedPreview.length === 0) {
      pushToast({ message: 'Add at least one word to save', tone: 'warn' });
      return;
    }

    tapFeedback();
    setSaving(true);
    try {
      const slug = trimmedName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 24);
      const id = editingPackId ?? `custom-${slug || 'pack'}-${Date.now().toString(36)}`;
      await saveCustomPack({
        id,
        name: trimmedName,
        description: packDescription.trim() || undefined,
        mode: packMode,
        words: parsedPreview,
      });
      await refreshPacks();
      pushToast({
        message: editingPackId
          ? `Updated "${trimmedName}" (${parsedPreview.length} words)`
          : `Created "${trimmedName}" (${parsedPreview.length} words)`,
        tone: 'success',
      });
      resetEditor();
      setTab('BROWSE');
    } catch {
      pushToast({ message: 'Failed to save custom pack', tone: 'urgent' });
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePack = async (pack: WordPack) => {
    tapFeedback();
    try {
      await deleteCustomPack(pack.id);
      setConfirmDeleteId(null);
      await refreshPacks();
      pushToast({ message: `Deleted "${pack.name}"`, tone: 'info' });
    } catch {
      pushToast({ message: 'Could not delete pack', tone: 'urgent' });
    }
  };

  const handleExportJson = async () => {
    tapFeedback();
    try {
      const customCount = packs.filter((p) => !p.isBuiltIn).length;
      const json = await exportPacksJson();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `stagebox-custom-packs-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      pushToast({
        message:
          customCount > 0
            ? `Exported ${customCount} custom ${customCount === 1 ? 'pack' : 'packs'}`
            : 'Exported empty pack template JSON',
        tone: 'success',
      });
    } catch {
      pushToast({ message: 'Export failed', tone: 'urgent' });
    }
  };

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const result = await importPacksJson(text);
      await refreshPacks();
      if (result.imported > 0) {
        audioEngine.playCorrect(1);
        pushToast({
          message: `Imported ${result.imported} ${result.imported === 1 ? 'pack' : 'packs'}${
            result.skipped > 0 ? ` (${result.skipped} skipped)` : ''
          }`,
          tone: 'success',
        });
      } else {
        pushToast({
          message: result.errors[0] ?? 'No valid packs found in JSON',
          tone: 'urgent',
        });
      }
    } catch {
      pushToast({ message: 'Could not read JSON file', tone: 'urgent' });
    }
  };

  const builtInPacks = packs.filter((p) => p.isBuiltIn);
  const customPacks = packs.filter((p) => !p.isBuiltIn);

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title="Word Studio"
      subtitle="Browse built-in decks or craft custom bilingual word packs."
      wide
      footer={
        tab === 'EDITOR' ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono-tabular text-xs font-bold text-[var(--ink-muted)]">
              {parsedPreview.length} parsed {parsedPreview.length === 1 ? 'word' : 'words'}
            </span>
            <div className="flex items-center gap-2">
              <TactileButton
                variant="neutral"
                size="md"
                onClick={() => {
                  tapFeedback();
                  resetEditor();
                  setTab('BROWSE');
                }}
              >
                Cancel
              </TactileButton>
              <TactileButton
                variant="correct"
                size="md"
                disabled={saving || parsedPreview.length === 0 || !packName.trim()}
                onClick={() => void handleSavePack()}
              >
                <Save size={17} strokeWidth={2.75} aria-hidden="true" />
                {editingPackId ? 'Update Pack' : 'Save Pack'}
              </TactileButton>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <TactileButton
                variant="neutral"
                size="sm"
                onClick={() => void handleExportJson()}
              >
                <Download size={15} strokeWidth={2.75} aria-hidden="true" />
                Export JSON
              </TactileButton>
              <TactileButton
                variant="neutral"
                size="sm"
                onClick={() => {
                  tapFeedback();
                  fileInputRef.current?.click();
                }}
              >
                <Upload size={15} strokeWidth={2.75} aria-hidden="true" />
                Import JSON
              </TactileButton>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={(e) => void handleImportFile(e)}
                className="visually-hidden"
                aria-label="Import word packs JSON file"
              />
            </div>

            <TactileButton
              variant="primary"
              size="md"
              onClick={onClose}
            >
              Done
            </TactileButton>
          </div>
        )
      }
    >
      <div className="space-y-4">
        {/* Top view switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <SegmentedControl<StudioTab>
            ariaLabel="Word Studio views"
            size="sm"
            value={tab}
            onChange={(next) => {
              tapFeedback();
              if (next === 'EDITOR' && tab !== 'EDITOR') {
                resetEditor();
              }
              setTab(next);
            }}
            options={[
              { value: 'BROWSE', label: `Browse Packs (${packs.length})` },
              {
                value: 'EDITOR',
                label: editingPackId ? 'Edit Pack' : '+ New Custom Pack',
              },
            ]}
          />

          {tab === 'BROWSE' && (
            <TactileButton variant="alpha" size="sm" onClick={openCreateEditor}>
              <Plus size={16} strokeWidth={3} aria-hidden="true" />
              New Pack
            </TactileButton>
          )}
        </div>

        {tab === 'BROWSE' ? (
          <div className="space-y-5">
            {loading && packs.length === 0 ? (
              <div className="rounded-2xl border-2 border-dashed border-[var(--ink-primary)]/30 p-6 text-center text-sm font-semibold text-[var(--ink-muted)]">
                Loading studio packs...
              </div>
            ) : (
              <>
                {/* Custom Packs */}
                <section aria-label="Custom packs" className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display m-0 text-sm font-extrabold tracking-wide text-[var(--ink-secondary)] uppercase">
                      Custom Packs ({customPacks.length})
                    </h2>
                  </div>

                  {customPacks.length === 0 ? (
                    <div className="flex flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-[var(--ink-primary)]/30 bg-[var(--surface-card)] px-4 py-6 text-center">
                      <BookOpen size={24} className="text-[var(--ink-muted)]" aria-hidden="true" />
                      <div className="text-sm font-bold text-[var(--ink-primary)]">
                        No custom packs yet
                      </div>
                      <p className="m-0 max-w-sm text-xs font-medium text-[var(--ink-muted)]">
                        Paste words in bulk with optional Vietnamese meanings (
                        <code className="font-mono">English | Nghĩa tiếng Việt</code>) or import a JSON file.
                      </p>
                      <TactileButton variant="gold" size="sm" onClick={openCreateEditor}>
                        <Plus size={15} strokeWidth={3} aria-hidden="true" />
                        Create First Pack
                      </TactileButton>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {customPacks.map((pack) => {
                        const badge = formatModeBadge(pack.mode);
                        const isExpanded = expandedPackId === pack.id;
                        const isConfirming = confirmDeleteId === pack.id;
                        return (
                          <div
                            key={pack.id}
                            className="rounded-2xl border-[2.5px] border-[var(--ink-primary)] bg-[var(--surface-card)] p-3.5 shadow-[0_4px_0_var(--ink-shadow)]"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="font-display text-base font-extrabold text-[var(--ink-primary)]">
                                    {pack.name}
                                  </span>
                                  <span
                                    className="rounded-full border border-[var(--ink-primary)] px-2 py-0.5 text-[10px] font-extrabold uppercase"
                                    style={{ backgroundColor: badge.bg, color: badge.fg }}
                                  >
                                    {badge.label}
                                  </span>
                                  <span className="rounded-full border border-[var(--ink-primary)]/40 bg-[var(--surface-muted)] px-2 py-0.5 font-mono-tabular text-[11px] font-bold">
                                    {pack.words.length} words
                                  </span>
                                </div>
                                {pack.description && (
                                  <p className="m-0 mt-1 text-xs font-medium text-[var(--ink-muted)]">
                                    {pack.description}
                                  </p>
                                )}
                              </div>

                              <div className="flex items-center gap-1.5">
                                {isConfirming ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        tapFeedback();
                                        setConfirmDeleteId(null);
                                      }}
                                      className="tactile-btn tactile-btn-sm !min-h-[38px] text-xs"
                                    >
                                      Cancel
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void handleDeletePack(pack)}
                                      className="tactile-btn tactile-btn-sm !min-h-[38px] text-xs"
                                      style={{
                                        ['--btn-bg' as string]: 'var(--action-urgent)',
                                        ['--btn-fg' as string]: '#FFFFFF',
                                        ['--btn-shadow' as string]: 'var(--action-urgent-shadow)',
                                      }}
                                    >
                                      Confirm Delete
                                    </button>
                                  </>
                                ) : (
                                  <>
                                    <button
                                      type="button"
                                      aria-label={`Edit pack ${pack.name}`}
                                      onClick={() => openEditPack(pack)}
                                      className="tactile-btn tactile-btn-sm !min-h-[38px] !min-w-[38px] !p-0"
                                    >
                                      <Pencil size={15} strokeWidth={2.5} aria-hidden="true" />
                                    </button>
                                    <button
                                      type="button"
                                      aria-label={`Delete pack ${pack.name}`}
                                      onClick={() => {
                                        tapFeedback();
                                        setConfirmDeleteId(pack.id);
                                      }}
                                      className="tactile-btn tactile-btn-sm !min-h-[38px] !min-w-[38px] !p-0"
                                      style={{
                                        ['--btn-bg' as string]: 'var(--action-urgent-tint)',
                                        ['--btn-fg' as string]: 'var(--action-urgent-shadow)',
                                        ['--btn-shadow' as string]: 'var(--action-urgent-shadow)',
                                      }}
                                    >
                                      <Trash2 size={15} strokeWidth={2.5} aria-hidden="true" />
                                    </button>
                                    <button
                                      type="button"
                                      aria-expanded={isExpanded}
                                      aria-label={isExpanded ? `Hide preview of ${pack.name}` : `Preview words in ${pack.name}`}
                                      onClick={() => {
                                        tapFeedback();
                                        setExpandedPackId(isExpanded ? null : pack.id);
                                      }}
                                      className="tactile-btn tactile-btn-sm !min-h-[38px] !min-w-[38px] !p-0"
                                    >
                                      {isExpanded ? (
                                        <ChevronUp size={16} strokeWidth={2.75} aria-hidden="true" />
                                      ) : (
                                        <ChevronDown size={16} strokeWidth={2.75} aria-hidden="true" />
                                      )}
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>

                            {isExpanded && (
                              <div className="mt-3 grid gap-1.5 border-t-2 border-dashed border-[var(--ink-primary)]/20 pt-3 sm:grid-cols-2">
                                {pack.words.slice(0, 12).map((w) => (
                                  <div
                                    key={w.id}
                                    className="flex items-baseline justify-between gap-2 rounded-xl bg-[var(--surface-muted)] px-2.5 py-1.5 text-xs"
                                  >
                                    <span className="font-bold text-[var(--ink-primary)]">
                                      {w.text}
                                    </span>
                                    {w.meaningVi && (
                                      <span lang="vi" className="truncate font-medium text-[var(--ink-muted)]">
                                        {w.meaningVi}
                                      </span>
                                    )}
                                  </div>
                                ))}
                                {pack.words.length > 12 && (
                                  <div className="text-xs font-semibold text-[var(--ink-muted)] sm:col-span-2">
                                    +{pack.words.length - 12} more words
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>

                {/* Built-in Packs (Read-Only) */}
                <section aria-label="Built-in packs" className="space-y-2.5">
                  <h2 className="font-display m-0 text-sm font-extrabold tracking-wide text-[var(--ink-secondary)] uppercase">
                    Built-In Studio Packs ({builtInPacks.length})
                  </h2>

                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {builtInPacks.map((pack) => {
                      const badge = formatModeBadge(pack.mode);
                      const isExpanded = expandedPackId === pack.id;
                      return (
                        <div
                          key={pack.id}
                          className="rounded-2xl border-[2.5px] border-[var(--ink-primary)]/75 bg-[var(--surface-card)] p-3.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-display text-sm font-extrabold text-[var(--ink-primary)]">
                                  {pack.name}
                                </span>
                                <span className="inline-flex items-center gap-0.5 rounded-full bg-[var(--surface-muted)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--ink-muted)]">
                                  <Lock size={10} aria-hidden="true" />
                                  Built-in
                                </span>
                              </div>
                              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                <span
                                  className="rounded-full border border-[var(--ink-primary)]/70 px-2 py-0.5 text-[10px] font-extrabold uppercase"
                                  style={{ backgroundColor: badge.bg, color: badge.fg }}
                                >
                                  {badge.label}
                                </span>
                                <span className="font-mono-tabular text-[11px] font-bold text-[var(--ink-muted)]">
                                  {pack.words.length} words
                                </span>
                              </div>
                            </div>

                            <button
                              type="button"
                              aria-expanded={isExpanded}
                              aria-label={isExpanded ? `Hide sample words for ${pack.name}` : `Show sample words for ${pack.name}`}
                              onClick={() => {
                                tapFeedback();
                                setExpandedPackId(isExpanded ? null : pack.id);
                              }}
                              className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border-2 border-[var(--ink-primary)]/40 bg-[var(--surface-muted)] text-[var(--ink-primary)] hover:bg-white"
                            >
                              {isExpanded ? (
                                <ChevronUp size={16} strokeWidth={2.75} aria-hidden="true" />
                              ) : (
                                <ChevronDown size={16} strokeWidth={2.75} aria-hidden="true" />
                              )}
                            </button>
                          </div>

                          {isExpanded && (
                            <div className="mt-2.5 space-y-1 border-t-2 border-dashed border-[var(--ink-primary)]/15 pt-2.5">
                              {pack.words.slice(0, 8).map((w) => (
                                <div
                                  key={w.id}
                                  className="flex items-baseline justify-between gap-2 rounded-lg bg-[var(--surface-muted)] px-2 py-1 text-xs"
                                >
                                  <span className="font-bold text-[var(--ink-primary)]">
                                    {w.text}
                                  </span>
                                  {w.meaningVi && (
                                    <span lang="vi" className="truncate text-[var(--ink-muted)]">
                                      {w.meaningVi}
                                    </span>
                                  )}
                                </div>
                              ))}
                              {pack.words.length > 8 && (
                                <div className="pt-0.5 text-[11px] font-semibold text-[var(--ink-muted)]">
                                  Sample of 8 from {pack.words.length} words
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              </>
            )}
          </div>
        ) : (
          /* Create / Edit Custom Pack Editor */
          <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
            <div className="space-y-3.5 rounded-[22px] border-[2.5px] border-[var(--ink-primary)] bg-[var(--surface-card)] p-4">
              <div>
                <label
                  htmlFor={nameId}
                  className="mb-1 block text-xs font-extrabold tracking-wide text-[var(--ink-muted)] uppercase"
                >
                  Pack Name
                </label>
                <input
                  id={nameId}
                  type="text"
                  maxLength={48}
                  value={packName}
                  onChange={(e) => setPackName(e.target.value)}
                  placeholder="e.g. Saigon Street Food"
                  className="tactile-input"
                />
              </div>

              <div>
                <label
                  htmlFor={descId}
                  className="mb-1 block text-xs font-extrabold tracking-wide text-[var(--ink-muted)] uppercase"
                >
                  Description (optional)
                </label>
                <input
                  id={descId}
                  type="text"
                  maxLength={90}
                  value={packDescription}
                  onChange={(e) => setPackDescription(e.target.value)}
                  placeholder="Short note about this deck..."
                  className="tactile-input text-sm"
                />
              </div>

              <div>
                <div className="mb-1 text-xs font-extrabold tracking-wide text-[var(--ink-muted)] uppercase">
                  Game Mode
                </div>
                <SegmentedControl<PackMode>
                  ariaLabel="Pack game mode"
                  size="sm"
                  fullWidth
                  accentColor="var(--ink-primary)"
                  value={packMode}
                  onChange={(val) => {
                    tapFeedback();
                    setPackMode(val);
                  }}
                  options={[
                    { value: 'CHARADES', label: 'Charades' },
                    { value: 'ALPHA_CLUES', label: 'Alpha Clues' },
                    { value: 'BOTH', label: 'Both' },
                  ]}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor={categoryId}
                    className="mb-1 block text-xs font-extrabold tracking-wide text-[var(--ink-muted)] uppercase"
                  >
                    Category
                  </label>
                  <input
                    id={categoryId}
                    type="text"
                    maxLength={28}
                    value={defaultCategory}
                    onChange={(e) => setDefaultCategory(e.target.value)}
                    placeholder="Custom"
                    className="tactile-input text-sm"
                  />
                </div>
                <div>
                  <div className="mb-1 text-xs font-extrabold tracking-wide text-[var(--ink-muted)] uppercase">
                    Difficulty
                  </div>
                  <SegmentedControl<Difficulty>
                    ariaLabel="Default word difficulty"
                    size="sm"
                    fullWidth
                    accentColor="var(--action-correct)"
                    value={defaultDifficulty}
                    onChange={(val) => {
                      tapFeedback();
                      setDefaultDifficulty(val);
                    }}
                    options={[
                      { value: 'EASY', label: 'Easy' },
                      { value: 'MEDIUM', label: 'Med' },
                      { value: 'HARD', label: 'Hard' },
                    ]}
                  />
                </div>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label
                    htmlFor={bulkId}
                    className="text-xs font-extrabold tracking-wide text-[var(--ink-muted)] uppercase"
                  >
                    Words (one per line)
                  </label>
                  <span className="text-[11px] font-semibold text-[var(--ink-muted)]">
                    Optional: <code className="font-mono">EN | VI</code>
                  </span>
                </div>
                <textarea
                  id={bulkId}
                  rows={8}
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  placeholder={`Elephant | Con voi\nBánh mì\nAstronaut | Phi hành gia\nDisco Ball`}
                  className="tactile-input stagebox-scroll min-h-[180px] resize-y font-mono text-sm leading-relaxed"
                />
              </div>
            </div>

            {/* Live Parsed Preview */}
            <div className="flex max-h-[460px] flex-col rounded-[22px] border-[2.5px] border-[var(--ink-primary)] bg-[var(--stage-cream-warm)] p-4">
              <div className="mb-2.5 flex items-center justify-between">
                <h3 className="font-display m-0 text-sm font-extrabold text-[var(--ink-primary)]">
                  Live Preview
                </h3>
                <span className="rounded-full border-2 border-[var(--ink-primary)] bg-white px-2.5 py-0.5 font-mono-tabular text-xs font-extrabold">
                  {parsedPreview.length}
                </span>
              </div>

              {parsedPreview.length === 0 ? (
                <div className="flex flex-1 items-center justify-center rounded-2xl border-2 border-dashed border-[var(--ink-primary)]/25 p-4 text-center text-xs font-semibold text-[var(--ink-muted)]">
                  Paste words on the left to preview how they will appear on the live stage cards.
                </div>
              ) : (
                <div className="stagebox-scroll flex-1 space-y-1.5 overflow-y-auto pr-1">
                  {parsedPreview.map((word) => (
                    <div
                      key={word.id}
                      className="flex items-center gap-2 rounded-xl border-2 border-[var(--ink-primary)]/25 bg-white px-3 py-2"
                    >
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-[var(--ink-primary)] bg-[var(--accent-gold-tint)] font-mono-tabular text-xs font-extrabold text-[var(--ink-primary)]">
                        {word.letter ?? '?'}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-extrabold text-[var(--ink-primary)]">
                          {word.text}
                        </div>
                        {word.meaningVi && (
                          <div
                            lang="vi"
                            className="truncate text-xs font-medium text-[var(--ink-muted)]"
                          >
                            {word.meaningVi}
                          </div>
                        )}
                      </div>
                      <span className="shrink-0 rounded-full bg-[var(--surface-muted)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--ink-secondary)]">
                        {word.difficulty}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </ModalSheet>
  );
}
