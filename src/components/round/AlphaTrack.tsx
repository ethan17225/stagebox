import { useMemo } from 'react';
import { Flag, Sparkles } from 'lucide-react';
import { ALPHABET, type AlphaEndCondition } from '@/types/game';

export interface AlphaTrackProps {
  startLetter: string;
  endLetter: string;
  activeLetter: string;
  endCondition: AlphaEndCondition;
  wrapBonusPoints: number;
  alphabetCompletions: number;
  compact?: boolean;
}

function buildRangeLetters(start: string, end: string): string[] {
  const s = ALPHABET.indexOf((start || 'A').toUpperCase());
  const e = ALPHABET.indexOf((end || 'Z').toUpperCase());
  if (s === -1 || e === -1) return [...ALPHABET];
  if (s <= e) return ALPHABET.slice(s, e + 1);
  return [...ALPHABET.slice(s), ...ALPHABET.slice(0, e + 1)];
}

export function AlphaTrack({
  startLetter,
  endLetter,
  activeLetter,
  endCondition,
  wrapBonusPoints,
  alphabetCompletions,
  compact = false,
}: AlphaTrackProps) {
  const letters = useMemo(
    () => buildRangeLetters(startLetter, endLetter),
    [startLetter, endLetter]
  );

  const normalizedActive = (activeLetter || startLetter || 'A').toUpperCase();
  const activeIdx = Math.max(0, letters.indexOf(normalizedActive));

  return (
    <div
      className={`tactile-pill flex w-full items-center justify-between gap-2 bg-[var(--surface-card)]/96 ${
        compact
          ? 'max-w-[740px] flex-col px-2.5 py-1.5 sm:flex-row sm:px-3'
          : 'max-w-4xl flex-row px-3.5 py-2'
      }`}
      aria-label={`Alphabet progress: letter ${normalizedActive}, range ${startLetter} to ${endLetter}`}
    >
      <div
        className={`flex min-w-0 flex-1 items-center justify-center ${
          compact
            ? 'grid w-full grid-cols-[repeat(13,minmax(0,1fr))] gap-[3px] sm:flex sm:w-auto sm:flex-nowrap sm:justify-start sm:gap-[3px]'
            : 'flex-nowrap gap-[4px] overflow-x-auto'
        }`}
      >
        {letters.map((letter, idx) => {
          const isActive = idx === activeIdx;
          const isCleared = idx < activeIdx;
          return (
            <span
              key={letter}
              className={`font-mono-tabular inline-flex shrink-0 items-center justify-center rounded-md border-[1.5px] font-extrabold leading-none transition-transform duration-150 ${
                compact
                  ? 'h-[20px] w-full text-[10px] sm:h-[20px] sm:w-[20px] sm:text-[10px]'
                  : 'h-[25px] w-[25px] text-[11px]'
              } ${
                isActive
                  ? 'z-10 scale-115 border-[var(--ink-primary)] bg-[var(--accent-gold)] text-[var(--ink-primary)] shadow-[0_2px_0_var(--ink-shadow)]'
                  : isCleared
                    ? 'border-[var(--action-correct-shadow)] bg-[var(--action-correct)] text-white'
                    : 'border-[var(--ink-primary)]/15 bg-[var(--surface-muted)] text-[var(--ink-muted)]'
              }`}
              aria-current={isActive ? 'step' : undefined}
            >
              {letter}
            </span>
          );
        })}
      </div>

      <div className={`flex shrink-0 items-center gap-1.5 ${compact ? 'hidden sm:flex' : ''}`}>
        {alphabetCompletions > 0 && (
          <span className="inline-flex items-center gap-0.5 rounded-full border-[1.5px] border-[var(--ink-primary)] bg-[var(--accent-gold-tint)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--ink-primary)]">
            <Sparkles size={10} strokeWidth={2.75} aria-hidden="true" />
            ×{alphabetCompletions}
          </span>
        )}
        {endCondition === 'COMPLETE_ALPHABET' ? (
          <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border-[1.5px] border-[var(--ink-primary)] bg-[var(--accent-charades)] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-white">
            <Flag size={10} strokeWidth={2.75} aria-hidden="true" />
            RACE!
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border-[1.5px] border-[var(--ink-primary)] bg-[var(--accent-alpha-tint)] px-2.5 py-0.5 text-[10px] font-extrabold text-[var(--accent-alpha-shadow)]">
            +{wrapBonusPoints} wrap
          </span>
        )}
      </div>
    </div>
  );
}
