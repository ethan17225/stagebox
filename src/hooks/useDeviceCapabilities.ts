import { useEffect, useState } from 'react';
import { useSettingsStore } from '@/store/useSettingsStore';
import type { ReducedMotionOverride } from '@/types/game';

export interface DeviceCapabilities {
  isMobile: boolean; // width < 768 or coarse pointer narrow
  isLandscape: boolean; // width > height
  isTouch: boolean; // pointer: coarse
  reducedMotion: boolean; // respects OS prefers-reduced-motion + useSettingsStore.reducedMotionOverride
}

function readMatchMedia(query: string): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  try {
    return window.matchMedia(query).matches;
  } catch {
    return false;
  }
}

function computeCapabilities(override: ReducedMotionOverride): DeviceCapabilities {
  const width = typeof window !== 'undefined' ? window.innerWidth : 1024;
  const height = typeof window !== 'undefined' ? window.innerHeight : 768;
  const isTouch = readMatchMedia('(pointer: coarse)');
  const isLandscape = width > height;
  const isMobile =
    width < 768 || (isLandscape && height < 520) || (isTouch && width < 960);
  const osReduced = readMatchMedia('(prefers-reduced-motion: reduce)');
  const reducedMotion =
    override === 'reduce' ? true : override === 'no-preference' ? false : osReduced;

  return {
    isMobile,
    isLandscape,
    isTouch,
    reducedMotion,
  };
}

export function useDeviceCapabilities(): DeviceCapabilities {
  const override = useSettingsStore((s) => s.reducedMotionOverride);
  const [caps, setCaps] = useState<DeviceCapabilities>(() => computeCapabilities(override));

  // Sync root data-reduced-motion attribute whenever the user overrides it
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    if (override === 'reduce' || override === 'no-preference') {
      root.dataset.reducedMotion = override;
    } else {
      delete root.dataset.reducedMotion;
    }
  }, [override]);

  useEffect(() => {
    const update = () => {
      setCaps((prev) => {
        const next = computeCapabilities(override);
        if (
          prev.isMobile === next.isMobile &&
          prev.isLandscape === next.isLandscape &&
          prev.isTouch === next.isTouch &&
          prev.reducedMotion === next.reducedMotion
        ) {
          return prev;
        }
        return next;
      });
    };

    update();

    if (typeof window === 'undefined') return;
    window.addEventListener('resize', update, { passive: true });
    window.addEventListener('orientationchange', update, { passive: true });

    const motionMq =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    const pointerMq =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(pointer: coarse)')
        : null;

    motionMq?.addEventListener?.('change', update);
    pointerMq?.addEventListener?.('change', update);

    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
      motionMq?.removeEventListener?.('change', update);
      pointerMq?.removeEventListener?.('change', update);
    };
  }, [override]);

  return caps;
}
