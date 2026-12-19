import type { JSX } from 'react';
import { TEAM_COLORS, type TeamColorId, type TotemId } from '@/types/game';

export type MascotMood = 'idle' | 'hyped' | 'spotlight' | 'celebrate';

export interface TeamMascot2DProps {
  totemId: TotemId;
  colorId: TeamColorId;
  size?: number;
  mood?: MascotMood;
  reducedMotion?: boolean;
  className?: string;
}

const INK = '#1B1A24';

function MascotFace({
  cx,
  cy,
  scale = 1,
  mood = 'idle',
  cheekColor = '#FF8FA3',
}: {
  cx: number;
  cy: number;
  scale?: number;
  mood: MascotMood;
  cheekColor?: string;
}) {
  const isEcstatic = mood === 'celebrate' || mood === 'hyped';
  const isSpotlight = mood === 'spotlight';

  return (
    <g transform={`translate(${cx} ${cy}) scale(${scale})`}>
      {/* Rosy cheeks */}
      <ellipse cx="-14" cy="4.5" rx="4.6" ry="2.8" fill={cheekColor} opacity="0.65" />
      <ellipse cx="14" cy="4.5" rx="4.6" ry="2.8" fill={cheekColor} opacity="0.65" />

      {/* Eyes */}
      {isEcstatic ? (
        <>
          <path
            d="M-12.5 -2.5 Q-8.5 -8.5 -4.5 -2.5"
            fill="none"
            stroke={INK}
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <path
            d="M4.5 -2.5 Q8.5 -8.5 12.5 -2.5"
            fill="none"
            stroke={INK}
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        </>
      ) : isSpotlight ? (
        <>
          <circle cx="-8.5" cy="-3.5" r="4.8" fill="#FFFFFF" stroke={INK} strokeWidth="2.4" />
          <circle cx="-7.8" cy="-3.8" r="2.3" fill={INK} />
          <circle cx="-6.8" cy="-5" r="1.1" fill="#FFFFFF" />

          <circle cx="8.5" cy="-3.5" r="4.8" fill="#FFFFFF" stroke={INK} strokeWidth="2.4" />
          <circle cx="9.2" cy="-3.8" r="2.3" fill={INK} />
          <circle cx="10.2" cy="-5" r="1.1" fill="#FFFFFF" />
        </>
      ) : (
        <>
          <circle cx="-8.5" cy="-3" r="3.4" fill={INK} />
          <circle cx="-7.4" cy="-4.3" r="1.3" fill="#FFFFFF" />
          <circle cx="8.5" cy="-3" r="3.4" fill={INK} />
          <circle cx="9.6" cy="-4.3" r="1.3" fill="#FFFFFF" />
        </>
      )}

      {/* Mouth */}
      {isEcstatic ? (
        <g>
          <path
            d="M-7.5 3.2 Q0 14 7.5 3.2 Z"
            fill={INK}
            stroke={INK}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M-3.8 8.4 Q0 11.4 3.8 8.4 Q0 6.8 -3.8 8.4 Z" fill="#FF6B81" />
        </g>
      ) : isSpotlight ? (
        <path
          d="M-6 4 Q0 10.5 6 4"
          fill="none"
          stroke={INK}
          strokeWidth="2.9"
          strokeLinecap="round"
        />
      ) : (
        <path
          d="M-5.5 3.5 Q0 8.5 5.5 3.5"
          fill="none"
          stroke={INK}
          strokeWidth="2.8"
          strokeLinecap="round"
        />
      )}
    </g>
  );
}

/**
 * Bold, neo-brutalist comic-style 2D SVG mascot rendered for each of the 8 TotemIds.
 */
export function TeamMascot2D({
  totemId,
  colorId,
  size = 84,
  mood = 'idle',
  reducedMotion = false,
  className = '',
}: TeamMascot2DProps): JSX.Element {
  const c = TEAM_COLORS[colorId] ?? TEAM_COLORS.vermilion;

  const renderShape = () => {
    switch (totemId) {
      case 'ROCKET':
        return (
          <g>
            {/* Exhaust flame */}
            <path
              className={!reducedMotion ? 'fire-flame-outer' : undefined}
              d="M36 74 Q50 96 64 74 Q57 82 50 76 Q43 82 36 74 Z"
              fill="#FF7A00"
              stroke={INK}
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
            <path
              d="M42 75 Q50 88 58 75 Z"
              fill="#FFD447"
            />
            {/* Side fins */}
            <path
              d="M30 50 L15 70 L28 73 L34 62 Z"
              fill={c.hex}
              stroke={INK}
              strokeWidth="3.2"
              strokeLinejoin="round"
            />
            <path
              d="M70 50 L85 70 L72 73 L66 62 Z"
              fill={c.hex}
              stroke={INK}
              strokeWidth="3.2"
              strokeLinejoin="round"
            />
            {/* Body */}
            <path
              d="M50 10 C32 22 28 45 30 69 L70 69 C72 45 68 22 50 10 Z"
              fill="#FFFFFF"
              stroke={INK}
              strokeWidth="3.4"
              strokeLinejoin="round"
            />
            {/* Nose cone */}
            <path
              d="M50 10 C40 17 35 25 32.5 34 L67.5 34 C65 25 60 17 50 10 Z"
              fill={c.hex}
              stroke={INK}
              strokeWidth="3.2"
              strokeLinejoin="round"
            />
            {/* Specular highlight */}
            <path
              d="M37 40 L37 60"
              stroke={c.tint}
              strokeWidth="4.5"
              strokeLinecap="round"
              opacity="0.9"
            />
            {/* Bottom collar */}
            <rect
              x="34"
              y="68"
              width="32"
              height="9"
              rx="3"
              fill={c.shadow}
              stroke={INK}
              strokeWidth="3"
            />
            {/* Porthole window face */}
            <circle cx="50" cy="49" r="14.5" fill={c.tint} stroke={INK} strokeWidth="3.2" />
            <MascotFace cx={50} cy={49.5} scale={0.74} mood={mood} />
            {/* Tiny glint */}
            <circle cx="43" cy="22" r="2.6" fill="#FFFFFF" opacity="0.85" />
          </g>
        );

      case 'CROWN':
        return (
          <g>
            {/* Main royal body */}
            <path
              d="M15 36 L27 50 L50 20 L73 50 L85 36 L78 78 L22 78 Z"
              fill={c.hex}
              stroke={INK}
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
            {/* Specular highlight band */}
            <path
              d="M27 65 L73 65"
              stroke="#FFD447"
              strokeWidth="7"
              strokeLinecap="round"
            />
            <rect
              x="21"
              y="69"
              width="58"
              height="12"
              rx="5"
              fill="#FFB800"
              stroke={INK}
              strokeWidth="3.2"
            />
            {/* Jewels */}
            <circle cx="34" cy="75" r="3" fill="#FFFFFF" stroke={INK} strokeWidth="1.8" />
            <circle cx="50" cy="75" r="3.4" fill="#FF5A5F" stroke={INK} strokeWidth="1.8" />
            <circle cx="66" cy="75" r="3" fill="#FFFFFF" stroke={INK} strokeWidth="1.8" />
            {/* Crown top orbs */}
            <circle cx="15" cy="33" r="6" fill="#FFD447" stroke={INK} strokeWidth="3" />
            <circle cx="50" cy="16" r="7.5" fill="#FFD447" stroke={INK} strokeWidth="3.2" />
            <circle cx="85" cy="33" r="6" fill="#FFD447" stroke={INK} strokeWidth="3" />
            <circle cx="48" cy="13.5" r="2.2" fill="#FFFFFF" />
            {/* Highlight facet */}
            <path d="M29 55 L46 32" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" opacity="0.45" />
            <MascotFace cx={50} cy={55} scale={0.86} mood={mood} />
          </g>
        );

      case 'BOLT':
        return (
          <g>
            {/* Electric spark accents */}
            <path d="M16 24 L23 29 M14 38 L22 39" stroke="#FFB800" strokeWidth="3.4" strokeLinecap="round" />
            <path d="M84 22 L77 28 M86 58 L77 56" stroke="#FFB800" strokeWidth="3.4" strokeLinecap="round" />
            {/* Plump comic lightning bolt */}
            <path
              d="M58 10 L20 53 L47 53 L39 90 L80 43 L52 43 Z"
              fill={c.hex}
              stroke={INK}
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
            {/* Inner bright sheen */}
            <path
              d="M52 22 L32 46 L42 46"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.55"
            />
            {/* Face shield badge for clear legibility */}
            <ellipse cx="50" cy="48" rx="18" ry="13.5" fill="#FFFFFF" stroke={INK} strokeWidth="2.8" />
            <MascotFace cx={50} cy={48.5} scale={0.82} mood={mood} />
          </g>
        );

      case 'STAR':
        return (
          <g>
            {/* Speed glints */}
            <circle cx="18" cy="24" r="3" fill="#FFB800" stroke={INK} strokeWidth="1.8" />
            <circle cx="84" cy="26" r="2.6" fill="#FFB800" stroke={INK} strokeWidth="1.8" />
            {/* Rounded chunky 5-point star */}
            <path
              d="M50 10 L61.5 34 L88 37.5 L68.5 56 L73.5 82.5 L50 69.5 L26.5 82.5 L31.5 56 L12 37.5 L38.5 34 Z"
              fill={c.hex}
              stroke={INK}
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
            {/* Specular sheen */}
            <path
              d="M36 39 L47 22"
              stroke="#FFFFFF"
              strokeWidth="4.2"
              strokeLinecap="round"
              opacity="0.55"
            />
            {/* Cream face plate for contrast on dark colors */}
            <circle cx="50" cy="50" r="19" fill={c.tint} stroke={INK} strokeWidth="2.4" opacity="0.92" />
            <MascotFace cx={50} cy={50.5} scale={0.88} mood={mood} />
          </g>
        );

      case 'ROBOT':
        return (
          <g>
            {/* Antenna */}
            <line x1="50" y1="24" x2="50" y2="12" stroke={INK} strokeWidth="3.4" strokeLinecap="round" />
            <circle cx="50" cy="10" r="6" fill="#FFD447" stroke={INK} strokeWidth="3" />
            <circle cx="48" cy="8.5" r="1.8" fill="#FFFFFF" />
            {/* Side bolts/ears */}
            <rect x="11" y="42" width="11" height="20" rx="4" fill="#CBD5E1" stroke={INK} strokeWidth="3.2" />
            <rect x="78" y="42" width="11" height="20" rx="4" fill="#CBD5E1" stroke={INK} strokeWidth="3.2" />
            {/* Legs / base */}
            <rect x="33" y="79" width="12" height="9" rx="3" fill={c.shadow} stroke={INK} strokeWidth="2.8" />
            <rect x="55" y="79" width="12" height="9" rx="3" fill={c.shadow} stroke={INK} strokeWidth="2.8" />
            {/* Head box */}
            <rect x="20" y="25" width="60" height="56" rx="16" fill={c.hex} stroke={INK} strokeWidth="3.5" />
            {/* Gloss top edge */}
            <path d="M31 32 L64 32" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" opacity="0.45" />
            {/* Visor screen */}
            <rect x="27" y="37" width="46" height="33" rx="10" fill={c.tint} stroke={INK} strokeWidth="3" />
            <MascotFace cx={50} cy={53} scale={0.9} mood={mood} cheekColor="#FF9F1C" />
          </g>
        );

      case 'GEM':
        return (
          <g>
            {/* Outer diamond silhouette */}
            <path
              d="M27 20 L73 20 L90 42 L50 88 L10 42 Z"
              fill={c.hex}
              stroke={INK}
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
            {/* Top facet highlights */}
            <path d="M27 20 L50 20 L40 42 L10 42 Z" fill="#FFFFFF" opacity="0.32" />
            <path d="M50 20 L73 20 L90 42 L60 42 Z" fill={c.shadow} opacity="0.22" />
            <path d="M10 42 L90 42" stroke={INK} strokeWidth="2.8" />
            <path d="M27 20 L40 42 L50 88 L60 42 L73 20" fill="none" stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
            {/* Sparkle */}
            <path d="M18 18 L20 24 L26 26 L20 28 L18 34 L16 28 L10 26 L16 24 Z" fill="#FFD447" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
            {/* Face plate */}
            <ellipse cx="50" cy="54" rx="19" ry="14" fill="#FFFFFF" fillOpacity="0.92" stroke={INK} strokeWidth="2.5" />
            <MascotFace cx={50} cy={54.5} scale={0.82} mood={mood} />
          </g>
        );

      case 'CACTUS':
        return (
          <g>
            {/* Cheering left arm */}
            <path
              d="M34 52 L21 52 Q14 52 14 43 L14 33 Q14 27 20 27 Q26 27 26 33 L26 42 L34 42"
              fill={c.hex}
              stroke={INK}
              strokeWidth="3.2"
              strokeLinejoin="round"
            />
            {/* Cheering right arm */}
            <path
              d="M66 47 L79 47 Q86 47 86 38 L86 28 Q86 22 80 22 Q74 22 74 28 L74 37 L66 37"
              fill={c.hex}
              stroke={INK}
              strokeWidth="3.2"
              strokeLinejoin="round"
            />
            {/* Cactus main body */}
            <rect x="31" y="18" width="38" height="52" rx="19" fill={c.hex} stroke={INK} strokeWidth="3.4" />
            {/* Vertical ribs */}
            <path d="M40 28 L40 60 M60 28 L60 60" stroke={c.shadow} strokeWidth="2.4" strokeLinecap="round" opacity="0.45" />
            {/* Blossom flower on top */}
            <circle cx="50" cy="15" r="5" fill="#FF5A5F" stroke={INK} strokeWidth="2.2" />
            <circle cx="56" cy="18" r="4.2" fill="#FF9F1C" stroke={INK} strokeWidth="2" />
            <circle cx="44" cy="18" r="4.2" fill="#FFD447" stroke={INK} strokeWidth="2" />
            {/* Face plate */}
            <ellipse cx="50" cy="43" rx="15" ry="12" fill={c.tint} stroke={INK} strokeWidth="2.2" />
            <MascotFace cx={50} cy={43.5} scale={0.78} mood={mood} />
            {/* Terracotta pot */}
            <path
              d="M27 65 L73 65 L68 88 L32 88 Z"
              fill="#D97736"
              stroke={INK}
              strokeWidth="3.4"
              strokeLinejoin="round"
            />
            <rect x="23" y="60" width="54" height="10" rx="4" fill="#EA8E4B" stroke={INK} strokeWidth="3.2" />
            <path d="M31 73 L69 73" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" opacity="0.4" />
          </g>
        );

      case 'DUCK':
      default:
        return (
          <g>
            {/* Head tuft */}
            <path
              d="M44 19 Q49 6 55 18 Q60 12 62 20"
              fill={c.hex}
              stroke={INK}
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Plump duck body */}
            <ellipse cx="50" cy="64" rx="31" ry="22" fill={c.hex} stroke={INK} strokeWidth="3.5" />
            {/* Waving wing */}
            <path
              d="M24 59 Q13 48 21 41 Q30 43 34 55"
              fill={c.tint}
              stroke={INK}
              strokeWidth="3.2"
              strokeLinejoin="round"
            />
            <path
              d="M66 56 Q78 52 79 63 Q75 72 62 70"
              fill={c.tint}
              stroke={INK}
              strokeWidth="3"
              strokeLinejoin="round"
            />
            {/* Round duck head */}
            <circle cx="50" cy="39" r="22" fill={c.hex} stroke={INK} strokeWidth="3.5" />
            {/* Specular highlight */}
            <path d="M36 27 Q43 21 51 22" fill="none" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" opacity="0.55" />
            {/* Eyes */}
            {mood === 'celebrate' || mood === 'hyped' ? (
              <>
                <path d="M36 35 Q40 29 44 35" fill="none" stroke={INK} strokeWidth="3.2" strokeLinecap="round" />
                <path d="M56 35 Q60 29 64 35" fill="none" stroke={INK} strokeWidth="3.2" strokeLinecap="round" />
              </>
            ) : (
              <>
                <circle cx="40" cy="34" r="3.8" fill={INK} />
                <circle cx="41.2" cy="32.6" r="1.4" fill="#FFFFFF" />
                <circle cx="60" cy="34" r="3.8" fill={INK} />
                <circle cx="61.2" cy="32.6" r="1.4" fill="#FFFFFF" />
              </>
            )}
            {/* Rosy cheeks */}
            <ellipse cx="34" cy="42" rx="4.5" ry="2.6" fill="#FF8FA3" opacity="0.7" />
            <ellipse cx="66" cy="42" rx="4.5" ry="2.6" fill="#FF8FA3" opacity="0.7" />
            {/* Bright orange bill */}
            <path
              d="M39 42 Q50 37 61 42 Q61 52 50 53 Q39 52 39 42 Z"
              fill="#FF9F1C"
              stroke={INK}
              strokeWidth="3"
              strokeLinejoin="round"
            />
            <path d="M43 45.5 Q50 49 57 45.5" fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
          </g>
        );
    }
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className={`overflow-visible select-none ${className}`}
      aria-hidden="true"
    >
      {renderShape()}
    </svg>
  );
}
