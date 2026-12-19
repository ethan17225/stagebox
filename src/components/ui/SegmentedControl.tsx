import type { ReactNode } from 'react';

export interface SegmentedOption<T extends string | number> {
  value: T;
  label: ReactNode;
  sublabel?: string;
}

export interface SegmentedControlProps<T extends string | number> {
  value: T;
  onChange: (value: T) => void;
  options: SegmentedOption<T>[];
  ariaLabel: string;
  accentColor?: string;
  size?: 'sm' | 'md';
  fullWidth?: boolean;
}

export function SegmentedControl<T extends string | number>({
  value,
  onChange,
  options,
  ariaLabel,
  accentColor = 'var(--ink-primary)',
  size = 'md',
  fullWidth = false,
}: SegmentedControlProps<T>) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={`inline-flex flex-wrap gap-1.5 rounded-2xl border-[2.5px] border-[var(--ink-primary)] bg-[var(--surface-muted)] p-1 ${
        fullWidth ? 'w-full' : ''
      }`}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={String(opt.value)}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(opt.value)}
            className={`inline-flex flex-1 cursor-pointer flex-col items-center justify-center rounded-xl font-bold transition-transform duration-100 active:scale-[0.97] ${
              size === 'sm' ? 'min-h-[36px] px-2.5 py-1.5 text-sm' : 'min-h-[42px] px-3.5 py-2 text-sm'
            } ${
              active
                ? 'border-[2px] border-[var(--ink-primary)] text-white shadow-[0_3px_0_var(--ink-shadow)]'
                : 'border-[2px] border-transparent text-[var(--ink-secondary)] hover:bg-white/60'
            }`}
            style={
              active
                ? {
                    backgroundColor: accentColor,
                    color:
                      accentColor === 'var(--accent-gold)' ||
                      accentColor === 'var(--action-pass)'
                        ? 'var(--ink-primary)'
                        : '#FFFFFF',
                  }
                : undefined
            }
          >
            <span className="leading-none">{opt.label}</span>
            {opt.sublabel && (
              <span className="mt-0.5 text-[11px] font-semibold opacity-85">
                {opt.sublabel}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
