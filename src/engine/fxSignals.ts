/**
 * Lean zero-re-render signal bus for celebration particle FX and card fling choreography.
 * Supports listener wakeup so CelebrationFxCanvas sleeps at 0% CPU when idle.
 */

export type CardDecision = 'IDLE' | 'CORRECT' | 'PASS' | 'FLIP_IN';
export type RoundBurstKind = 'CORRECT' | 'PASS' | 'ALPHA';

export interface CardGestureSignal {
  dragX: number;
  dragProgress: number;
  decision: CardDecision;
  decisionSeq: number;
}

export interface RoundBurstSignal {
  kind: RoundBurstKind;
  seq: number;
  streak: number;
  points: number;
}

export interface ConfettiBurstSignal {
  triggerSeq: number;
}

export const cardGestureRef: CardGestureSignal = {
  dragX: 0,
  dragProgress: 0,
  decision: 'IDLE',
  decisionSeq: 0,
};

export const roundBurstRef: RoundBurstSignal = {
  kind: 'CORRECT',
  seq: 0,
  streak: 0,
  points: 1,
};

export const confettiBurstRef: ConfettiBurstSignal = {
  triggerSeq: 0,
};

const wakeListeners = new Set<() => void>();

export function subscribeFxWake(cb: () => void): () => void {
  wakeListeners.add(cb);
  return () => {
    wakeListeners.delete(cb);
  };
}

function notifyWake(): void {
  for (const listener of wakeListeners) {
    listener();
  }
}

export function triggerCardDecision(decision: CardDecision): void {
  cardGestureRef.decision = decision;
  cardGestureRef.decisionSeq += 1;
  if (decision === 'IDLE') {
    cardGestureRef.dragX = 0;
    cardGestureRef.dragProgress = 0;
  }
}

export function triggerRoundBurst(
  kind: RoundBurstKind,
  streak = 0,
  points = 1
): void {
  roundBurstRef.kind = kind;
  roundBurstRef.streak = streak;
  roundBurstRef.points = points;
  roundBurstRef.seq += 1;
  notifyWake();
}

export function triggerConfettiBurst(): void {
  confettiBurstRef.triggerSeq += 1;
  notifyWake();
}

export function resetFxSignals(): void {
  cardGestureRef.dragX = 0;
  cardGestureRef.dragProgress = 0;
  cardGestureRef.decision = 'IDLE';
  cardGestureRef.decisionSeq = 0;
}
