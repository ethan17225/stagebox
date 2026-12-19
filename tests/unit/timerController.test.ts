import { describe, expect, it, vi } from 'vitest';
import {
  TimerController,
  type TimerVisualState,
} from '@/engine/timerController';

function createFakeScheduler() {
  let nowMs = 0;
  let nextId = 1;
  const callbacks = new Map<number, FrameRequestCallback>();

  const visualRef: TimerVisualState = {
    progress: 1,
    remainingMs: 0,
    running: false,
    remainingSec: 0,
    isUrgent: false,
    isCritical: false,
  };

  const controller = new TimerController({
    now: () => nowMs,
    requestFrame: (cb) => {
      const id = nextId++;
      callbacks.set(id, cb);
      return id;
    },
    cancelFrame: (id) => {
      callbacks.delete(id);
    },
    visualRef,
  });

  const advance = (deltaMs: number) => {
    nowMs += deltaMs;
    const pending = Array.from(callbacks.entries());
    callbacks.clear();
    for (const [, cb] of pending) {
      cb(nowMs);
    }
  };

  const jumpWithoutFrames = (deltaMs: number) => {
    nowMs += deltaMs;
  };

  return { controller, visualRef, advance, jumpWithoutFrames, getNow: () => nowMs };
}

describe('TimerController', () => {
  it('ticks on integer second boundaries and updates timerVisualRef', () => {
    const { controller, visualRef, advance } = createFakeScheduler();
    const onTick = vi.fn();
    const onExpire = vi.fn();

    controller.start(15_000, { onTick, onExpire });

    expect(controller.isRunning()).toBe(true);
    expect(onTick).toHaveBeenCalledWith(15, 15_000);
    expect(visualRef.progress).toBe(1);
    expect(visualRef.isUrgent).toBe(false);

    // Sub-second within same integer second should not fire onTick again
    advance(400);
    expect(onTick).toHaveBeenCalledTimes(1);
    expect(controller.getRemainingMs()).toBe(14_600);

    // Crossing 14s boundary fires onTick(14, ...)
    advance(700);
    expect(onTick).toHaveBeenLastCalledWith(14, 13_900);
    expect(visualRef.remainingSec).toBe(14);
    expect(visualRef.progress).toBeCloseTo(13_900 / 15_000, 4);
    expect(onExpire).not.toHaveBeenCalled();
  });

  it('stays drift-free across frame hiccups', () => {
    const { controller, jumpWithoutFrames, advance } = createFakeScheduler();
    controller.start(60_000);

    // Simulate a big 12.3s tab stall without intermediate RAF frames
    jumpWithoutFrames(12_300);
    advance(200); // total 12_500ms elapsed

    expect(controller.getRemainingMs()).toBe(47_500);
  });

  it('preserves exact remainingMs across pause and resume', () => {
    const { controller, visualRef, advance, jumpWithoutFrames } =
      createFakeScheduler();
    const onExpire = vi.fn();
    controller.start(10_000, { onExpire });

    advance(3_250);
    const pausedAt = controller.pause();

    expect(pausedAt).toBe(6_750);
    expect(controller.isRunning()).toBe(false);
    expect(visualRef.running).toBe(false);

    // Time passing while paused must not consume round time
    jumpWithoutFrames(20_000);
    expect(controller.getRemainingMs()).toBe(6_750);

    controller.resume();
    expect(controller.isRunning()).toBe(true);
    expect(visualRef.running).toBe(true);

    advance(2_000);
    expect(controller.getRemainingMs()).toBe(4_750);
    expect(visualRef.isCritical).toBe(true);

    advance(4_750);
    expect(controller.getRemainingMs()).toBe(0);
    expect(onExpire).toHaveBeenCalledTimes(1);
  });

  it('emits 10Hz onSubSecond below 10s and fires onExpire exactly once at 0.0s', () => {
    const { controller, visualRef, advance } = createFakeScheduler();
    const onSubSecond = vi.fn();
    const onExpire = vi.fn();

    controller.start(11_000, { onSubSecond, onExpire });

    advance(500); // 10.5s left -> not urgent yet
    expect(onSubSecond).not.toHaveBeenCalled();
    expect(visualRef.isUrgent).toBe(false);

    advance(600); // 9.9s left -> enters urgent zone
    expect(visualRef.isUrgent).toBe(true);
    expect(onSubSecond).toHaveBeenCalledTimes(1);

    // 50ms later should NOT emit again (10Hz throttle)
    advance(50);
    expect(onSubSecond).toHaveBeenCalledTimes(1);

    // 60ms later (110ms since last emission) SHOULD emit
    advance(60);
    expect(onSubSecond).toHaveBeenCalledTimes(2);

    // Cross zero multiple times -> onExpire fires only once
    advance(12_000);
    advance(1_000);
    expect(onExpire).toHaveBeenCalledTimes(1);
    expect(controller.isRunning()).toBe(false);
    expect(visualRef.progress).toBe(0);
    expect(visualRef.remainingMs).toBe(0);
    expect(visualRef.isUrgent).toBe(false);
    expect(visualRef.isCritical).toBe(false);
  });
});
