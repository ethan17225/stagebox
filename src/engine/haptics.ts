import { useSettingsStore } from '@/store/useSettingsStore';

function vibrate(pattern: number | number[]): void {
  try {
    if (!useSettingsStore.getState().hapticsEnabled) return;
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
      return;
    }
    navigator.vibrate(pattern);
  } catch {
    // ignore unsupported/blocked vibration calls
  }
}

export const haptics = {
  tap: (): void => vibrate(10),
  correct: (): void => vibrate([18, 30, 28]),
  streakHit: (streak: number): void =>
    vibrate(
      streak >= 5
        ? [18, 22, 26, 22, 34]
        : streak >= 3
          ? [18, 26, 32]
          : [18, 30, 28]
    ),
  countdownTick: (): void => vibrate(16),
  countdownGo: (): void => vibrate([22, 24, 38]),
  pass: (): void => vibrate(25),
  undo: (): void => vibrate([12, 20, 12]),
  urgentTick: (): void => vibrate(14),
  buzzer: (): void => vibrate([120, 40, 180]),
  victory: (): void => vibrate([35, 40, 35, 40, 90]),
};

export const { tap, correct, streakHit, countdownTick, countdownGo, pass, undo, urgentTick, buzzer, victory } = haptics;
