import { beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_RULES_BY_MODE,
  DEFAULT_TEAMS,
  STORAGE_KEYS,
  clearActiveMatchSnapshot,
  loadLastRules,
} from '@/persistence/localPrefs';
import {
  recomputeRoundFromEvents,
  useGameStore,
} from '@/store/useGameStore';
import { useToastStore } from '@/store/useToastStore';
import type { RoundEvent, Team, WordEntry } from '@/types/game';

const TEAMS_2: Team[] = DEFAULT_TEAMS.map((t) => ({ ...t }));

const TEAMS_3: Team[] = [
  ...TEAMS_2,
  {
    id: 'team-emerald-fox',
    name: 'Neon Foxes',
    colorId: 'emerald',
    totemId: 'STAR',
    order: 2,
  },
];

function makeAlphaWords(): WordEntry[] {
  return 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((letter) => ({
    id: `alpha-${letter}`,
    text: `${letter}Word`,
    meaningVi: `Nghĩa ${letter}`,
    category: 'Alpha',
    difficulty: 'EASY',
    letter,
  }));
}

function makeCharadesWords(): WordEntry[] {
  return [
    { id: 'c1', text: 'Skiing', category: 'Sports', difficulty: 'EASY' },
    { id: 'c2', text: 'Baking', category: 'Home', difficulty: 'EASY' },
    { id: 'c3', text: 'Juggling', category: 'Fun', difficulty: 'MEDIUM' },
    { id: 'c4', text: 'Surfing', category: 'Sports', difficulty: 'EASY' },
    { id: 'c5', text: 'Painting', category: 'Art', difficulty: 'EASY' },
  ];
}

describe('useGameStore FSM & deterministic scoring', () => {
  beforeEach(() => {
    localStorage.clear();
    clearActiveMatchSnapshot();
    useToastStore.getState().clearToasts();
    const store = useGameStore.getState();
    store.returnToHub({ clearSnapshot: true });
    store.setWordPool(makeCharadesWords(), { rng: () => 0.15 });
  });

  it('enforces 320ms debounce on registerCorrect and registerPass', () => {
    const store = useGameStore.getState();
    store.startMatch(TEAMS_2, {
      mode: 'CHARADES',
      roundsPerTeam: 1,
      passLimitPerRound: 2,
    });
    store.beginRound();

    const r1 = useGameStore.getState().registerCorrect({ nowMs: 1000 });
    expect(r1.ok).toBe(true);

    // Within 320ms -> debounced
    const r2 = useGameStore.getState().registerCorrect({ nowMs: 1200 });
    expect(r2).toEqual({ ok: false, reason: 'DEBOUNCED' });

    const p1 = useGameStore.getState().registerPass({ nowMs: 1310 });
    expect(p1).toEqual({ ok: false, reason: 'DEBOUNCED' });

    // After 320ms -> accepted
    const r3 = useGameStore.getState().registerCorrect({ nowMs: 1320 });
    expect(r3.ok).toBe(true);
    expect(useGameStore.getState().activeRound?.events).toHaveLength(2);
  });

  it('calculates streak bonuses, pass penalties, and enforces pass limit', () => {
    const store = useGameStore.getState();
    store.startMatch(TEAMS_2, {
      mode: 'CHARADES',
      roundsPerTeam: 1,
      pointsPerCorrect: 1,
      streakBonusThreshold: 3,
      streakBonusPoints: 1,
      passLimitPerRound: 2,
      passPenaltyPoints: 1,
    });
    store.beginRound();

    // 3 correct -> 1 + 1 + (1+1 streak bonus) = 4
    expect(useGameStore.getState().registerCorrect({ nowMs: 1000 }).ok).toBe(true);
    expect(useGameStore.getState().registerCorrect({ nowMs: 1500 }).ok).toBe(true);
    const third = useGameStore.getState().registerCorrect({ nowMs: 2000 });
    expect(third.ok).toBe(true);
    expect(third.event?.streakAtTime).toBe(3);
    expect(third.event?.awardedPoints).toBe(2);

    // 2 passes (hits limit, resets streak, -1 each)
    const p1 = useGameStore.getState().registerPass({ nowMs: 2500 });
    expect(p1.ok).toBe(true);
    expect(p1.event?.awardedPoints).toBe(-1);
    const p2 = useGameStore.getState().registerPass({ nowMs: 3000 });
    expect(p2.ok).toBe(true);

    // 3rd pass blocked without modifying state
    const before = useGameStore.getState().activeRound;
    const p3 = useGameStore.getState().registerPass({ nowMs: 3500 });
    expect(p3).toEqual({ ok: false, reason: 'PASS_LIMIT_REACHED' });
    expect(useGameStore.getState().activeRound).toEqual(before);

    // Buzzer captures unresolved active word
    useGameStore.getState().handleTimerExpired();
    const recap = useGameStore.getState().lastRecap!;
    expect(useGameStore.getState().phase).toBe('ROUND_RECAP');
    expect(recap.basePoints).toBe(3);
    expect(recap.streakBonusTotal).toBe(1);
    expect(recap.passPenaltyTotal).toBe(2);
    expect(recap.totalPoints).toBe(2);
    expect(recap.voidCount).toBe(1);
    expect(recap.events[recap.events.length - 1].voidReason).toBe('BUZZER_UNRESOLVED');
  });

  it('live undo restores exact word, streak, passesUsed, and alpha letter', () => {
    const store = useGameStore.getState();
    store.setWordPool(makeAlphaWords(), { rng: () => 0.1 });
    store.startMatch(TEAMS_2, {
      mode: 'ALPHA_CLUES',
      alphaRangeStart: 'A',
      alphaRangeEnd: 'Z',
      passLimitPerRound: 2,
    });
    store.beginRound();

    const wordA = useGameStore.getState().activeRound!.currentWord!;
    expect(wordA.letter).toBe('A');

    useGameStore.getState().registerCorrect({ nowMs: 1000 });
    expect(useGameStore.getState().activeRound!.currentLetter).toBe('B');
    expect(useGameStore.getState().activeRound!.currentStreak).toBe(1);

    const wordB = useGameStore.getState().activeRound!.currentWord!;
    useGameStore.getState().registerPass({ nowMs: 1500 });
    expect(useGameStore.getState().activeRound!.currentStreak).toBe(0);
    expect(useGameStore.getState().activeRound!.passesUsed).toBe(1);

    // Undo pass -> restores wordB, streak 1, passesUsed 0, letter B
    const undo1 = useGameStore.getState().undoLastAction();
    expect(undo1.ok).toBe(true);
    let active = useGameStore.getState().activeRound!;
    expect(active.currentWord?.id).toBe(wordB.id);
    expect(active.currentStreak).toBe(1);
    expect(active.passesUsed).toBe(0);
    expect(active.currentLetter).toBe('B');

    // Undo correct -> restores wordA, streak 0, letter A
    const undo2 = useGameStore.getState().undoLastAction();
    expect(undo2.ok).toBe(true);
    active = useGameStore.getState().activeRound!;
    expect(active.currentWord?.id).toBe(wordA.id);
    expect(active.currentStreak).toBe(0);
    expect(active.currentLetter).toBe('A');
  });

  it('recomputes BUZZER_UNRESOLVED -> CORRECT -> PASSED -> VOIDED and updates alpha pointer live', () => {
    const store = useGameStore.getState();
    store.setWordPool(makeAlphaWords(), { rng: () => 0.1 });
    store.startMatch(TEAMS_2, {
      mode: 'ALPHA_CLUES',
      alphaRangeStart: 'Y',
      alphaRangeEnd: 'Z',
      alphaEndCondition: 'FIXED_ROUNDS',
      alphaCompleteBonusPoints: 5,
      streakBonusThreshold: 3,
      streakBonusPoints: 1,
      passPenaltyPoints: 1,
      roundsPerTeam: 2,
    });
    store.beginRound(); // Team 1 starts on Y

    // Clear Y -> moves to Z
    useGameStore.getState().registerCorrect({ nowMs: 1000 });
    expect(useGameStore.getState().activeRound?.currentLetter).toBe('Z');

    // Buzzer expires on Z -> BUZZER_UNRESOLVED
    useGameStore.getState().handleTimerExpired();
    const teamId = TEAMS_2[0].id;
    let recap = useGameStore.getState().lastRecap!;
    const buzzerEvt = recap.events[recap.events.length - 1];
    expect(buzzerEvt.outcome).toBe('VOIDED');
    expect(buzzerEvt.voidReason).toBe('BUZZER_UNRESOLVED');
    expect(useGameStore.getState().teamScores[teamId]).toBe(1);
    expect(useGameStore.getState().teamAlphaLetters[teamId]).toBe('Z');

    // Override #1: VOIDED -> CORRECT (clears Z, wraps to Y, awards +1 base + 5 alpha wrap bonus!)
    recap = useGameStore.getState().overrideRoundEventOutcome(buzzerEvt.id)!;
    expect(recap.events[recap.events.length - 1].outcome).toBe('CORRECT');
    expect(recap.alphaBonusTotal).toBe(5);
    expect(recap.totalPoints).toBe(7); // Y(+1) + Z(+1 +5 wrap)
    expect(recap.endingLetter).toBe('Y');
    expect(useGameStore.getState().teamScores[teamId]).toBe(7);
    expect(useGameStore.getState().teamAlphaLetters[teamId]).toBe('Y');
    expect(useGameStore.getState().teamAlphaCompleted[teamId]).toBe(true);

    // Override #2: CORRECT -> PASSED (drops wrap bonus & applies -1 pass penalty, pointer back to Z)
    recap = useGameStore.getState().overrideRoundEventOutcome(buzzerEvt.id)!;
    expect(recap.events[recap.events.length - 1].outcome).toBe('PASSED');
    expect(recap.alphaBonusTotal).toBe(0);
    expect(recap.passPenaltyTotal).toBe(1);
    expect(recap.totalPoints).toBe(0); // Y(+1) + Pass(-1)
    expect(recap.endingLetter).toBe('Z');
    expect(useGameStore.getState().teamScores[teamId]).toBe(0);
    expect(useGameStore.getState().teamAlphaLetters[teamId]).toBe('Z');
    expect(useGameStore.getState().teamAlphaCompleted[teamId]).toBe(false);

    // Override #3: PASSED -> VOIDED (back to exact original state)
    recap = useGameStore.getState().overrideRoundEventOutcome(buzzerEvt.id)!;
    expect(recap.events[recap.events.length - 1].outcome).toBe('VOIDED');
    expect(recap.totalPoints).toBe(1);
    expect(useGameStore.getState().teamScores[teamId]).toBe(1);
    expect(useGameStore.getState().teamAlphaLetters[teamId]).toBe('Z');
  });

  it('pure recomputeRoundFromEvents handles FIXED_ROUNDS wrap bonus deterministically', () => {
    const events: RoundEvent[] = [
      {
        id: 'e1',
        wordId: 'a',
        wordText: 'Xylophone',
        outcome: 'CORRECT',
        timestampMs: 1,
        streakAtTime: 0,
        awardedPoints: 0,
      },
      {
        id: 'e2',
        wordId: 'b',
        wordText: 'Yak',
        outcome: 'CORRECT',
        timestampMs: 2,
        streakAtTime: 0,
        awardedPoints: 0,
      },
      {
        id: 'e3',
        wordId: 'c',
        wordText: 'Zebra',
        outcome: 'CORRECT',
        timestampMs: 3,
        streakAtTime: 0,
        awardedPoints: 0,
      },
    ];
    const result = recomputeRoundFromEvents(
      events,
      {
        ...DEFAULT_RULES_BY_MODE.ALPHA_CLUES,
        alphaRangeStart: 'X',
        alphaRangeEnd: 'Z',
        alphaEndCondition: 'FIXED_ROUNDS',
        alphaCompleteBonusPoints: 5,
        streakBonusThreshold: 3,
        streakBonusPoints: 1,
      },
      'X',
    );
    expect(result.basePoints).toBe(3);
    expect(result.streakBonusTotal).toBe(1);
    expect(result.alphaBonusTotal).toBe(5);
    expect(result.totalPoints).toBe(9);
    expect(result.alphabetCompletions).toBe(1);
    expect(result.endingLetter).toBe('X');
  });

  it('finishes current round cycle with equal turns in COMPLETE_ALPHABET mode', () => {
    const store = useGameStore.getState();
    store.setWordPool(makeAlphaWords(), { rng: () => 0.1 });
    store.startMatch(TEAMS_3, {
      mode: 'ALPHA_CLUES',
      alphaRangeStart: 'A',
      alphaRangeEnd: 'B',
      alphaEndCondition: 'COMPLETE_ALPHABET',
      roundsPerTeam: 5,
    });

    // Team 1 completes A -> B -> wraps to A in Round 1
    store.beginRound();
    store.registerCorrect({ nowMs: 1000 });
    store.registerCorrect({ nowMs: 1500 });
    store.handleTimerExpired();
    store.commitRecapAndContinue();

    // Must NOT end immediately — Team 2 gets equal turn!
    expect(useGameStore.getState().phase).toBe('PRIVACY_CURTAIN');
    expect(useGameStore.getState().getCurrentTurnTeamId()).toBe(TEAMS_3[1].id);

    store.beginRound();
    store.registerCorrect({ nowMs: 1000 });
    store.handleTimerExpired();
    store.commitRecapAndContinue();

    // Team 3 still gets equal turn!
    expect(useGameStore.getState().phase).toBe('PRIVACY_CURTAIN');
    expect(useGameStore.getState().getCurrentTurnTeamId()).toBe(TEAMS_3[2].id);

    store.beginRound();
    store.handleTimerExpired();
    store.commitRecapAndContinue();

    // After all 3 teams finish Round 1, goes straight to Podium (Team 1 won with 2 pts)
    expect(useGameStore.getState().phase).toBe('PODIUM_SEQUENCE');
    expect(useGameStore.getState().recomputeStandings()[0].teamId).toBe(TEAMS_3[0].id);
  });

  it('detects 1st-place ties, repeats 30s Sudden Death if still tied, and supports Co-Champions', () => {
    const store = useGameStore.getState();
    store.startMatch(TEAMS_2, {
      mode: 'CHARADES',
      roundsPerTeam: 1,
      streakBonusThreshold: 0,
    });

    // Both teams score 1 -> Tie!
    store.beginRound();
    store.registerCorrect({ nowMs: 1000 });
    store.handleTimerExpired();
    store.commitRecapAndContinue();

    store.beginRound();
    store.registerCorrect({ nowMs: 1000 });
    store.handleTimerExpired();
    store.commitRecapAndContinue();

    expect(useGameStore.getState().phase).toBe('SUDDEN_DEATH');
    expect(useGameStore.getState().pendingTieTeamIds).toHaveLength(2);

    // Start Sudden Death #1 -> verify 30s duration -> both score 0 -> still tied!
    store.startSuddenDeath(useGameStore.getState().pendingTieTeamIds);
    expect(useGameStore.getState().phase).toBe('PRIVACY_CURTAIN');
    store.beginRound();
    expect(useGameStore.getState().activeRound?.durationMs).toBe(30_000);
    expect(useGameStore.getState().activeRound?.isSuddenDeath).toBe(true);
    store.handleTimerExpired();
    store.commitRecapAndContinue();

    store.beginRound();
    expect(useGameStore.getState().activeRound?.durationMs).toBe(30_000);
    store.handleTimerExpired();
    store.commitRecapAndContinue();

    expect(useGameStore.getState().phase).toBe('SUDDEN_DEATH');
    expect(useGameStore.getState().pendingTieTeamIds).toHaveLength(2);

    // Crown Co-Champions
    store.crownCoChampions();
    expect(useGameStore.getState().phase).toBe('PODIUM_SEQUENCE');
    expect(useGameStore.getState().isCoChampions).toBe(true);
    store.setPodiumBeat(4);
    expect(useGameStore.getState().phase).toBe('PODIUM_FINAL');
  });

  it('pushes reshuffle toast when deck exhausts and supports snapshot resume', () => {
    const store = useGameStore.getState();
    store.setWordPool(
      [
        { id: 'only-1', text: 'Moonwalk', category: 'Dance', difficulty: 'EASY' },
        { id: 'only-2', text: 'Backflip', category: 'Dance', difficulty: 'EASY' },
      ],
      { rng: () => 0.3 },
    );

    store.startMatch(TEAMS_2, { mode: 'CHARADES', roundsPerTeam: 2 });
    store.beginRound();
    store.registerCorrect({ nowMs: 1000 });
    const res = store.registerCorrect({ nowMs: 1500 });
    expect(res.reshuffled).toBe(true);
    expect(
      useToastStore.getState().toasts.some((t) => t.message === 'Deck reshuffled'),
    ).toBe(true);

    // Snapshot recovery: returning to hub from active round preserves resumable snapshot
    store.pauseRound();
    store.returnToHub();
    expect(useGameStore.getState().phase).toBe('HUB');
    expect(useGameStore.getState().hasResumableSnapshot).toBe(true);

    const resumed = store.resumeFromSnapshot();
    expect(resumed).toBe(true);
    expect(useGameStore.getState().phase).toBe('ROUND_PAUSED');
    expect(useGameStore.getState().activeRound?.events).toHaveLength(2);
  });

  it('defaults to unlimited passes, migrates legacy v1 rules, and allows 6+ consecutive passes', () => {
    expect(DEFAULT_RULES_BY_MODE.CHARADES.passLimitPerRound).toBeNull();
    expect(DEFAULT_RULES_BY_MODE.ALPHA_CLUES.passLimitPerRound).toBeNull();

    // Simulate legacy v1 localStorage envelope with pass limits enabled
    localStorage.setItem(
      STORAGE_KEYS.lastRules,
      JSON.stringify({
        lastMode: 'CHARADES',
        byMode: {
          CHARADES: { ...DEFAULT_RULES_BY_MODE.CHARADES, passLimitPerRound: 3, roundDurationSec: 45 },
          ALPHA_CLUES: { ...DEFAULT_RULES_BY_MODE.ALPHA_CLUES, passLimitPerRound: 2, roundDurationSec: 75 },
        },
      }),
    );

    const migratedCharades = loadLastRules('CHARADES');
    expect(migratedCharades.passLimitPerRound).toBeNull();
    expect(migratedCharades.roundDurationSec).toBe(45);

    const migratedAlpha = loadLastRules('ALPHA_CLUES');
    expect(migratedAlpha.passLimitPerRound).toBeNull();
    expect(migratedAlpha.roundDurationSec).toBe(75);

    const store = useGameStore.getState();
    store.startMatch(TEAMS_2, {
      mode: 'CHARADES',
      roundsPerTeam: 1,
      passLimitPerRound: DEFAULT_RULES_BY_MODE.CHARADES.passLimitPerRound,
    });
    store.beginRound();

    for (let i = 0; i < 6; i += 1) {
      const res = useGameStore.getState().registerPass({ nowMs: 1000 + i * 400 });
      expect(res.ok, `Pass #${i + 1} should succeed`).toBe(true);
    }
    expect(useGameStore.getState().activeRound?.passesUsed).toBe(6);
  });
});
