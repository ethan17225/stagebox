import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import { loadUserPrefs, saveUserPrefs } from '@/persistence/localPrefs';
import {
  DEFAULT_USER_PREFS,
  type ReducedMotionOverride,
  type UserPrefs,
} from '@/types/game';

interface SettingsStoreState extends UserPrefs {
  setMasterVolume: (volume: number) => void;
  toggleMuted: () => void;
  setMuted: (muted: boolean) => void;
  setHapticsEnabled: (enabled: boolean) => void;
  setReducedMotionOverride: (value: ReducedMotionOverride) => void;
  setShowKeyboardHints: (enabled: boolean) => void;
  setShowVietnameseMeaning: (enabled: boolean) => void;
  toggleVietnameseMeaning: () => void;
  resetPrefs: () => void;
}

function extractPrefs(state: SettingsStoreState): UserPrefs {
  return {
    masterVolume: state.masterVolume,
    muted: state.muted,
    hapticsEnabled: state.hapticsEnabled,
    reducedMotionOverride: state.reducedMotionOverride,
    showKeyboardHints: state.showKeyboardHints,
    showVietnameseMeaning: state.showVietnameseMeaning,
  };
}

const initialPrefs = loadUserPrefs();

export const useSettingsStore = create<SettingsStoreState>()(
  subscribeWithSelector((set) => {
    const updateAndPersist = (patch: Partial<UserPrefs>) => {
      set((state) => {
        const next = { ...extractPrefs(state), ...patch };
        saveUserPrefs(next);
        return patch;
      });
    };

    return {
      ...initialPrefs,

      setMasterVolume: (volume) => {
        const clamped = Number.isFinite(volume)
          ? Math.min(1, Math.max(0, volume))
          : DEFAULT_USER_PREFS.masterVolume;
        updateAndPersist({ masterVolume: clamped });
      },

      toggleMuted: () => {
        set((state) => {
          const next = { ...extractPrefs(state), muted: !state.muted };
          saveUserPrefs(next);
          return { muted: next.muted };
        });
      },

      setMuted: (muted) => updateAndPersist({ muted }),

      setHapticsEnabled: (hapticsEnabled) => updateAndPersist({ hapticsEnabled }),

      setReducedMotionOverride: (reducedMotionOverride) =>
        updateAndPersist({ reducedMotionOverride }),

      setShowKeyboardHints: (showKeyboardHints) =>
        updateAndPersist({ showKeyboardHints }),

      setShowVietnameseMeaning: (showVietnameseMeaning) =>
        updateAndPersist({ showVietnameseMeaning }),

      toggleVietnameseMeaning: () => {
        set((state) => {
          const nextVal = !state.showVietnameseMeaning;
          const next = { ...extractPrefs(state), showVietnameseMeaning: nextVal };
          saveUserPrefs(next);
          return { showVietnameseMeaning: nextVal };
        });
      },

      resetPrefs: () => {
        const defaults = { ...DEFAULT_USER_PREFS };
        saveUserPrefs(defaults);
        set(defaults);
      },
    };
  }),
);
