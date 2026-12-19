import type { JSX } from 'react';
import { TEAM_COLORS, type TeamColorId, type TotemId } from '@/types/game';

export type TeamAvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

export interface TeamAvatarProps {
  totemId: TotemId;
  colorId: TeamColorId;
  size?: TeamAvatarSize;
  crown?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<
  TeamAvatarSize,
  { box: string; icon: string; shadow: string; crown: string; radius: string }
> = {
  xs: {
    box: 'h-6 w-6 border-[1.5px]',
    icon: 'h-4 w-4',
    shadow: '0 2px 0 rgba(21,20,31,0.45)',
    crown: '-top-2.5 h-3.5 w-3.5',
    radius: 'rounded-lg',
  },
  sm: {
    box: 'h-9 w-9 border-[2px]',
    icon: 'h-6 w-6',
    shadow: '0 3px 0 #15141F',
    crown: '-top-3 h-4 w-4',
    radius: 'rounded-xl',
  },
  md: {
    box: 'h-12 w-12 border-[2.5px]',
    icon: 'h-8 w-8',
    shadow: '0 4px 0 #15141F',
    crown: '-top-3.5 h-5 w-5',
    radius: 'rounded-2xl',
  },
  lg: {
    box: 'h-16 w-16 border-[2.5px]',
    icon: 'h-11 w-11',
    shadow: '0 5px 0 #15141F',
    crown: '-top-4 h-6 w-6',
    radius: 'rounded-[20px]',
  },
  xl: {
    box: 'h-24 w-24 border-[3.5px] sm:h-28 sm:w-28',
    icon: 'h-16 w-16 sm:h-20 sm:w-20',
    shadow: '0 8px 0 #0A0B12',
    crown: '-top-6 h-8 w-8 sm:-top-7 sm:h-9 sm:w-9',
    radius: 'rounded-[28px]',
  },
};

function TotemGlyph({ totemId }: { totemId: TotemId }): JSX.Element {
  const stroke = '#15141F';
  switch (totemId) {
    case 'ROCKET':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full" fill="none">
          <path d="M12 24L7 29L15 28L12 24Z" fill="#FFBE0B" stroke={stroke} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M28 24L33 29L25 28L28 24Z" fill="#FFBE0B" stroke={stroke} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M17 31C17 34 20 37 20 37C20 37 23 34 23 31H17Z" fill="#FF9F1C" stroke={stroke} strokeWidth="1.8" strokeLinejoin="round" />
          <path
            d="M20 4C15 10 13 18 13 26V29H27V26C27 18 25 10 20 4Z"
            fill="#FFFFFF"
            stroke={stroke}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path d="M16.5 9.5C18 8 22 8 23.5 9.5L22.2 6.5C21 5 19 5 17.8 6.5L16.5 9.5Z" fill="#FF4D5A" />
          <circle cx="20" cy="18.5" r="4" fill="#38BDF8" stroke={stroke} strokeWidth="2.2" />
          <circle cx="18.8" cy="17.2" r="1.2" fill="#FFFFFF" />
        </svg>
      );
    case 'CROWN':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full" fill="none">
          <path
            d="M6 28L8.5 13L15.5 20L20 9L24.5 20L31.5 13L34 28C34 30 32.5 31.5 30.5 31.5H9.5C7.5 31.5 6 30 6 28Z"
            fill="#FFBE0B"
            stroke={stroke}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <rect x="8.5" y="26.5" width="23" height="3" rx="1.5" fill="#F59E0B" />
          <circle cx="8.5" cy="11.5" r="2.6" fill="#FFFFFF" stroke={stroke} strokeWidth="2" />
          <circle cx="20" cy="7.5" r="2.8" fill="#FFFFFF" stroke={stroke} strokeWidth="2" />
          <circle cx="31.5" cy="11.5" r="2.6" fill="#FFFFFF" stroke={stroke} strokeWidth="2" />
          <circle cx="20" cy="23.5" r="2.4" fill="#FF4D5A" stroke={stroke} strokeWidth="1.6" />
        </svg>
      );
    case 'BOLT':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full" fill="none">
          <path
            d="M23.5 4L8.5 22H18.5L16.5 36L31.5 18H21.5L23.5 4Z"
            fill="#FFBE0B"
            stroke={stroke}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path d="M21 9.5L13 19.5H19.5" stroke="#FFFBEB" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'STAR':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full" fill="none">
          <path
            d="M20 4.5L24.5 14L35 15.2L27.2 22.4L29.4 33L20 27.6L10.6 33L12.8 22.4L5 15.2L15.5 14L20 4.5Z"
            fill="#FFBE0B"
            stroke={stroke}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <circle cx="16.5" cy="19.5" r="1.8" fill={stroke} />
          <circle cx="23.5" cy="19.5" r="1.8" fill={stroke} />
          <path d="M17.2 23.2C18.8 24.8 21.2 24.8 22.8 23.2" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'ROBOT':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full" fill="none">
          <path d="M20 7V12" stroke={stroke} strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="20" cy="6" r="2.7" fill="#FFBE0B" stroke={stroke} strokeWidth="2" />
          <rect x="6" y="19" width="4" height="8" rx="2" fill="#FFFFFF" stroke={stroke} strokeWidth="2" />
          <rect x="30" y="19" width="4" height="8" rx="2" fill="#FFFFFF" stroke={stroke} strokeWidth="2" />
          <rect x="9.5" y="12" width="21" height="21" rx="6" fill="#FFFFFF" stroke={stroke} strokeWidth="2.5" />
          <rect x="13" y="16.5" width="14" height="8.5" rx="3" fill="#1A1E30" />
          <circle cx="16.8" cy="20.7" r="2" fill="#38BDF8" />
          <circle cx="23.2" cy="20.7" r="2" fill="#38BDF8" />
          <rect x="15.5" y="28" width="9" height="2.4" rx="1.2" fill="#FF4D5A" />
        </svg>
      );
    case 'GEM':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full" fill="none">
          <path
            d="M12 8H28L35 16.5L20 34L5 16.5L12 8Z"
            fill="#67E8F9"
            stroke={stroke}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path d="M12 8L15 16.5L20 34L25 16.5L28 8" stroke={stroke} strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M5 16.5H35" stroke={stroke} strokeWidth="2" />
          <path d="M14.5 11H21L19.5 14.5H13.5L14.5 11Z" fill="#FFFFFF" />
        </svg>
      );
    case 'CACTUS':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full" fill="none">
          <path d="M11 33H29L27.5 36.5H12.5L11 33Z" fill="#D97706" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
          <path
            d="M15.5 33V12C15.5 9.2 17.5 7 20 7C22.5 7 24.5 9.2 24.5 12V33"
            fill="#22C55E"
            stroke={stroke}
            strokeWidth="2.4"
          />
          <path
            d="M15.5 23H11.5C9.5 23 8 21.5 8 19.5V16.5C8 15.1 9.1 14 10.5 14C11.9 14 13 15.1 13 16.5V19H15.5"
            fill="#22C55E"
            stroke={stroke}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M24.5 20.5H28.5C30.5 20.5 32 19 32 17V15C32 13.6 30.9 12.5 29.5 12.5C28.1 12.5 27 13.6 27 15V16.8H24.5"
            fill="#22C55E"
            stroke={stroke}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <circle cx="20" cy="6.8" r="2.6" fill="#FF4D5A" stroke={stroke} strokeWidth="1.6" />
          <circle cx="18.2" cy="18" r="1.2" fill={stroke} />
          <circle cx="21.8" cy="18" r="1.2" fill={stroke} />
        </svg>
      );
    case 'DUCK':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full" fill="none">
          <path
            d="M26 20C29 20 33 19 34 22C34 28.5 29 33 20 33C11.5 33 7.5 29 7.5 23.5C7.5 20.5 9.2 18.8 11.6 18.5C11.2 17.4 11 16.2 11 15C11 10.6 14.5 7 19 7C23.5 7 27 10.6 27 15C27 16.9 26.6 18.6 26 20Z"
            fill="#FFBE0B"
            stroke={stroke}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path d="M26.2 13.5C28.8 13.5 31.8 14.3 32.5 15.8C32.9 16.7 31 18 26.6 17.8" fill="#FF7A00" stroke={stroke} strokeWidth="2.1" strokeLinejoin="round" />
          <circle cx="21.5" cy="13.5" r="1.9" fill={stroke} />
          <circle cx="22.1" cy="12.9" r="0.6" fill="#FFFFFF" />
          <path d="M13 24.5C15 27.5 20 28.5 23.5 26" stroke="#F59E0B" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
  }
}

/**
 * Tactile glossy team crest avatar with bespoke SVG totem artwork.
 */
export function TeamAvatar({
  totemId,
  colorId,
  size = 'md',
  crown = false,
  className = '',
}: TeamAvatarProps): JSX.Element {
  const color = TEAM_COLORS[colorId] ?? TEAM_COLORS.vermilion;
  const spec = SIZE_CLASSES[size];

  return (
    <span
      aria-hidden="true"
      className={`relative inline-flex shrink-0 items-center justify-center border-[var(--ink-primary)] select-none ${spec.box} ${spec.radius} ${className}`.trim()}
      style={{
        backgroundColor: color.hex,
        boxShadow: `inset 0 2px 0 rgba(255,255,255,0.38), ${spec.shadow}`,
      }}
    >
      {crown && (
        <svg
          viewBox="0 0 24 24"
          className={`pointer-events-none absolute left-1/2 -translate-x-1/2 drop-shadow-[0_2px_0_rgba(21,20,31,0.85)] ${spec.crown}`}
          fill="none"
        >
          <path
            d="M3 18L4.5 7L9.5 12L12 4L14.5 12L19.5 7L21 18C21 19 20 20 19 20H5C4 20 3 19 3 18Z"
            fill="#FFBE0B"
            stroke="#15141F"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
      )}
      <span className="pointer-events-none absolute inset-x-[18%] top-[8%] h-[22%] rounded-full bg-white/30" />
      <span className={`relative z-10 flex items-center justify-center ${spec.icon}`}>
        <TotemGlyph totemId={totemId} />
      </span>
    </span>
  );
}
