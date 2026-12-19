import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import { ALL_BUILT_IN_PACKS } from '@/data';
import { timerController } from '@/engine/timerController';
import { saveMatchHistory } from '@/persistence/db';
import {
  clearActiveMatchSnapshot,
  loadActiveMatchSnapshot,
  loadLastRules,
  saveActiveMatchSnapshot,
  saveLastRules,
} from '@/persistence/localPrefs';
import {
  WordDeckSession,
  filterCandidatesByPacksAndDifficulty,
  getNextAlphaLetter,
} from '@/persistence/wordDeckService';
import { useTeamStore } from '@/store/useTeamStore';
import { useToastStore } from '@/store/useToastStore';
import type {
  ActiveMatchSnapshot,
  ActiveRoundState,
  AppPhase,
  GameMode,
  MatchRules,
  RoundEvent,
  RoundOutcome,
  RoundSummary,
  Team,
  TeamStanding,
  WordEntry,
} from '@/types/game';

export const ACTION_DEBOUNCE_MS = 320;
export const SUDDEN_DEATH_DURATION_SEC = 30;

export interface RecomputedRoundMetrics {
  events: RoundEvent[];
  basePoints: number;
  streakBonusTotal: number;
  alphaBonusTotal: number;
  passPenaltyTotal: number;
  totalPoints: number;
  correctCount: number;
  passCount: number;
  voidCount: number;
  maxStreak: number;
  alphabetCompletions: number;
  endingLetter?: string;
  endingStreak: number;
}

export function recomputeRoundFromEvents(
  events: RoundEvent[],
  rules: MatchRules,
  startingLetter?: string,
): RecomputedRoundMetrics {
  const isAlpha = rules.mode === 'ALPHA_CLUES';
  let activeLetter = isAlpha
    ? (startingLetter || rules.alphaRangeStart || 'A').trim().toUpperCase().slice(0, 1)
    : undefined;

  let streak = 0;
  let maxStreak = 0;
  let basePoints = 0;
  let streakBonusTotal = 0;
  let alphaBonusTotal = 0;
  let passPenaltyTotal = 0;
  let correctCount = 0;
  let passCount = 0;
  let voidCount = 0;
  let alphabetCompletions = 0;

  const recomputedEvents: RoundEvent[] = events.map((ev) => {
    if (ev.outcome === 'CORRECT') {
      correctCount += 1;
      streak += 1;
      if (streak > maxStreak) {
        maxStreak = streak;
      }

      const base = rules.pointsPerCorrect;
      const streakBonus =
        rules.streakBonusThreshold > 0 &&
        rules.streakBonusPoints > 0 &&
        streak >= rules.streakBonusThreshold &&
        streak % rules.streakBonusThreshold === 0
          ? rules.streakBonusPoints
          : 0;

      let alphaWrapBonus = 0;
      if (isAlpha && activeLetter) {
        const { nextLetter, wrapped } = getNextAlphaLetter(
          activeLetter,
          rules.alphaRangeStart,
          rules.alphaRangeEnd,
          true,
        );
        if (wrapped) {
          alphabetCompletions += 1;
          if (rules.alphaEndCondition === 'FIXED_ROUNDS') {
            alphaWrapBonus = Math.max(0, rules.alphaCompleteBonusPoints);
          }
        }
        activeLetter = nextLetter;
      }

      basePoints += base;
      streakBonusTotal += streakBonus;
      alphaBonusTotal += alphaWrapBonus;

      return {
        ...ev,
        streakAtTime: streak,
        awardedPoints: base + streakBonus + alphaWrapBonus,
        alphaWrapBonus: alphaWrapBonus > 0 ? alphaWrapBonus : undefined,
      };
    }

    if (ev.outcome === 'PASSED') {
      passCount += 1;
      streak = 0;
      const penalty = Math.max(0, rules.passPenaltyPoints);
      passPenaltyTotal += penalty;

      if (isAlpha && activeLetter && rules.alphaAdvanceOnPass) {
        const { nextLetter } = getNextAlphaLetter(
          activeLetter,
          rules.alphaRangeStart,
          rules.alphaRangeEnd,
          true,
        );
        activeLetter = nextLetter;
      }

      return {
        ...ev,
        streakAtTime: 0,
        awardedPoints: -penalty,
        alphaWrapBonus: undefined,
      };
    }

    // VOIDED: 0 points, no penalty, preserves streak, does not advance letter
    voidCount += 1;
    return {
      ...ev,
      streakAtTime: streak,
      awardedPoints: 0,
      alphaWrapBonus: undefined,
    };
  });

  const totalPoints =
    basePoints + streakBonusTotal + alphaBonusTotal - passPenaltyTotal;

  return {
    events: recomputedEvents,
    basePoints,
    streakBonusTotal,
    alphaBonusTotal,
    passPenaltyTotal,
    totalPoints,
    correctCount,
    passCount,
    voidCount,
    maxStreak,
    alphabetCompletions,
    endingLetter: activeLetter,
    endingStreak: streak,
  };
}

interface DerivedMatchTotals {
  teamScores: Record<string, number>;
  teamAlphaLetters: Record<string, string>;
  teamAlphaCompleted: Record<string, boolean>;
  raceTriggeredInRound: number | null;
}

function deriveMatchTotals(
  teams: Team[],
  roundsHistory: RoundSummary[],
  activeRecap: RoundSummary | null,
  rules: MatchRules,
): DerivedMatchTotals {
  const startLetter = (rules.alphaRangeStart || 'A').toUpperCase();
  const teamScores: Record<string, number> = {};
  const teamAlphaLetters: Record<string, string> = {};
  const teamAlphaCompleted: Record<string, boolean> = {};

  for (const team of teams) {
    teamScores[team.id] = 0;
    teamAlphaLetters[team.id] = startLetter;
    teamAlphaCompleted[team.id] = false;
  }

  let raceTriggeredInRound: number | null = null;
  const allRounds = activeRecap ? [...roundsHistory, activeRecap] : roundsHistory;

  for (const round of allRounds) {
    teamScores[round.teamId] = (teamScores[round.teamId] ?? 0) + round.totalPoints;

    if (rules.mode === 'ALPHA_CLUES') {
      if (round.endingLetter) {
        teamAlphaLetters[round.teamId] = round.endingLetter;
      }
      if (round.alphabetCompletions > 0) {
        teamAlphaCompleted[round.teamId] = true;
        if (
          !round.isSuddenDeath &&
          (raceTriggeredInRound === null || round.roundNumber < raceTriggeredInRound)
        ) {
          raceTriggeredInRound = round.roundNumber;
        }
      }
    }
  }

  return {
    teamScores,
    teamAlphaLetters,
    teamAlphaCompleted,
    raceTriggeredInRound,
  };
}

export function computeStandings(
  teams: Team[],
  roundsHistory: RoundSummary[],
  activeRecap: RoundSummary | null,
  rules: MatchRules,
  teamAlphaLettersOverride?: Record<string, string>,
): TeamStanding[] {
  const allRounds = activeRecap ? [...roundsHistory, activeRecap] : roundsHistory;
  const derived = deriveMatchTotals(teams, roundsHistory, activeRecap, rules);
  const alphaLetters = teamAlphaLettersOverride ?? derived.teamAlphaLetters;

  const stats = new Map<
    string,
    {
      totalCorrect: number;
      totalPassed: number;
      bestStreak: number;
      alphabetCompletions: number;
    }
  >();

  for (const team of teams) {
    stats.set(team.id, {
      totalCorrect: 0,
      totalPassed: 0,
      bestStreak: 0,
      alphabetCompletions: 0,
    });
  }

  for (const round of allRounds) {
    const s = stats.get(round.teamId);
    if (!s) continue;
    s.totalCorrect += round.correctCount;
    s.totalPassed += round.passCount;
    if (round.maxStreak > s.bestStreak) s.bestStreak = round.maxStreak;
    s.alphabetCompletions += round.alphabetCompletions;
  }

  const rows: TeamStanding[] = teams.map((team) => {
    const s = stats.get(team.id)!;
    return {
      teamId: team.id,
      name: team.name,
      colorId: team.colorId,
      totemId: team.totemId,
      score: derived.teamScores[team.id] ?? 0,
      rank: 1,
      isTied: false,
      totalCorrect: s.totalCorrect,
      totalPassed: s.totalPassed,
      bestStreak: s.bestStreak,
      alphabetCompletions: s.alphabetCompletions,
      currentLetter: rules.mode === 'ALPHA_CLUES' ? alphaLetters[team.id] : undefined,
    };
  });

  rows.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.totalCorrect !== a.totalCorrect) return b.totalCorrect - a.totalCorrect;
    const teamA = teams.find((t) => t.id === a.teamId);
    const teamB = teams.find((t) => t.id === b.teamId);
    return (teamA?.order ?? 0) - (teamB?.order ?? 0);
  });

  const scoreCounts = new Map<number, number>();
  for (const row of rows) {
    scoreCounts.set(row.score, (scoreCounts.get(row.score) ?? 0) + 1);
  }

  for (let i = 0; i < rows.length; i += 1) {
    if (i === 0) {
      rows[i].rank = 1;
    } else if (rows[i].score === rows[i - 1].score) {
      rows[i].rank = rows[i - 1].rank;
    } else {
      rows[i].rank = i + 1;
    }
    rows[i].isTied = (scoreCounts.get(rows[i].score) ?? 0) > 1;
  }

  return rows;
}

export type PodiumBeat = 0 | 1 | 2 | 3 | 4;

export interface ActionResult {
  ok: boolean;
  reason?: 'NOT_ACTIVE' | 'NO_WORD' | 'DEBOUNCED' | 'PASS_LIMIT_REACHED';
  event?: RoundEvent;
  reshuffled?: boolean;
  alphaBonusTriggered?: boolean;
}

export interface UndoResult {
  ok: boolean;
  undone?: RoundEvent;
}

interface GameStoreState {
  phase: AppPhase;
  rules: MatchRules;
  teams: Team[];
  turnOrder: string[];
  currentRoundNumber: number;
  currentTurnIndex: number;
  teamScores: Record<string, number>;
  teamAlphaLetters: Record<string, string>;
  teamAlphaCompleted: Record<string, boolean>;
  roundsHistory: RoundSummary[];
  activeRound: ActiveRoundState | null;
  lastRecap: RoundSummary | null;
  suddenDeathTeamIds: string[];
  suddenDeathRound: number;
  pendingTieTeamIds: string[];
  isCoChampions: boolean;
  raceTriggeredInRound: number | null;
  podiumBeat: PodiumBeat;
  hasResumableSnapshot: boolean;
  resumableSnapshot: ActiveMatchSnapshot | null;

  // Deck injection & async loading
  setWordPool: (words: WordEntry[] | null, opts?: { rng?: () => number }) => void;
  loadDeckFromDb: (customRules?: MatchRules) => Promise<void>;

  // Snapshot recovery
  refreshResumableSnapshot: () => void;
  resumeFromSnapshot: () => boolean;
  discardSnapshot: () => void;

  // Standings & selectors
  recomputeStandings: () => TeamStanding[];
  getCurrentTurnTeamId: () => string | null;

  // Navigation & match lifecycle
  openSetup: (mode?: GameMode) => void;
  updateRules: (patch: Partial<MatchRules>) => void;
  startQuickMatch: (mode: GameMode, teams?: Team[]) => void;
  startMatch: (teams: Team[], customRules?: Partial<MatchRules>) => void;
  beginRound: (opts?: { durationSec?: number; startingLetter?: string }) => void;
  pauseRound: () => void;
  resumeRound: () => void;
  registerCorrect: (opts?: { nowMs?: number }) => ActionResult;
  registerPass: (opts?: { nowMs?: number }) => ActionResult;
  undoLastAction: () => UndoResult;
  handleTimerExpired: () => void;
  overrideRoundEventOutcome: (
    eventId: string,
    targetOutcome?: RoundOutcome,
  ) => RoundSummary | null;
  commitRecapAndContinue: () => void;
  startSuddenDeath: (tiedTeamIds: string[]) => void;
  crownCoChampions: () => void;
  finishEarlyToPodium: () => void;
  setPodiumBeat: (beat: PodiumBeat) => void;
  rematch: () => void;
  returnToHub: (options?: { clearSnapshot?: boolean }) => void;
  editRulesMidMatch: (patch: Partial<MatchRules>) => void;
}

// Module-level deck session & injectable pool for deterministic testing
let injectedWordPool: WordEntry[] | null = null;
let injectedRng: (() => number) | undefined = undefined;
let deckSession: WordDeckSession | null = null;
let deckMatchToken = 0;
let eventSeq = 0;

function makeEventId(): string {
  eventSeq += 1;
  return `evt-${Date.now()}-${eventSeq}`;
}

function nowPerfMs(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

function buildSyncDeckSession(rules: MatchRules): WordDeckSession {
  if (injectedWordPool) {
    const filtered =
      rules.difficultyTiers.length > 0
        ? injectedWordPool.filter((w) => rules.difficultyTiers.includes(w.difficulty))
        : injectedWordPool;
    const words = filtered.length > 0 ? filtered : injectedWordPool;
    return new WordDeckSession({
      mode: rules.mode,
      words,
      rng: injectedRng,
    });
  }

  const words = filterCandidatesByPacksAndDifficulty(
    ALL_BUILT_IN_PACKS,
    rules.selectedPackIds,
    rules.difficultyTiers,
    rules.mode,
  );
  return new WordDeckSession({
    mode: rules.mode,
    words,
    rng: injectedRng,
  });
}

function notifyReshuffle(): void {
  useToastStore.getState().pushToast({
    message: 'Deck reshuffled',
    tone: 'info',
    durationMs: 2200,
  });
}

function drawForRound(
  session: WordDeckSession,
  rules: MatchRules,
  letter?: string,
): { word: WordEntry | null; reshuffled: boolean } {
  if (rules.mode === 'ALPHA_CLUES') {
    const result = session.drawNextAlphaWord(letter || rules.alphaRangeStart);
    return { word: result.word, reshuffled: result.reshuffled };
  }
  return session.drawNextWord();
}

function persistSnapshot(state: GameStoreState): void {
  const snapshot: ActiveMatchSnapshot = {
    version: 1,
    phase: state.phase,
    rules: state.rules,
    teams: state.teams,
    turnOrder: state.turnOrder,
    currentRoundNumber: state.currentRoundNumber,
    currentTurnIndex: state.currentTurnIndex,
    teamScores: state.teamScores,
    teamAlphaLetters: state.teamAlphaLetters,
    teamAlphaCompleted: state.teamAlphaCompleted,
    roundsHistory: state.roundsHistory,
    activeRound: state.activeRound,
    lastRecap: state.lastRecap,
    suddenDeathTeamIds: state.suddenDeathTeamIds,
    suddenDeathRound: state.suddenDeathRound,
    pendingTieTeamIds: state.pendingTieTeamIds,
    isCoChampions: state.isCoChampions,
    raceTriggeredInRound: state.raceTriggeredInRound,
    savedAt: Date.now(),
  };
  saveActiveMatchSnapshot(snapshot);
}

function recordCompletedMatch(
  state: GameStoreState,
  standings: TeamStanding[],
  isCoChampions: boolean,
): void {
  if (state.roundsHistory.length === 0) return;
  const topScore = standings[0]?.score ?? 0;
  const winnerTeamIds = standings
    .filter((s) => s.score === topScore)
    .map((s) => s.teamId);

  const totalWordsGuessed = state.roundsHistory.reduce(
    (sum, r) => sum + r.correctCount,
    0,
  );
  const bestStreak = state.roundsHistory.reduce(
    (best, r) => Math.max(best, r.maxStreak),
    0,
  );
  const fastestRoundPoints = state.roundsHistory.reduce(
    (best, r) => Math.max(best, r.totalPoints),
    0,
  );

  void saveMatchHistory({
    playedAt: Date.now(),
    mode: state.rules.mode,
    rules: state.rules,
    finalStandings: standings,
    winnerTeamIds,
    isCoChampions,
    totalWordsGuessed,
    bestStreak,
    fastestRoundPoints,
    roundsSummary: state.roundsHistory,
  }).catch(() => {});
}

function nextOutcomeCycle(current: RoundOutcome): RoundOutcome {
  if (current === 'VOIDED') return 'CORRECT';
  if (current === 'CORRECT') return 'PASSED';
  return 'VOIDED';
}

function buildRoundSummary(
  active: ActiveRoundState,
  events: RoundEvent[],
  rules: MatchRules,
): RoundSummary {
  const metrics = recomputeRoundFromEvents(events, rules, active.startingLetter);
  return {
    roundNumber: active.roundNumber,
    turnIndex: active.turnIndex,
    teamId: active.teamId,
    isSuddenDeath: active.isSuddenDeath,
    startingLetter: active.startingLetter,
    endingLetter: metrics.endingLetter,
    events: metrics.events,
    basePoints: metrics.basePoints,
    streakBonusTotal: metrics.streakBonusTotal,
    alphaBonusTotal: metrics.alphaBonusTotal,
    passPenaltyTotal: metrics.passPenaltyTotal,
    totalPoints: metrics.totalPoints,
    correctCount: metrics.correctCount,
    passCount: metrics.passCount,
    voidCount: metrics.voidCount,
    maxStreak: metrics.maxStreak,
    alphabetCompletions: metrics.alphabetCompletions,
  };
}

const initialSnapshot = loadActiveMatchSnapshot();
const initialRules = loadLastRules();

export const useGameStore = create<GameStoreState>()(
  subscribeWithSelector((set, get) => ({
    phase: 'HUB',
    rules: initialRules,
    teams: [],
    turnOrder: [],
    currentRoundNumber: 1,
    currentTurnIndex: 0,
    teamScores: {},
    teamAlphaLetters: {},
    teamAlphaCompleted: {},
    roundsHistory: [],
    activeRound: null,
    lastRecap: null,
    suddenDeathTeamIds: [],
    suddenDeathRound: 0,
    pendingTieTeamIds: [],
    isCoChampions: false,
    raceTriggeredInRound: null,
    podiumBeat: 0,
    hasResumableSnapshot: initialSnapshot !== null,
    resumableSnapshot: initialSnapshot,

    setWordPool: (words, opts) => {
      injectedWordPool = words ? [...words] : null;
      injectedRng = opts?.rng;
      if (words) {
        deckSession = buildSyncDeckSession(get().rules);
      } else {
        deckSession = null;
      }
    },

    loadDeckFromDb: async (customRules) => {
      const targetRules = customRules ?? get().rules;
      if (injectedWordPool) {
        deckSession = buildSyncDeckSession(targetRules);
        return;
      }
      const token = deckMatchToken;
      const loaded = await WordDeckSession.createFromDb({
        mode: targetRules.mode,
        selectedPackIds: targetRules.selectedPackIds,
        difficultyTiers: targetRules.difficultyTiers,
        fallbackPacks: ALL_BUILT_IN_PACKS,
        rng: injectedRng,
      });
      if (token === deckMatchToken && loaded.getTotalWordCount() > 0) {
        deckSession = loaded;
      }
    },

    refreshResumableSnapshot: () => {
      const snap = loadActiveMatchSnapshot();
      set({
        hasResumableSnapshot: snap !== null,
        resumableSnapshot: snap,
      });
    },

    resumeFromSnapshot: () => {
      const snap = get().resumableSnapshot ?? loadActiveMatchSnapshot();
      if (!snap) return false;
      timerController.stop();
      const restoredPhase: AppPhase =
        snap.phase === 'ROUND_ACTIVE' ? 'ROUND_PAUSED' : snap.phase;
      deckMatchToken += 1;
      deckSession = buildSyncDeckSession(snap.rules);

      set({
        phase: restoredPhase,
        rules: snap.rules,
        teams: snap.teams,
        turnOrder: snap.turnOrder,
        currentRoundNumber: snap.currentRoundNumber,
        currentTurnIndex: snap.currentTurnIndex,
        teamScores: snap.teamScores,
        teamAlphaLetters: snap.teamAlphaLetters,
        teamAlphaCompleted: snap.teamAlphaCompleted,
        roundsHistory: snap.roundsHistory,
        activeRound: snap.activeRound,
        lastRecap: snap.lastRecap,
        suddenDeathTeamIds: snap.suddenDeathTeamIds,
        suddenDeathRound: snap.suddenDeathRound,
        pendingTieTeamIds: snap.pendingTieTeamIds,
        isCoChampions: snap.isCoChampions,
        raceTriggeredInRound: snap.raceTriggeredInRound,
        podiumBeat: 0,
        hasResumableSnapshot: false,
        resumableSnapshot: null,
      });

      void get().loadDeckFromDb(snap.rules);
      return true;
    },

    discardSnapshot: () => {
      clearActiveMatchSnapshot();
      set({
        hasResumableSnapshot: false,
        resumableSnapshot: null,
      });
    },

    recomputeStandings: () => {
      const state = get();
      const recap = state.phase === 'ROUND_RECAP' ? state.lastRecap : null;
      return computeStandings(
        state.teams,
        state.roundsHistory,
        recap,
        state.rules,
        state.teamAlphaLetters,
      );
    },

    getCurrentTurnTeamId: () => {
      const state = get();
      if (state.suddenDeathTeamIds.length > 0) {
        return state.suddenDeathTeamIds[state.currentTurnIndex] ?? null;
      }
      return state.turnOrder[state.currentTurnIndex] ?? null;
    },

    openSetup: (mode) => {
      timerController.stop();
      const nextRules = mode ? loadLastRules(mode) : get().rules;
      set({
        phase: 'SETUP',
        rules: nextRules,
      });
    },

    updateRules: (patch) => {
      set((state) => {
        const next: MatchRules = {
          ...state.rules,
          ...patch,
          alphaRangeStart: (patch.alphaRangeStart ?? state.rules.alphaRangeStart)
            .trim()
            .toUpperCase()
            .slice(0, 1) || 'A',
          alphaRangeEnd: (patch.alphaRangeEnd ?? state.rules.alphaRangeEnd)
            .trim()
            .toUpperCase()
            .slice(0, 1) || 'Z',
        };
        saveLastRules(next);
        return { rules: next };
      });
    },

    startQuickMatch: (mode, teams) => {
      const resolvedTeams = teams && teams.length >= 2 ? teams : useTeamStore.getState().teams;
      const modeRules = loadLastRules(mode);
      get().startMatch(resolvedTeams, modeRules);
    },

    startMatch: (teams, customRules) => {
      if (teams.length < 2) return;
      timerController.stop();
      const baseRules = customRules?.mode
        ? loadLastRules(customRules.mode)
        : get().rules;
      const rules: MatchRules = {
        ...baseRules,
        ...customRules,
        alphaRangeStart: (
          customRules?.alphaRangeStart ??
          baseRules.alphaRangeStart ??
          'A'
        )
          .trim()
          .toUpperCase()
          .slice(0, 1) || 'A',
        alphaRangeEnd: (
          customRules?.alphaRangeEnd ??
          baseRules.alphaRangeEnd ??
          'Z'
        )
          .trim()
          .toUpperCase()
          .slice(0, 1) || 'Z',
      };

      saveLastRules(rules);
      const sortedTeams = [...teams]
        .sort((a, b) => a.order - b.order)
        .map((t, idx) => ({ ...t, order: idx }));
      const turnOrder = sortedTeams.map((t) => t.id);

      const derived = deriveMatchTotals(sortedTeams, [], null, rules);
      deckMatchToken += 1;
      const tokenAtStart = deckMatchToken;
      deckSession = buildSyncDeckSession(rules);

      set({
        phase: 'PRIVACY_CURTAIN',
        rules,
        teams: sortedTeams,
        turnOrder,
        currentRoundNumber: 1,
        currentTurnIndex: 0,
        teamScores: derived.teamScores,
        teamAlphaLetters: derived.teamAlphaLetters,
        teamAlphaCompleted: derived.teamAlphaCompleted,
        roundsHistory: [],
        activeRound: null,
        lastRecap: null,
        suddenDeathTeamIds: [],
        suddenDeathRound: 0,
        pendingTieTeamIds: [],
        isCoChampions: false,
        raceTriggeredInRound: null,
        podiumBeat: 0,
        hasResumableSnapshot: false,
        resumableSnapshot: null,
      });

      persistSnapshot(get());

      // Upgrade deck asynchronously from IndexedDB (custom packs + LRU timestamps)
      if (!injectedWordPool) {
        void WordDeckSession.createFromDb({
          mode: rules.mode,
          selectedPackIds: rules.selectedPackIds,
          difficultyTiers: rules.difficultyTiers,
          fallbackPacks: ALL_BUILT_IN_PACKS,
          rng: injectedRng,
        }).then((loaded) => {
          const cur = get();
          if (
            tokenAtStart === deckMatchToken &&
            cur.phase === 'PRIVACY_CURTAIN' &&
            cur.roundsHistory.length === 0 &&
            cur.activeRound === null &&
            loaded.getTotalWordCount() > 0
          ) {
            deckSession = loaded;
          }
        });
      }
    },

    beginRound: (opts) => {
      const state = get();
      if (state.phase !== 'PRIVACY_CURTAIN' && state.phase !== 'SUDDEN_DEATH') {
        return;
      }

      const isSuddenDeath = state.suddenDeathTeamIds.length > 0;
      const teamId = isSuddenDeath
        ? state.suddenDeathTeamIds[state.currentTurnIndex]
        : state.turnOrder[state.currentTurnIndex];
      if (!teamId) return;

      if (!deckSession) {
        deckSession = buildSyncDeckSession(state.rules);
      }

      const durationSec =
        opts?.durationSec ??
        (isSuddenDeath ? SUDDEN_DEATH_DURATION_SEC : state.rules.roundDurationSec);
      const durationMs = Math.max(1000, Math.round(durationSec * 1000));

      const startingLetter =
        state.rules.mode === 'ALPHA_CLUES'
          ? (
              opts?.startingLetter ??
              (state.rules.alphaResetPerRound
                ? state.rules.alphaRangeStart
                : state.teamAlphaLetters[teamId] ?? state.rules.alphaRangeStart)
            )
              .trim()
              .toUpperCase()
              .slice(0, 1)
          : undefined;

      const drawn = drawForRound(deckSession, state.rules, startingLetter);
      if (drawn.reshuffled) {
        notifyReshuffle();
      }

      const activeRound: ActiveRoundState = {
        roundNumber: isSuddenDeath
          ? state.currentRoundNumber + state.suddenDeathRound
          : state.currentRoundNumber,
        turnIndex: state.currentTurnIndex,
        teamId,
        isSuddenDeath,
        startingLetter,
        currentLetter: startingLetter,
        currentWord: drawn.word,
        events: [],
        currentStreak: 0,
        passesUsed: 0,
        remainingMs: durationMs,
        durationMs,
        startedAtMs: Date.now(),
        alphabetCompletions: 0,
        lastActionAtMs: 0,
        deckReshuffledCount: drawn.reshuffled ? 1 : 0,
      };

      set({
        phase: 'ROUND_ACTIVE',
        activeRound,
        lastRecap: null,
      });

      persistSnapshot(get());
    },

    pauseRound: () => {
      const state = get();
      if (state.phase !== 'ROUND_ACTIVE' || !state.activeRound) return;
      const remainingMs = timerController.isRunning()
        ? timerController.pause()
        : state.activeRound.remainingMs;

      set({
        phase: 'ROUND_PAUSED',
        activeRound: {
          ...state.activeRound,
          remainingMs,
        },
      });
      persistSnapshot(get());
    },

    resumeRound: () => {
      const state = get();
      if (state.phase !== 'ROUND_PAUSED' || !state.activeRound) return;
      set({ phase: 'ROUND_ACTIVE' });
      if (!timerController.isRunning() && state.activeRound.remainingMs > 0) {
        timerController.resume();
      }
      persistSnapshot(get());
    },

    registerCorrect: (opts) => {
      const state = get();
      if (state.phase !== 'ROUND_ACTIVE' || !state.activeRound) {
        return { ok: false, reason: 'NOT_ACTIVE' };
      }
      const active = state.activeRound;
      if (!active.currentWord) {
        return { ok: false, reason: 'NO_WORD' };
      }

      const nowMs = opts?.nowMs ?? nowPerfMs();
      if (
        active.lastActionAtMs > 0 &&
        nowMs - active.lastActionAtMs < ACTION_DEBOUNCE_MS
      ) {
        return { ok: false, reason: 'DEBOUNCED' };
      }

      const word = active.currentWord;
      const rawEvent: RoundEvent = {
        id: makeEventId(),
        wordId: word.id,
        wordText: word.text,
        meaningVi: word.meaningVi,
        category: word.category,
        difficulty: word.difficulty,
        letter: word.letter ?? active.currentLetter,
        outcome: 'CORRECT',
        timestampMs: Date.now(),
        streakAtTime: 0,
        awardedPoints: 0,
      };

      const nextEventsRaw = [...active.events, rawEvent];
      const metrics = recomputeRoundFromEvents(
        nextEventsRaw,
        state.rules,
        active.startingLetter,
      );
      const committedEvent = metrics.events[metrics.events.length - 1];
      const alphaBonusTriggered = (committedEvent.alphaWrapBonus ?? 0) > 0;

      if (!deckSession) {
        deckSession = buildSyncDeckSession(state.rules);
      }
      const drawn = drawForRound(deckSession, state.rules, metrics.endingLetter);
      if (drawn.reshuffled) {
        notifyReshuffle();
      }

      set({
        activeRound: {
          ...active,
          events: metrics.events,
          currentWord: drawn.word,
          currentLetter: metrics.endingLetter,
          currentStreak: metrics.endingStreak,
          passesUsed: metrics.passCount,
          alphabetCompletions: metrics.alphabetCompletions,
          lastActionAtMs: nowMs,
          deckReshuffledCount:
            active.deckReshuffledCount + (drawn.reshuffled ? 1 : 0),
          lastAlphaBonusTriggeredAt: alphaBonusTriggered
            ? Date.now()
            : active.lastAlphaBonusTriggeredAt,
        },
      });

      return {
        ok: true,
        event: committedEvent,
        reshuffled: drawn.reshuffled,
        alphaBonusTriggered,
      };
    },

    registerPass: (opts) => {
      const state = get();
      if (state.phase !== 'ROUND_ACTIVE' || !state.activeRound) {
        return { ok: false, reason: 'NOT_ACTIVE' };
      }
      const active = state.activeRound;
      if (!active.currentWord) {
        return { ok: false, reason: 'NO_WORD' };
      }

      if (
        state.rules.passLimitPerRound !== null &&
        active.passesUsed >= state.rules.passLimitPerRound
      ) {
        return { ok: false, reason: 'PASS_LIMIT_REACHED' };
      }

      const nowMs = opts?.nowMs ?? nowPerfMs();
      if (
        active.lastActionAtMs > 0 &&
        nowMs - active.lastActionAtMs < ACTION_DEBOUNCE_MS
      ) {
        return { ok: false, reason: 'DEBOUNCED' };
      }

      const word = active.currentWord;
      const rawEvent: RoundEvent = {
        id: makeEventId(),
        wordId: word.id,
        wordText: word.text,
        meaningVi: word.meaningVi,
        category: word.category,
        difficulty: word.difficulty,
        letter: word.letter ?? active.currentLetter,
        outcome: 'PASSED',
        timestampMs: Date.now(),
        streakAtTime: 0,
        awardedPoints: 0,
      };

      const nextEventsRaw = [...active.events, rawEvent];
      const metrics = recomputeRoundFromEvents(
        nextEventsRaw,
        state.rules,
        active.startingLetter,
      );
      const committedEvent = metrics.events[metrics.events.length - 1];

      if (!deckSession) {
        deckSession = buildSyncDeckSession(state.rules);
      }
      const drawn = drawForRound(deckSession, state.rules, metrics.endingLetter);
      if (drawn.reshuffled) {
        notifyReshuffle();
      }

      set({
        activeRound: {
          ...active,
          events: metrics.events,
          currentWord: drawn.word,
          currentLetter: metrics.endingLetter,
          currentStreak: metrics.endingStreak,
          passesUsed: metrics.passCount,
          alphabetCompletions: metrics.alphabetCompletions,
          lastActionAtMs: nowMs,
          deckReshuffledCount:
            active.deckReshuffledCount + (drawn.reshuffled ? 1 : 0),
        },
      });

      return {
        ok: true,
        event: committedEvent,
        reshuffled: drawn.reshuffled,
      };
    },

    undoLastAction: () => {
      const state = get();
      if (
        (state.phase !== 'ROUND_ACTIVE' && state.phase !== 'ROUND_PAUSED') ||
        !state.activeRound ||
        state.activeRound.events.length === 0
      ) {
        return { ok: false };
      }

      const active = state.activeRound;
      const remaining = active.events.slice(0, -1);
      const undone = active.events[active.events.length - 1];
      const metrics = recomputeRoundFromEvents(
        remaining,
        state.rules,
        active.startingLetter,
      );

      const restoredWord: WordEntry = {
        id: undone.wordId,
        text: undone.wordText,
        meaningVi: undone.meaningVi,
        category: undone.category ?? 'General',
        difficulty: undone.difficulty ?? 'MEDIUM',
        letter: undone.letter ?? metrics.endingLetter,
      };

      set({
        activeRound: {
          ...active,
          events: metrics.events,
          currentWord: restoredWord,
          currentLetter: metrics.endingLetter,
          currentStreak: metrics.endingStreak,
          passesUsed: metrics.passCount,
          alphabetCompletions: metrics.alphabetCompletions,
          lastActionAtMs: 0,
        },
      });

      return { ok: true, undone };
    },

    handleTimerExpired: () => {
      const state = get();
      if (
        (state.phase !== 'ROUND_ACTIVE' && state.phase !== 'ROUND_PAUSED') ||
        !state.activeRound
      ) {
        return;
      }

      timerController.stop();
      const active = state.activeRound;
      const finalEvents: RoundEvent[] = [...active.events];

      if (active.currentWord) {
        const w = active.currentWord;
        finalEvents.push({
          id: makeEventId(),
          wordId: w.id,
          wordText: w.text,
          meaningVi: w.meaningVi,
          category: w.category,
          difficulty: w.difficulty,
          letter: w.letter ?? active.currentLetter,
          outcome: 'VOIDED',
          voidReason: 'BUZZER_UNRESOLVED',
          timestampMs: Date.now(),
          streakAtTime: active.currentStreak,
          awardedPoints: 0,
        });
      }

      const recap = buildRoundSummary(active, finalEvents, state.rules);
      const derived = deriveMatchTotals(
        state.teams,
        state.roundsHistory,
        recap,
        state.rules,
      );

      set({
        phase: 'ROUND_RECAP',
        activeRound: null,
        lastRecap: recap,
        teamScores: derived.teamScores,
        teamAlphaLetters: derived.teamAlphaLetters,
        teamAlphaCompleted: derived.teamAlphaCompleted,
        raceTriggeredInRound: derived.raceTriggeredInRound,
      });

      persistSnapshot(get());
    },

    overrideRoundEventOutcome: (eventId, targetOutcome) => {
      const state = get();
      if (state.phase !== 'ROUND_RECAP' || !state.lastRecap) {
        return null;
      }

      const recap = state.lastRecap;
      const targetIndex = recap.events.findIndex((e) => e.id === eventId);
      if (targetIndex === -1) return null;

      const updatedEvents = recap.events.map((ev, idx) => {
        if (idx !== targetIndex) return ev;
        const nextOutcome = targetOutcome ?? nextOutcomeCycle(ev.outcome);
        return {
          ...ev,
          outcome: nextOutcome,
          voidReason:
            nextOutcome === 'VOIDED'
              ? ev.voidReason ?? 'MANUAL'
              : undefined,
        };
      });

      const metrics = recomputeRoundFromEvents(
        updatedEvents,
        state.rules,
        recap.startingLetter,
      );

      const updatedRecap: RoundSummary = {
        ...recap,
        endingLetter: metrics.endingLetter,
        events: metrics.events,
        basePoints: metrics.basePoints,
        streakBonusTotal: metrics.streakBonusTotal,
        alphaBonusTotal: metrics.alphaBonusTotal,
        passPenaltyTotal: metrics.passPenaltyTotal,
        totalPoints: metrics.totalPoints,
        correctCount: metrics.correctCount,
        passCount: metrics.passCount,
        voidCount: metrics.voidCount,
        maxStreak: metrics.maxStreak,
        alphabetCompletions: metrics.alphabetCompletions,
      };

      const derived = deriveMatchTotals(
        state.teams,
        state.roundsHistory,
        updatedRecap,
        state.rules,
      );

      set({
        lastRecap: updatedRecap,
        teamScores: derived.teamScores,
        teamAlphaLetters: derived.teamAlphaLetters,
        teamAlphaCompleted: derived.teamAlphaCompleted,
        raceTriggeredInRound: derived.raceTriggeredInRound,
      });

      persistSnapshot(get());
      return updatedRecap;
    },

    commitRecapAndContinue: () => {
      const state = get();
      if (state.phase !== 'ROUND_RECAP' || !state.lastRecap) return;

      const roundsHistory = [...state.roundsHistory, state.lastRecap];
      const derived = deriveMatchTotals(
        state.teams,
        roundsHistory,
        null,
        state.rules,
      );

      // Sudden-death turn cycle
      if (state.suddenDeathTeamIds.length > 0) {
        const nextSdIndex = state.currentTurnIndex + 1;
        if (nextSdIndex < state.suddenDeathTeamIds.length) {
          set({
            phase: 'PRIVACY_CURTAIN',
            roundsHistory,
            lastRecap: null,
            currentTurnIndex: nextSdIndex,
            teamScores: derived.teamScores,
            teamAlphaLetters: derived.teamAlphaLetters,
            teamAlphaCompleted: derived.teamAlphaCompleted,
            raceTriggeredInRound: derived.raceTriggeredInRound,
          });
          persistSnapshot(get());
          return;
        }

        // All tied teams completed their sudden-death turn -> check tie again
        const standings = computeStandings(
          state.teams,
          roundsHistory,
          null,
          state.rules,
          derived.teamAlphaLetters,
        );
        const topScore = standings[0]?.score ?? 0;
        const tiedTopIds = standings
          .filter((s) => s.score === topScore)
          .map((s) => s.teamId);

        if (tiedTopIds.length > 1) {
          set({
            phase: 'SUDDEN_DEATH',
            roundsHistory,
            lastRecap: null,
            suddenDeathTeamIds: [],
            pendingTieTeamIds: tiedTopIds,
            currentTurnIndex: 0,
            teamScores: derived.teamScores,
            teamAlphaLetters: derived.teamAlphaLetters,
            teamAlphaCompleted: derived.teamAlphaCompleted,
            raceTriggeredInRound: derived.raceTriggeredInRound,
          });
          persistSnapshot(get());
          return;
        }

        // Clear winner after sudden death
        clearActiveMatchSnapshot();
        set({
          phase: 'PODIUM_SEQUENCE',
          roundsHistory,
          lastRecap: null,
          suddenDeathTeamIds: [],
          pendingTieTeamIds: [],
          isCoChampions: false,
          podiumBeat: 0,
          teamScores: derived.teamScores,
          teamAlphaLetters: derived.teamAlphaLetters,
          teamAlphaCompleted: derived.teamAlphaCompleted,
          raceTriggeredInRound: derived.raceTriggeredInRound,
        });
        recordCompletedMatch(get(), standings, false);
        return;
      }

      // Normal match turn cycle
      const nextTurnIndex = state.currentTurnIndex + 1;
      if (nextTurnIndex < state.turnOrder.length) {
        set({
          phase: 'PRIVACY_CURTAIN',
          roundsHistory,
          lastRecap: null,
          currentTurnIndex: nextTurnIndex,
          teamScores: derived.teamScores,
          teamAlphaLetters: derived.teamAlphaLetters,
          teamAlphaCompleted: derived.teamAlphaCompleted,
          raceTriggeredInRound: derived.raceTriggeredInRound,
        });
        persistSnapshot(get());
        return;
      }

      // End of full round cycle — check match completion
      const isAlphaRaceComplete =
        state.rules.mode === 'ALPHA_CLUES' &&
        state.rules.alphaEndCondition === 'COMPLETE_ALPHABET' &&
        derived.raceTriggeredInRound !== null;
      const isFixedRoundsComplete =
        !(
          state.rules.mode === 'ALPHA_CLUES' &&
          state.rules.alphaEndCondition === 'COMPLETE_ALPHABET'
        ) && state.currentRoundNumber >= state.rules.roundsPerTeam;

      if (!isAlphaRaceComplete && !isFixedRoundsComplete) {
        set({
          phase: 'PRIVACY_CURTAIN',
          roundsHistory,
          lastRecap: null,
          currentRoundNumber: state.currentRoundNumber + 1,
          currentTurnIndex: 0,
          teamScores: derived.teamScores,
          teamAlphaLetters: derived.teamAlphaLetters,
          teamAlphaCompleted: derived.teamAlphaCompleted,
          raceTriggeredInRound: derived.raceTriggeredInRound,
        });
        persistSnapshot(get());
        return;
      }

      // Match complete -> check 1st place ties
      const standings = computeStandings(
        state.teams,
        roundsHistory,
        null,
        state.rules,
        derived.teamAlphaLetters,
      );
      const topScore = standings[0]?.score ?? 0;
      const tiedTopIds = standings
        .filter((s) => s.score === topScore)
        .map((s) => s.teamId);

      if (tiedTopIds.length > 1) {
        set({
          phase: 'SUDDEN_DEATH',
          roundsHistory,
          lastRecap: null,
          pendingTieTeamIds: tiedTopIds,
          suddenDeathTeamIds: [],
          currentTurnIndex: 0,
          teamScores: derived.teamScores,
          teamAlphaLetters: derived.teamAlphaLetters,
          teamAlphaCompleted: derived.teamAlphaCompleted,
          raceTriggeredInRound: derived.raceTriggeredInRound,
        });
        persistSnapshot(get());
        return;
      }

      clearActiveMatchSnapshot();
      set({
        phase: 'PODIUM_SEQUENCE',
        roundsHistory,
        lastRecap: null,
        pendingTieTeamIds: [],
        suddenDeathTeamIds: [],
        isCoChampions: false,
        podiumBeat: 0,
        teamScores: derived.teamScores,
        teamAlphaLetters: derived.teamAlphaLetters,
        teamAlphaCompleted: derived.teamAlphaCompleted,
        raceTriggeredInRound: derived.raceTriggeredInRound,
      });
      recordCompletedMatch(get(), standings, false);
    },

    startSuddenDeath: (tiedTeamIds) => {
      const state = get();
      const ids = tiedTeamIds.length > 0 ? [...tiedTeamIds] : [...state.pendingTieTeamIds];
      if (ids.length < 2) return;
      timerController.stop();

      set({
        phase: 'PRIVACY_CURTAIN',
        suddenDeathTeamIds: ids,
        suddenDeathRound: state.suddenDeathRound + 1,
        pendingTieTeamIds: [],
        currentTurnIndex: 0,
        activeRound: null,
        lastRecap: null,
      });
      persistSnapshot(get());
    },

    crownCoChampions: () => {
      const state = get();
      timerController.stop();
      clearActiveMatchSnapshot();
      const standings = state.recomputeStandings();
      set({
        phase: 'PODIUM_SEQUENCE',
        pendingTieTeamIds: [],
        suddenDeathTeamIds: [],
        isCoChampions: true,
        podiumBeat: 0,
        activeRound: null,
      });
      recordCompletedMatch(get(), standings, true);
    },

    finishEarlyToPodium: () => {
      const state = get();
      timerController.stop();
      clearActiveMatchSnapshot();
      const roundsHistory =
        state.phase === 'ROUND_RECAP' && state.lastRecap
          ? [...state.roundsHistory, state.lastRecap]
          : state.activeRound && state.activeRound.events.length > 0
            ? [
                ...state.roundsHistory,
                buildRoundSummary(
                  state.activeRound,
                  state.activeRound.events,
                  state.rules,
                ),
              ]
            : state.roundsHistory;
      const derived = deriveMatchTotals(state.teams, roundsHistory, null, state.rules);
      const standings = computeStandings(
        state.teams,
        roundsHistory,
        null,
        state.rules,
        derived.teamAlphaLetters,
      );
      const topScore = standings[0]?.score ?? 0;
      const isCo = standings.filter((s) => s.score === topScore).length > 1;

      set({
        phase: 'PODIUM_SEQUENCE',
        roundsHistory,
        activeRound: null,
        lastRecap: null,
        pendingTieTeamIds: [],
        suddenDeathTeamIds: [],
        isCoChampions: isCo,
        podiumBeat: 0,
        teamScores: derived.teamScores,
        teamAlphaLetters: derived.teamAlphaLetters,
        teamAlphaCompleted: derived.teamAlphaCompleted,
      });
      recordCompletedMatch(get(), standings, isCo);
    },

    setPodiumBeat: (beat) => {
      set({
        podiumBeat: beat,
        phase: beat === 4 ? 'PODIUM_FINAL' : 'PODIUM_SEQUENCE',
      });
    },

    rematch: () => {
      const state = get();
      const teams = state.teams.length >= 2 ? state.teams : useTeamStore.getState().teams;
      get().startMatch(teams, state.rules);
    },

    returnToHub: (options) => {
      const state = get();
      timerController.stop();
      const inMidMatch =
        state.phase === 'PRIVACY_CURTAIN' ||
        state.phase === 'ROUND_ACTIVE' ||
        state.phase === 'ROUND_PAUSED' ||
        state.phase === 'ROUND_RECAP' ||
        state.phase === 'SUDDEN_DEATH';

      const shouldClear =
        options?.clearSnapshot !== undefined ? options.clearSnapshot : !inMidMatch;

      if (shouldClear) {
        clearActiveMatchSnapshot();
      } else {
        persistSnapshot(
          state.phase === 'ROUND_ACTIVE'
            ? { ...state, phase: 'ROUND_PAUSED' }
            : state,
        );
      }

      const snap = shouldClear ? null : loadActiveMatchSnapshot();
      set({
        phase: 'HUB',
        activeRound: null,
        hasResumableSnapshot: snap !== null,
        resumableSnapshot: snap,
      });
    },

    editRulesMidMatch: (patch) => {
      const state = get();
      const nextRules: MatchRules = {
        ...state.rules,
        ...patch,
        alphaRangeStart: (patch.alphaRangeStart ?? state.rules.alphaRangeStart)
          .trim()
          .toUpperCase()
          .slice(0, 1) || 'A',
        alphaRangeEnd: (patch.alphaRangeEnd ?? state.rules.alphaRangeEnd)
          .trim()
          .toUpperCase()
          .slice(0, 1) || 'Z',
      };
      saveLastRules(nextRules);

      const recap = state.phase === 'ROUND_RECAP' ? state.lastRecap : null;
      const derived = deriveMatchTotals(
        state.teams,
        state.roundsHistory,
        recap,
        nextRules,
      );

      set({
        rules: nextRules,
        teamScores: derived.teamScores,
        teamAlphaLetters: derived.teamAlphaLetters,
        teamAlphaCompleted: derived.teamAlphaCompleted,
        raceTriggeredInRound: derived.raceTriggeredInRound,
      });

      if (
        state.phase === 'PRIVACY_CURTAIN' ||
        state.phase === 'ROUND_ACTIVE' ||
        state.phase === 'ROUND_PAUSED' ||
        state.phase === 'ROUND_RECAP' ||
        state.phase === 'SUDDEN_DEATH'
      ) {
        persistSnapshot(get());
      }
    },
  })),
);
