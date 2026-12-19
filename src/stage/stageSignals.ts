/**
 * Zero-re-render mutable signal bus linking gesture/timer/store events
 * directly to the 2D Canvas FX loop and rAF DOM transforms at 60fps.
 */

export type CardDecision = 'IDLE' | 'CORRECT' | 'PASS' | 'FLIP_IN';
export type RoundBurstKind = 'CORRECT' | 'PASS' | 'ALPHA';

export interface CardGestureSignal {
  dragX: number;
  dragProgress: number;
  decision: CardDecision;
  decisionSeq: number;
}

export interface HoldProgressSignal {
  value: number;
}

export interface ConfettiBurstSignal {
  triggerSeq: number;
}

export interface RoundBurstSignal {
  kind: RoundBurstKind;
  seq: number;
  streak: number;
  points: number;
}

export interface StageTimerSignal {
  progress: number;
  remainingMs: number;
  running: boolean;
  remainingSec: number;
  isUrgent: boolean;
  isCritical: boolean;
}

export interface MascotPopSignal {
  x: number;
  y: number;
  color: string;
  seq: number;
}

export const cardGestureRef: CardGestureSignal = {
  dragX: 0,
  dragProgress: 0,
  decision: 'IDLE',
  decisionSeq: 0,
};

export const curtainHoldProgressRef: HoldProgressSignal = {
  value: 0,
};

export const confettiBurstRef: ConfettiBurstSignal = {
  triggerSeq: 0,
};

export const roundBurstRef: RoundBurstSignal = {
  kind: 'CORRECT',
  seq: 0,
  streak: 0,
  points: 1,
};

export const stageTimerRef: StageTimerSignal = {
  progress: 1,
  remainingMs: 60000,
  running: false,
  remainingSec: 60,
  isUrgent: false,
  isCritical: false,
};

export const mascotPopRef: MascotPopSignal = {
  x: 0,
  y: 0,
  color: '#FFB800',
  seq: 0,
};

export function triggerCardDecision(decision: CardDecision): void {
  cardGestureRef.decision = decision;
  cardGestureRef.decisionSeq += 1;
  if (decision === 'IDLE') {
    cardGestureRef.dragX = 0;
    cardGestureRef.dragProgress = 0;
  }
}

export function triggerConfettiBurst(): void {
  confettiBurstRef.triggerSeq += 1;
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
}

export function triggerMascotPop(x: number, y: number, color: string): void {
  mascotPopRef.x = x;
  mascotPopRef.y = y;
  mascotPopRef.color = color;
  mascotPopRef.seq += 1;
}

export function resetStageSignals(): void {
  cardGestureRef.dragX = 0;
  cardGestureRef.dragProgress = 0;
  cardGestureRef.decision = 'IDLE';
  cardGestureRef.decisionSeq = 0;
  curtainHoldProgressRef.value = 0;
  stageTimerRef.progress = 1;
  stageTimerRef.remainingMs = 60000;
  stageTimerRef.running = false;
  stageTimerRef.remainingSec = 60;
  stageTimerRef.isUrgent = false;
  stageTimerRef.isCritical = false;
}
