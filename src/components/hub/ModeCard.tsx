import type { JSX } from 'react';
import { Check, Drama, Hand, Sparkles, Type } from 'lucide-react';
import { audioEngine } from '@/engine/audioEngine';
import { haptics } from '@/engine/haptics';
import { MODE_META, type GameMode } from '@/types/game';

export interface ModeCardProps {
  mode: GameMode;
  selected: boolean;
  onSelect: (mode: GameMode) => void;
  compact?: boolean;
}

const MODE_VISUALS: Record<
  GameMode,
  {
    accent: string;
    shadow: string;
    tint: string;
    badge: string;
    chips: string[];
  }
> = {
  CHARADES: {
    accent: 'var(--accent-charades)',
    shadow: 'var(--accent-charades-shadow)',
    tint: 'var(--accent-charades-tint)',
    badge: 'SILENT ACTING',
    chips: ['Zero sounds', 'Swipe or tap'],
  },
  ALPHA_CLUES: {
    accent: 'var(--accent-alpha)',
    shadow: 'var(--accent-alpha-shadow)',
    tint: 'var(--accent-alpha-tint)',
    badge: 'A → Z CLUES',
    chips: ['1-word clues', 'Letter track'],
  },
};

function ModePreviewMini({ mode, selected }: { mode: GameMode; selected: boolean }): JSX.Element {
  if (mode === 'CHARADES') {
    return (
      <div
        aria-hidden="true"
        className="relative flex h-[78px] w-full items-center justify-center overflow-hidden rounded-2xl border-2 border-[var(--ink-primary)] bg-[#FFFDF8] p-2"
      >
        <div
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage: 'radial-gradient(#FF4D5A 1.5px, transparent 1.5px)',
            backgroundSize: '12px 12px',
          }}
        />
        {/* Offset shadow card */}
        <div
          className="absolute h-[50px] w-[142px] rounded-xl border-2 border-[var(--ink-primary)] bg-[var(--accent-gold-tint)]"
          style={{ transform: 'rotate(-5deg) translate(-8px, 4px)' }}
        />
        {/* Active mini word card */}
        <div
          className="relative flex h-[50px] w-[148px] items-center justify-between gap-2 rounded-xl border-2 border-[var(--ink-primary)] bg-white px-2.5 shadow-[0_3px_0_#15141F]"
          style={{ transform: selected ? 'rotate(2deg) translateY(-1px)' : 'rotate(1deg)' }}
        >
          <div className="min-w-0 leading-none">
            <div className="text-[8px] font-extrabold tracking-wider text-[var(--accent-charades)] uppercase">
              Act it out
            </div>
            <div className="font-display mt-0.5 truncate text-[13px] font-extrabold text-[var(--ink-primary)]">
              Astronaut
            </div>
          </div>
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[var(--ink-primary)] bg-[var(--action-correct)] text-white">
            <Check size={12} strokeWidth={3.5} />
          </span>
        </div>
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className="relative flex h-[78px] w-full flex-col items-center justify-center gap-2 overflow-hidden rounded-2xl border-2 border-[var(--ink-primary)] bg-[#F7FAFF] p-2.5"
    >
      <div className="flex items-center gap-1.5">
        {['A', 'B', 'C', 'D', 'E'].map((letter, idx) => {
          const isCurrent = idx === 1;
          const isDone = idx === 0;
          return (
            <span
              key={letter}
              className={`font-mono-tabular flex items-center justify-center rounded-lg border-2 font-extrabold transition-transform ${
                isCurrent
                  ? 'h-9 w-9 scale-105 border-[var(--ink-primary)] bg-[var(--accent-gold)] text-base text-[var(--ink-primary)] shadow-[0_3px_0_#15141F]'
                  : isDone
                    ? 'h-7 w-7 border-[var(--action-correct-shadow)] bg-[var(--action-correct)] text-xs text-white'
                    : 'h-7 w-7 border-[var(--ink-primary)]/20 bg-white text-xs text-[var(--ink-muted)]'
              }`}
            >
              {letter}
            </span>
          );
        })}
      </div>
      <div className="inline-flex items-center gap-1 rounded-full border border-[var(--ink-primary)]/20 bg-white px-2.5 py-0.5 text-[9.5px] font-extrabold text-[var(--accent-alpha-shadow)]">
        <Sparkles size={10} strokeWidth={2.75} />
        B → “Banana”
      </div>
    </div>
  );
}

export function ModeCard({
  mode,
  selected,
  onSelect,
  compact = false,
}: ModeCardProps): JSX.Element {
  const meta = MODE_META[mode];
  const visual = MODE_VISUALS[mode];

  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={() => {
        audioEngine.unlock();
        audioEngine.playUiTap();
        haptics.tap();
        onSelect(mode);
      }}
      className={`card-hover-lift group relative flex w-full cursor-pointer flex-col justify-between rounded-[24px] border-[2.5px] text-left active:translate-y-[3px] active:scale-[0.985] ${
        compact ? 'min-h-[112px] p-3' : 'min-h-[218px] p-4 sm:p-5'
      }`}
      style={{
        borderColor: 'var(--ink-primary)',
        backgroundColor: selected ? visual.tint : 'var(--surface-card)',
        boxShadow: selected
          ? `0 7px 0 ${visual.shadow}, 0 0 0 3px ${visual.accent}`
          : '0 5px 0 rgba(21,20,31,0.18)',
      }}
    >
      {/* Top header row */}
      <div className="flex w-full flex-col gap-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <span
              aria-hidden="true"
              className={`flex shrink-0 items-center justify-center rounded-2xl border-[2.5px] border-[var(--ink-primary)] text-white shadow-[0_3px_0_rgba(21,20,31,0.22)] ${
                compact ? 'h-9 w-9 rounded-xl' : 'h-11 w-11'
              }`}
              style={{ backgroundColor: visual.accent }}
            >
              {mode === 'CHARADES' ? (
                <Drama size={compact ? 17 : 22} strokeWidth={2.5} />
              ) : (
                <Type size={compact ? 17 : 22} strokeWidth={2.75} />
              )}
            </span>

            {!compact && (
              <div className="min-w-0">
                <span
                  className="inline-block whitespace-nowrap rounded-full border-[1.5px] border-[var(--ink-primary)] px-2 py-0.5 text-[10px] font-extrabold tracking-wider text-white uppercase"
                  style={{ backgroundColor: visual.accent }}
                >
                  {visual.badge}
                </span>
                <h2 className="font-display m-0 mt-1 text-xl font-extrabold leading-tight tracking-tight text-[var(--ink-primary)]">
                  {meta.title}
                </h2>
              </div>
            )}
          </div>

          <span
            aria-hidden="true"
            className={`flex shrink-0 items-center justify-center rounded-full border-[2.5px] transition-colors ${
              compact ? 'h-6 w-6' : 'h-7 w-7'
            } ${
              selected
                ? 'border-[var(--ink-primary)] text-white'
                : 'border-[var(--ink-primary)]/30 bg-white text-transparent'
            }`}
            style={selected ? { backgroundColor: visual.accent } : undefined}
          >
            <Check size={compact ? 13 : 15} strokeWidth={3.5} />
          </span>
        </div>

        {compact ? (
          <div className="min-w-0">
            <span
              className="inline-block whitespace-nowrap rounded-full border-[1.5px] border-[var(--ink-primary)] px-2 py-0.5 text-[9.5px] font-extrabold tracking-wider text-white uppercase"
              style={{ backgroundColor: visual.accent }}
            >
              {visual.badge}
            </span>
            <h2 className="font-display m-0 mt-1 text-[15px] font-extrabold leading-tight tracking-tight text-[var(--ink-primary)]">
              {meta.title}
            </h2>
          </div>
        ) : (
          <ModePreviewMini mode={mode} selected={selected} />
        )}
      </div>

      {/* Footer copy & micro-chips */}
      <div className={compact ? 'mt-1.5' : 'mt-3 flex flex-col gap-2'}>
        <p
          className={`m-0 font-semibold leading-snug text-[var(--ink-secondary)] ${
            compact ? 'text-[11px]' : 'text-xs sm:text-sm'
          }`}
        >
          {compact
            ? mode === 'CHARADES'
              ? 'Act it out — no sounds.'
              : 'A→Z one-word clues.'
            : meta.subtitle}
        </p>

        {!compact && (
          <div className="flex flex-wrap items-center gap-1.5">
            {visual.chips.map((chip) => (
              <span
                key={chip}
                className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-[var(--ink-primary)]/25 bg-white/85 px-2.5 py-0.5 text-[11px] font-bold text-[var(--ink-secondary)]"
              >
                {mode === 'CHARADES' ? (
                  <Hand size={11} strokeWidth={2.5} aria-hidden="true" />
                ) : (
                  <Sparkles size={11} strokeWidth={2.5} aria-hidden="true" />
                )}
                {chip}
              </span>
            ))}
          </div>
        )}
      </div>
    </button>
  );
}
