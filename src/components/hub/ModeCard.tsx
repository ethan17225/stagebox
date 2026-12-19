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
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className={`flex shrink-0 items-center justify-center rounded-2xl border-[2.5px] border-[var(--ink-primary)] text-white shadow-[0_3px_0_rgba(27,26,36,0.22)] ${
              compact ? 'h-9 w-9' : 'h-11 w-11'
            }`}
            style={{ backgroundColor: visual.accent }}
          >
            {mode === 'CHARADES' ? (
              <Drama size={compact ? 18 : 22} strokeWidth={2.5} />
            ) : (
              <Type size={compact ? 18 : 22} strokeWidth={2.75} />
            )}
          </span>
          <div className="min-w-0">
            <span
              className="inline-block rounded-full border-[1.5px] border-[var(--ink-primary)] px-2 py-0.5 text-[10px] font-extrabold tracking-wider text-white uppercase"
              style={{ backgroundColor: visual.accent }}
            >
              {visual.badge}
            </span>
            <h2
              className={`font-display m-0 mt-1 font-extrabold leading-tight tracking-tight text-[var(--ink-primary)] ${
                compact ? 'text-base' : 'text-lg sm:text-xl'
              }`}
            >
              {meta.title}
            </h2>
          </div>
        </div>

        <span
          aria-hidden="true"
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-[2.5px] transition-colors ${
            selected
              ? 'border-[var(--ink-primary)] text-white'
              : 'border-[var(--ink-primary)]/35 bg-white text-transparent'
          }`}
          style={selected ? { backgroundColor: visual.accent } : undefined}
        >
          <Check size={15} strokeWidth={3.5} />
        </span>
      </div>

      <p
        className={`m-0 mt-2 font-semibold leading-snug text-[var(--ink-secondary)] ${
          compact ? 'line-clamp-2 text-xs' : 'text-xs sm:text-sm'
        }`}
      >
        {meta.subtitle}
      </p>
    </button>
  );
}
