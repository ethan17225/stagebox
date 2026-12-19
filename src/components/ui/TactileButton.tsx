import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';

export type TactileButtonVariant =
  | 'neutral'
  | 'primary'
  | 'charades'
  | 'alpha'
  | 'correct'
  | 'pass'
  | 'urgent'
  | 'gold'
  | 'dark';

export interface TactileButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: TactileButtonVariant;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  fullWidth?: boolean;
  children: ReactNode;
}

const VARIANT_STYLES: Record<TactileButtonVariant, { bg: string; fg: string; shadow: string }> = {
  neutral: {
    bg: 'var(--surface-card)',
    fg: 'var(--ink-primary)',
    shadow: 'var(--ink-shadow)',
  },
  primary: {
    bg: 'var(--ink-primary)',
    fg: 'var(--stage-cream)',
    shadow: '#0D0C12',
  },
  charades: {
    bg: 'var(--accent-charades)',
    fg: '#FFFFFF',
    shadow: 'var(--accent-charades-shadow)',
  },
  alpha: {
    bg: 'var(--accent-alpha)',
    fg: '#FFFFFF',
    shadow: 'var(--accent-alpha-shadow)',
  },
  correct: {
    bg: 'var(--action-correct)',
    fg: '#FFFFFF',
    shadow: 'var(--action-correct-shadow)',
  },
  pass: {
    bg: 'var(--action-pass)',
    fg: 'var(--ink-primary)',
    shadow: 'var(--action-pass-shadow)',
  },
  urgent: {
    bg: 'var(--action-urgent)',
    fg: '#FFFFFF',
    shadow: 'var(--action-urgent-shadow)',
  },
  gold: {
    bg: 'var(--accent-gold)',
    fg: 'var(--ink-primary)',
    shadow: 'var(--accent-gold-shadow)',
  },
  dark: {
    bg: 'var(--stage-theater-soft)',
    fg: 'var(--stage-cream)',
    shadow: '#0B0C12',
  },
};

const SIZE_CLASSES: Record<NonNullable<TactileButtonProps['size']>, string> = {
  sm: 'tactile-btn-sm px-3 py-2 text-sm',
  md: 'px-4 py-2.5 text-base',
  lg: 'px-6 py-3.5 text-lg',
  xl: 'px-7 py-4 text-xl font-extrabold tracking-tight',
};

export const TactileButton = forwardRef<HTMLButtonElement, TactileButtonProps>(
  (
    {
      variant = 'neutral',
      size = 'md',
      fullWidth = false,
      className = '',
      style,
      type = 'button',
      children,
      ...rest
    },
    ref
  ) => {
    const tokens = VARIANT_STYLES[variant];

    return (
      <button
        ref={ref}
        type={type}
        className={`tactile-btn ${SIZE_CLASSES[size]} ${fullWidth ? 'w-full' : ''} ${className}`.trim()}
        style={{
          ['--btn-bg' as string]: tokens.bg,
          ['--btn-fg' as string]: tokens.fg,
          ['--btn-shadow' as string]: tokens.shadow,
          ...style,
        }}
        {...rest}
      >
        {children}
      </button>
    );
  }
);

TactileButton.displayName = 'TactileButton';
