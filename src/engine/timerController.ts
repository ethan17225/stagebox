import { stageTimerRef } from '@/three/stageSignals';

export interface TimerVisualState {
  progress: number;
  remainingMs: number;
  running: boolean;
  remainingSec: number;
  isUrgent: boolean;
  isCritical: boolean;
}

export const timerVisualRef: TimerVisualState = {
  progress: 1,
  remainingMs: 0,
  running: false,
  remainingSec: 0,
  isUrgent: false,
  isCritical: false,
};

export interface TimerCallbacks {
  onTick?: (remainingSec: number, remainingMs: number) => void;
  onSubSecond?: (remainingMs: number) => void;
  onExpire?: () => void;
}

export interface TimerControllerOptions {
  now?: () => number;
  requestFrame?: (cb: FrameRequestCallback) => number;
  cancelFrame?: (id: number) => void;
  visualRef?: TimerVisualState;
}

const URGENT_THRESHOLD_MS = 10_000;
const CRITICAL_THRESHOLD_MS = 5_000;
const SUB_SECOND_INTERVAL_MS = 100;

function defaultNow(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

function defaultRequestFrame(cb: FrameRequestCallback): number {
  if (typeof requestAnimationFrame === 'function') {
    return requestAnimationFrame(cb);
  }
  return setTimeout(() => cb(defaultNow()), 16) as unknown as number;
}

function defaultCancelFrame(id: number): void {
  if (typeof cancelAnimationFrame === 'function') {
    cancelAnimationFrame(id);
  } else {
    clearTimeout(id);
  }
}

export class TimerController {
  private readonly now: () => number;
  private readonly requestFrame: (cb: FrameRequestCallback) => number;
  private readonly cancelFrame: (id: number) => void;
  private readonly visualRef: TimerVisualState;

  private rafId: number | null = null;
  private durationMs = 0;
  private remainingMs = 0;
  private endAtMs = 0;
  private running = false;
  private expired = false;
  private lastWholeSec = -1;
  private lastSubSecondAt = -Infinity;
  private callbacks: TimerCallbacks = {};

  constructor(options: TimerControllerOptions = {}) {
    this.now = options.now ?? defaultNow;
    this.requestFrame = options.requestFrame ?? defaultRequestFrame;
    this.cancelFrame = options.cancelFrame ?? defaultCancelFrame;
    this.visualRef = options.visualRef ?? timerVisualRef;
  }

  start(durationMs: number, callbacks: TimerCallbacks = {}): void {
    this.clearLoop();
    this.callbacks = callbacks;
    this.durationMs = Math.max(0, durationMs);
    this.remainingMs = this.durationMs;
    this.expired = false;
    this.lastSubSecondAt = -Infinity;

    const currentNow = this.now();
    this.endAtMs = currentNow + this.durationMs;
    this.running = this.durationMs > 0;

    const wholeSec = Math.ceil(this.remainingMs / 1000);
    this.lastWholeSec = wholeSec;
    this.updateVisualRef();

    if (this.durationMs === 0) {
      this.handleExpiry();
      return;
    }

    this.callbacks.onTick?.(wholeSec, this.remainingMs);
    this.scheduleNextFrame();
  }

  pause(): number {
    if (!this.running) {
      return this.remainingMs;
    }
    this.remainingMs = Math.max(0, this.endAtMs - this.now());
    this.running = false;
    this.clearLoop();
    this.updateVisualRef();
    return this.remainingMs;
  }

  resume(): void {
    if (this.running || this.expired || this.remainingMs <= 0) {
      return;
    }
    this.endAtMs = this.now() + this.remainingMs;
    this.running = true;
    this.lastSubSecondAt = -Infinity;
    this.updateVisualRef();
    this.scheduleNextFrame();
  }

  stop(): void {
    this.clearLoop();
    this.running = false;
    this.expired = false;
    this.remainingMs = 0;
    this.durationMs = 0;
    this.lastWholeSec = -1;
    this.lastSubSecondAt = -Infinity;
    this.callbacks = {};
    this.updateVisualRef();
  }

  getRemainingMs(): number {
    if (!this.running) {
      return this.remainingMs;
    }
    return Math.max(0, this.endAtMs - this.now());
  }

  getDurationMs(): number {
    return this.durationMs;
  }

  isRunning(): boolean {
    return this.running;
  }

  tickNow(): void {
    if (!this.running) return;
    const nowMs = this.now();
    const remaining = Math.max(0, this.endAtMs - nowMs);
    this.remainingMs = remaining;

    if (remaining <= 0) {
      this.handleExpiry();
      return;
    }

    const wholeSec = Math.ceil(remaining / 1000);
    this.updateVisualRef();

    if (wholeSec !== this.lastWholeSec) {
      this.lastWholeSec = wholeSec;
      this.callbacks.onTick?.(wholeSec, remaining);
    }

    if (
      remaining <= URGENT_THRESHOLD_MS &&
      nowMs - this.lastSubSecondAt >= SUB_SECOND_INTERVAL_MS
    ) {
      this.lastSubSecondAt = nowMs;
      this.callbacks.onSubSecond?.(remaining);
    }

    this.scheduleNextFrame();
  }

  private handleExpiry(): void {
    if (this.expired) return;
    this.expired = true;
    this.running = false;
    this.remainingMs = 0;
    this.clearLoop();
    this.updateVisualRef();

    if (this.lastWholeSec !== 0) {
      this.lastWholeSec = 0;
      this.callbacks.onTick?.(0, 0);
    }
    const onExpire = this.callbacks.onExpire;
    this.callbacks = {};
    onExpire?.();
  }

  private updateVisualRef(): void {
    const progress =
      this.durationMs > 0
        ? Math.min(1, Math.max(0, this.remainingMs / this.durationMs))
        : 0;
    const remainingSec = Math.ceil(this.remainingMs / 1000);
    this.visualRef.progress = progress;
    this.visualRef.remainingMs = this.remainingMs;
    this.visualRef.running = this.running;
    this.visualRef.remainingSec = remainingSec;
    this.visualRef.isUrgent =
      this.running && this.remainingMs <= URGENT_THRESHOLD_MS && this.remainingMs > 0;
    this.visualRef.isCritical =
      this.running && this.remainingMs <= CRITICAL_THRESHOLD_MS && this.remainingMs > 0;
  }

  private scheduleNextFrame(): void {
    if (!this.running) return;
    this.rafId = this.requestFrame(() => {
      this.rafId = null;
      this.tickNow();
    });
  }

  private clearLoop(): void {
    if (this.rafId !== null) {
      this.cancelFrame(this.rafId);
      this.rafId = null;
    }
  }
}

export const timerController = new TimerController({ visualRef: stageTimerRef });
