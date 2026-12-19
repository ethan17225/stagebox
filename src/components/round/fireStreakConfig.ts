export type FireStreakTier = 0 | 1 | 2 | 3 | 4;

export interface FireStreakPalette {
  outer: string;
  mid: string;
  core: string;
  border: string;
  shadow: string;
  glow: string;
  glowOuter: string;
  badgeBg: string;
  badgeFg: string;
  rimGradient: string;
}

export interface FireStreakSpec {
  tier: FireStreakTier;
  active: boolean;
  label: string;
  milestoneCallout: string | null;
  badgeScale: number;
  glowPx: number;
  emberCount: number;
  flameHeightPx: number;
  brightness: number;
  intensity: number;
  palette: FireStreakPalette;
}

const INACTIVE_PALETTE: FireStreakPalette = {
  outer: '#FF9F1C',
  mid: '#FFD447',
  core: '#FFF8DC',
  border: 'var(--ink-primary)',
  shadow: 'var(--ink-shadow)',
  glow: 'rgba(255, 184, 0, 0)',
  glowOuter: 'rgba(255, 122, 0, 0)',
  badgeBg: 'var(--accent-gold)',
  badgeFg: 'var(--ink-primary)',
  rimGradient: 'linear-gradient(90deg, #FFB800, #FF9F1C)',
};

export function getFireStreakSpec(streak: number): FireStreakSpec {
  const s = Math.max(0, Math.floor(Number.isFinite(streak) ? streak : 0));

  if (s < 2) {
    return {
      tier: 0,
      active: false,
      label: '',
      milestoneCallout: null,
      badgeScale: 1,
      glowPx: 0,
      emberCount: 0,
      flameHeightPx: 0,
      brightness: 1,
      intensity: 0,
      palette: INACTIVE_PALETTE,
    };
  }

  if (s === 2) {
    return {
      tier: 1,
      active: true,
      label: '',
      milestoneCallout: null,
      badgeScale: 1.0,
      glowPx: 14,
      emberCount: 4,
      flameHeightPx: 26,
      brightness: 1.02,
      intensity: 0.28,
      palette: {
        outer: '#F59E0B',
        mid: '#FFB800',
        core: '#FFF1B8',
        border: '#B45309',
        shadow: '#78350F',
        glow: 'rgba(255, 184, 0, 0.45)',
        glowOuter: 'rgba(255, 159, 28, 0.2)',
        badgeBg: 'linear-gradient(135deg, #FFD447 0%, #FF9F1C 100%)',
        badgeFg: '#1B1A24',
        rimGradient: 'linear-gradient(90deg, #FF9F1C 0%, #FFD447 50%, #FF9F1C 100%)',
      },
    };
  }

  if (s === 3 || s === 4) {
    const is4 = s === 4;
    return {
      tier: 2,
      active: true,
      label: 'HOT!',
      milestoneCallout: s === 3 ? 'HEATING UP!' : null,
      badgeScale: is4 ? 1.18 : 1.12,
      glowPx: is4 ? 28 : 22,
      emberCount: 8,
      flameHeightPx: is4 ? 35 : 32,
      brightness: is4 ? 1.14 : 1.08,
      intensity: is4 ? 0.56 : 0.48,
      palette: {
        outer: '#FF5A00',
        mid: '#FF9F1C',
        core: '#FFE680',
        border: '#D95D00',
        shadow: '#7C2D12',
        glow: 'rgba(255, 122, 0, 0.58)',
        glowOuter: 'rgba(255, 184, 0, 0.34)',
        badgeBg: 'linear-gradient(135deg, #FFE680 0%, #FFB800 35%, #FF7A00 100%)',
        badgeFg: '#1B1A24',
        rimGradient: 'linear-gradient(90deg, #FF7A00 0%, #FFD447 50%, #FF7A00 100%)',
      },
    };
  }

  if (s === 5 || s === 6) {
    const is6 = s === 6;
    return {
      tier: 3,
      active: true,
      label: 'ON FIRE!',
      milestoneCallout: s === 5 ? 'ON FIRE!' : null,
      badgeScale: is6 ? 1.32 : 1.26,
      glowPx: is6 ? 44 : 36,
      emberCount: 14,
      flameHeightPx: is6 ? 44 : 40,
      brightness: is6 ? 1.28 : 1.22,
      intensity: is6 ? 0.8 : 0.72,
      palette: {
        outer: '#FF3B1F',
        mid: '#FF7A00',
        core: '#FFF6CC',
        border: '#E5391B',
        shadow: '#7A1D12',
        glow: 'rgba(255, 59, 31, 0.68)',
        glowOuter: 'rgba(255, 162, 0, 0.46)',
        badgeBg: 'linear-gradient(135deg, #FFF6CC 0%, #FFD447 28%, #FF7A00 66%, #FF3B1F 100%)',
        badgeFg: '#1B1A24',
        rimGradient: 'linear-gradient(90deg, #FF3B1F 0%, #FF7A00 28%, #FFD447 52%, #FF7A00 76%, #FF3B1F 100%)',
      },
    };
  }

  const extra = s - 7;
  return {
    tier: 4,
    active: true,
    label: s >= 10 ? 'UNSTOPPABLE!' : 'INFERNO!',
    milestoneCallout: s === 7 ? 'INFERNO!' : s === 10 ? 'UNSTOPPABLE!' : null,
    badgeScale: Math.min(1.46, 1.38 + extra * 0.03),
    glowPx: Math.min(68, 52 + extra * 4),
    emberCount: 20,
    flameHeightPx: Math.min(56, 48 + extra * 2),
    brightness: Math.min(1.45, 1.34 + extra * 0.03),
    intensity: 1,
    palette: {
      outer: '#F04438',
      mid: '#FF5A1F',
      core: '#FFFFFF',
      border: '#FF5A1F',
      shadow: '#6D140E',
      glow: 'rgba(255, 90, 31, 0.82)',
      glowOuter: 'rgba(255, 212, 71, 0.62)',
      badgeBg: 'linear-gradient(135deg, #FFFFFF 0%, #FFF6CC 22%, #FFD447 46%, #FF5A1F 78%, #F04438 100%)',
      badgeFg: '#1B1A24',
      rimGradient: 'linear-gradient(90deg, #F04438 0%, #FF5A1F 20%, #FFD447 45%, #FFFFFF 55%, #FFD447 68%, #FF5A1F 85%, #F04438 100%)',
    },
  };
}
