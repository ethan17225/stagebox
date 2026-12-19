import { Check } from 'lucide-react';

export interface TogglePillProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
  accentColor?: string;
  id?: string;
}

export function TogglePill({
  checked,
  onChange,
  label,
  description,
  accentColor = 'var(--action-correct)',
  id,
}: TogglePillProps) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border-[2.5px] border-[var(--ink-primary)] bg-[var(--surface-card)] px-4 py-3 text-left shadow-[0_4px_0_rgba(27,26,36,0.12)] transition-transform duration-100 active:translate-y-0.5"
    >
      <div className="min-w-0">
        <div className="font-bold text-[var(--ink-primary)]">{label}</div>
        {description && (
          <div className="mt-0.5 text-xs font-medium text-[var(--ink-muted)]">
            {description}
          </div>
        )}
      </div>
      <span
        aria-hidden="true"
        className="relative flex h-8 w-14 shrink-0 items-center rounded-full border-[2.5px] border-[var(--ink-primary)] p-0.5 transition-colors duration-150"
        style={{
          backgroundColor: checked ? accentColor : 'var(--surface-muted)',
        }}
      >
        <span
          className={`flex h-5.5 w-5.5 items-center justify-center rounded-full border-[2px] border-[var(--ink-primary)] bg-white transition-transform duration-150 ${
            checked ? 'translate-x-6' : 'translate-x-0'
          }`}
        >
          {checked && <Check size={12} strokeWidth={3.5} className="text-[var(--ink-primary)]" />}
        </span>
      </span>
    </button>
  );
}
