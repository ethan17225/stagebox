import { describe, expect, it } from 'vitest';
import { getFireStreakSpec } from '@/components/round/fireStreakConfig';

describe('getFireStreakSpec', () => {
  it('stays inactive below streak 2', () => {
    for (const s of [-2, 0, 1]) {
      const spec = getFireStreakSpec(s);
      expect(spec.active).toBe(false);
      expect(spec.tier).toBe(0);
      expect(spec.emberCount).toBe(0);
      expect(spec.label).toBe('');
      expect(spec.milestoneCallout).toBeNull();
    }
  });

  it('escalates monotonically in size, glow, embers, flame height, and brightness across streaks 0..12', () => {
    let prev = getFireStreakSpec(0);
    for (let s = 1; s <= 12; s += 1) {
      const curr = getFireStreakSpec(s);
      expect(curr.tier).toBeGreaterThanOrEqual(prev.tier);
      expect(curr.badgeScale).toBeGreaterThanOrEqual(prev.badgeScale);
      expect(curr.glowPx).toBeGreaterThanOrEqual(prev.glowPx);
      expect(curr.emberCount).toBeGreaterThanOrEqual(prev.emberCount);
      expect(curr.flameHeightPx).toBeGreaterThanOrEqual(prev.flameHeightPx);
      expect(curr.brightness).toBeGreaterThanOrEqual(prev.brightness);
      prev = curr;
    }
  });

  it('assigns exact labels and milestone callouts for each tier', () => {
    expect(getFireStreakSpec(2).tier).toBe(1);
    expect(getFireStreakSpec(2).label).toBe('');

    expect(getFireStreakSpec(3).tier).toBe(2);
    expect(getFireStreakSpec(3).label).toBe('HOT!');
    expect(getFireStreakSpec(3).milestoneCallout).toBe('HEATING UP!');
    expect(getFireStreakSpec(4).milestoneCallout).toBeNull();

    expect(getFireStreakSpec(5).tier).toBe(3);
    expect(getFireStreakSpec(5).label).toBe('ON FIRE!');
    expect(getFireStreakSpec(5).milestoneCallout).toBe('ON FIRE!');
    expect(getFireStreakSpec(6).milestoneCallout).toBeNull();

    expect(getFireStreakSpec(7).tier).toBe(4);
    expect(getFireStreakSpec(7).label).toBe('INFERNO!');
    expect(getFireStreakSpec(7).milestoneCallout).toBe('INFERNO!');

    expect(getFireStreakSpec(10).label).toBe('UNSTOPPABLE!');
    expect(getFireStreakSpec(10).milestoneCallout).toBe('UNSTOPPABLE!');
  });
});
