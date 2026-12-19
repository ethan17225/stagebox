import type { JSX } from 'react';
import { Check, Drama, Type } from 'lucide-react';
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
  }
> = {
  CHARADES: {
    accent: 'var(--accent-charades)',
    shadow: 'var(--accent-charades-shadow)',
    tint: 'var(--accent-charades-tint)',
    badge: 'SILENT ACTING',
  },
  ALPHA_CLUES: {
    accent: 'var(--accent-alpha)',
    shadow: 'var(--accent-alpha-shadow)',
    tint: 'var(--accent-alpha-tint)',
    badge: 'A → Z CLUES',
  },
};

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
      className={`group relative flex w-full cursor-pointer flex-col justify-between rounded-[22px] border-[2.5px] text-left transition-transform duration-150 active:translate-y-[3px] active:scale-[0.985] ${
        compact ? 'min-h-[104px] p-3' : 'min-h-[132px] p-4'
      }`}
      style={{
        borderColor: selected ? 'var(--ink-primary)' : 'rgba(27,26,36,0.75)',
        backgroundColor: selected ? visual.tint : 'var(--surface-card)',
        boxShadow: selected
          ? `0 7px 0 ${visual.shadow}, 0 0 0 3px ${visual.accent}`
          : '0 5px 0 var(--ink-shadow)',
      }}
    >
      <div className="flex flex-col gap-2">
        <div className="flex items-start justify-between gap-2">
          <div className={`flex min-w-0 flex-1 ${compact ? 'items-center gap-2' : 'items-center gap-2.5'}`}>
            <span
              aria-hidden="true"
              className={`flex shrink-0 items-center justify-center rounded-2xl border-[2.5px] border-[var(--ink-primary)] text-white shadow-[0_3px_0_rgba(27,26,36,0.22)] ${
                compact ? 'h-8 w-8 rounded-xl' : 'h-11 w-11'
              }`}
              style={{ backgroundColor: visual.accent }}
            >
              {mode === 'CHARADES' ? (
                <Drama size={compact ? 16 : 22} strokeWidth={2.5} />
              ) : (
                <Type size={compact ? 16 : 22} strokeWidth={2.75} />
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
                <h2 className="font-display m-0 mt-1 font-extrabold leading-tight tracking-tight text-[var(--ink-primary)] text-lg sm:text-xl">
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
                : 'border-[var(--ink-primary)]/35 bg-white text-transparent'
            }`}
            style={selected ? { backgroundColor: visual.accent } : undefined}
          >
            <Check size={compact ? 13 : 15} strokeWidth={3.5} />
          </span>
        </div>

        {compact && (
          <div className="min-w-0">
            <span
              className="inline-block whitespace-nowrap rounded-full border-[1.5px] border-[var(--ink-primary)] px-2 py-0.5 text-[9.5px] font-extrabold tracking-wider text-white uppercase"
              style={{ backgroundColor: visual.accent }}
            >
              {visual.badge}
            </span>
            <h2 className="font-display m-0 mt-1 font-extrabold leading-tight tracking-tight text-[var(--ink-primary)] text-[15px]">
              {meta.title}
            </h2>
          </div>
        )}
      </div>

      <p
        className={`m-0 mt-1.5 font-semibold leading-snug text-[var(--ink-secondary)] ${
          compact ? 'text-[11px]' : 'text-xs sm:text-sm'
        }`}
      >
        {compact
          ? mode === 'CHARADES'
            ? 'Act it out — no sounds.'
            : 'A→Z one-word clues.'
          : meta.subtitle}
      </p>
    </button>
  );
}
