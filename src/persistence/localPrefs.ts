import { DEFAULT_PACK_IDS_BY_MODE } from '@/data';
import {
  DEFAULT_USER_PREFS,
  TEAM_COLOR_LIST,
  TOTEM_LIST,
  type ActiveMatchSnapshot,
  type GameMode,
  type MatchRules,
  type Team,
  type UserPrefs,
} from '@/types/game';

export const STORAGE_KEYS = {
  teams: 'stagebox:v1:teams',
  lastRules: 'stagebox:v1:lastRules',
  prefs: 'stagebox:v1:prefs',
  activeMatchSnapshot: 'stagebox:v1:activeMatchSnapshot',
} as const;

export const DEFAULT_TEAMS: Team[] = [
  {
    id: 'team-rocket-crew',
    name: 'Rocket Crew',
    colorId: 'vermilion',
    totemId: 'ROCKET',
    order: 0,
  },
  {
    id: 'team-cobalt-ducks',
    name: 'Cobalt Ducks',
    colorId: 'cobalt',
    totemId: 'DUCK',
    order: 1,
  },
];

export const DEFAULT_RULES_BY_MODE: Record<GameMode, MatchRules> = {
  CHARADES: {
    mode: 'CHARADES',
    roundDurationSec: 60,
    roundsPerTeam: 3,
    passLimitPerRound: null,
    pointsPerCorrect: 1,
    streakBonusThreshold: 3,
    streakBonusPoints: 1,
    passPenaltyPoints: 0,
    difficultyTiers: ['EASY', 'MEDIUM', 'HARD'],
    selectedPackIds: [...DEFAULT_PACK_IDS_BY_MODE.CHARADES],
    alphaRangeStart: 'A',
    alphaRangeEnd: 'Z',
    alphaEndCondition: 'FIXED_ROUNDS',
    alphaCompleteBonusPoints: 5,
    alphaAdvanceOnPass: false,
    alphaResetPerRound: false,
  },
  ALPHA_CLUES: {
    mode: 'ALPHA_CLUES',
    roundDurationSec: 60,
    roundsPerTeam: 3,
    passLimitPerRound: null,
    pointsPerCorrect: 1,
    streakBonusThreshold: 3,
    streakBonusPoints: 1,
    passPenaltyPoints: 0,
    difficultyTiers: ['EASY', 'MEDIUM', 'HARD'],
    selectedPackIds: [...DEFAULT_PACK_IDS_BY_MODE.ALPHA_CLUES],
    alphaRangeStart: 'A',
    alphaRangeEnd: 'Z',
    alphaEndCondition: 'FIXED_ROUNDS',
    alphaCompleteBonusPoints: 5,
    alphaAdvanceOnPass: false,
    alphaResetPerRound: false,
  },
};

const FUN_TEAM_NAMES: string[] = [
  'Neon Foxes',
  'Velvet Owls',
  'Turbo Pandas',
  'Disco Otters',
  'Golden Geese',
  'Pixel Sharks',
  'Thunder Cats',
  'Solar Llamas',
  'Cosmic Frogs',
  'Funky Penguins',
  'Prism Tigers',
  'Jazz Raccoons',
  'Breezy Koalas',
  'Sparky Bees',
  'Wild Badgers',
  'Echo Wolves',
];

function getStorage(): Storage | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return null;
    }
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readJson<T>(key: string, fallback: T): T {
  const storage = getStorage();
  if (!storage) return fallback;
  try {
    const raw = storage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeJson<T>(key: string, value: T): boolean {
  const storage = getStorage();
  if (!storage) return false;
  try {
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function removeKey(key: string): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(key);
  } catch {
    // ignore storage errors
  }
}

export function generateFunTeamName(existingNames: string[]): string {
  const taken = new Set(existingNames.map((n) => n.trim().toLowerCase()));
  const candidates = FUN_TEAM_NAMES.filter((n) => !taken.has(n.toLowerCase()));
  if (candidates.length > 0) {
    const idx = Math.floor(Math.random() * candidates.length);
    return candidates[idx];
  }
  let counter = existingNames.length + 1;
  while (taken.has(`team ${counter}`)) {
    counter += 1;
  }
  return `Team ${counter}`;
}

function isValidTeam(value: unknown): value is Team {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.id === 'string' &&
    candidate.id.length > 0 &&
    typeof candidate.name === 'string' &&
    typeof candidate.colorId === 'string' &&
    TEAM_COLOR_LIST.includes(candidate.colorId as Team['colorId']) &&
    typeof candidate.totemId === 'string' &&
    TOTEM_LIST.includes(candidate.totemId as Team['totemId']) &&
    typeof candidate.order === 'number'
  );
}

export function loadTeams(): Team[] {
  const parsed = readJson<unknown>(STORAGE_KEYS.teams, null);
  if (!Array.isArray(parsed)) {
    return DEFAULT_TEAMS.map((t) => ({ ...t }));
  }
  const valid = parsed.filter(isValidTeam).slice(0, 8);
  if (valid.length < 2) {
    return DEFAULT_TEAMS.map((t) => ({ ...t }));
  }
  return valid
    .sort((a, b) => a.order - b.order)
    .map((t, idx) => ({ ...t, order: idx }));
}

export function saveTeams(teams: Team[]): boolean {
  const sanitized = teams.map((t, idx) => ({
    id: t.id,
    name: t.name,
    colorId: t.colorId,
    totemId: t.totemId,
    order: idx,
  }));
  return writeJson(STORAGE_KEYS.teams, sanitized);
}

const RULES_SCHEMA_VERSION = 2;

interface StoredRulesEnvelope {
  schemaVersion?: number;
  lastMode: GameMode;
  byMode: Record<GameMode, MatchRules>;
}

function normalizeRules(mode: GameMode, raw: unknown): MatchRules {
  const base = DEFAULT_RULES_BY_MODE[mode];
  if (!raw || typeof raw !== 'object') {
    return {
      ...base,
      difficultyTiers: [...base.difficultyTiers],
      selectedPackIds: [...base.selectedPackIds],
    };
  }
  const obj = raw as Partial<MatchRules>;
  const alphaStart =
    typeof obj.alphaRangeStart === 'string' && /^[A-Za-z]$/.test(obj.alphaRangeStart)
      ? obj.alphaRangeStart.toUpperCase()
      : base.alphaRangeStart;
  const alphaEnd =
    typeof obj.alphaRangeEnd === 'string' && /^[A-Za-z]$/.test(obj.alphaRangeEnd)
      ? obj.alphaRangeEnd.toUpperCase()
      : base.alphaRangeEnd;

  return {
    mode,
    roundDurationSec:
      typeof obj.roundDurationSec === 'number' && obj.roundDurationSec >= 10
        ? obj.roundDurationSec
        : base.roundDurationSec,
    roundsPerTeam:
      typeof obj.roundsPerTeam === 'number' && obj.roundsPerTeam >= 1
        ? Math.floor(obj.roundsPerTeam)
        : base.roundsPerTeam,
    passLimitPerRound:
      obj.passLimitPerRound === null
        ? null
        : typeof obj.passLimitPerRound === 'number' && obj.passLimitPerRound >= 0
          ? Math.floor(obj.passLimitPerRound)
          : base.passLimitPerRound,
    pointsPerCorrect:
      typeof obj.pointsPerCorrect === 'number' && obj.pointsPerCorrect >= 1
        ? obj.pointsPerCorrect
        : base.pointsPerCorrect,
    streakBonusThreshold:
      typeof obj.streakBonusThreshold === 'number' && obj.streakBonusThreshold >= 0
        ? Math.floor(obj.streakBonusThreshold)
        : base.streakBonusThreshold,
    streakBonusPoints:
      typeof obj.streakBonusPoints === 'number' && obj.streakBonusPoints >= 0
        ? obj.streakBonusPoints
        : base.streakBonusPoints,
    passPenaltyPoints:
      typeof obj.passPenaltyPoints === 'number' && obj.passPenaltyPoints >= 0
        ? obj.passPenaltyPoints
        : base.passPenaltyPoints,
    difficultyTiers: Array.isArray(obj.difficultyTiers) && obj.difficultyTiers.length > 0
      ? obj.difficultyTiers
      : [...base.difficultyTiers],
    selectedPackIds: Array.isArray(obj.selectedPackIds)
      ? obj.selectedPackIds.filter((id): id is string => typeof id === 'string')
      : [...base.selectedPackIds],
    alphaRangeStart: alphaStart,
    alphaRangeEnd: alphaEnd,
    alphaEndCondition:
      obj.alphaEndCondition === 'COMPLETE_ALPHABET' ? 'COMPLETE_ALPHABET' : 'FIXED_ROUNDS',
    alphaCompleteBonusPoints:
      typeof obj.alphaCompleteBonusPoints === 'number' && obj.alphaCompleteBonusPoints >= 0
        ? obj.alphaCompleteBonusPoints
        : base.alphaCompleteBonusPoints,
    alphaAdvanceOnPass:
      typeof obj.alphaAdvanceOnPass === 'boolean'
        ? obj.alphaAdvanceOnPass
        : base.alphaAdvanceOnPass,
    alphaResetPerRound:
      typeof obj.alphaResetPerRound === 'boolean'
        ? obj.alphaResetPerRound
        : base.alphaResetPerRound,
  };
}

function loadRulesEnvelope(): StoredRulesEnvelope {
  const raw = readJson<unknown>(STORAGE_KEYS.lastRules, null);
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    const needsMigration = obj.schemaVersion !== RULES_SCHEMA_VERSION;
    if (obj.byMode && typeof obj.byMode === 'object') {
      const byMode = obj.byMode as Record<string, unknown>;
      const lastMode: GameMode = obj.lastMode === 'ALPHA_CLUES' ? 'ALPHA_CLUES' : 'CHARADES';
      const env: StoredRulesEnvelope = {
        schemaVersion: RULES_SCHEMA_VERSION,
        lastMode,
        byMode: {
          CHARADES: normalizeRules('CHARADES', byMode.CHARADES),
          ALPHA_CLUES: normalizeRules('ALPHA_CLUES', byMode.ALPHA_CLUES),
        },
      };
      if (needsMigration) {
        env.byMode.CHARADES.passLimitPerRound = null;
        env.byMode.ALPHA_CLUES.passLimitPerRound = null;
        writeJson(STORAGE_KEYS.lastRules, env);
      }
      return env;
    }
    if (obj.mode === 'CHARADES' || obj.mode === 'ALPHA_CLUES') {
      const mode = obj.mode;
      const env: StoredRulesEnvelope = {
        schemaVersion: RULES_SCHEMA_VERSION,
        lastMode: mode,
        byMode: {
          CHARADES: mode === 'CHARADES' ? normalizeRules('CHARADES', obj) : normalizeRules('CHARADES', null),
          ALPHA_CLUES: mode === 'ALPHA_CLUES' ? normalizeRules('ALPHA_CLUES', obj) : normalizeRules('ALPHA_CLUES', null),
        },
      };
      if (needsMigration) {
        env.byMode.CHARADES.passLimitPerRound = null;
        env.byMode.ALPHA_CLUES.passLimitPerRound = null;
        writeJson(STORAGE_KEYS.lastRules, env);
      }
      return env;
    }
  }
  return {
    schemaVersion: RULES_SCHEMA_VERSION,
    lastMode: 'CHARADES',
    byMode: {
      CHARADES: normalizeRules('CHARADES', null),
      ALPHA_CLUES: normalizeRules('ALPHA_CLUES', null),
    },
  };
}

export function loadLastRules(mode?: GameMode): MatchRules {
  const env = loadRulesEnvelope();
  const targetMode = mode ?? env.lastMode;
  return normalizeRules(targetMode, env.byMode[targetMode]);
}

export function saveLastRules(rules: MatchRules): boolean {
  const env = loadRulesEnvelope();
  const normalized = normalizeRules(rules.mode, rules);
  const next: StoredRulesEnvelope = {
    schemaVersion: RULES_SCHEMA_VERSION,
    lastMode: normalized.mode,
    byMode: {
      ...env.byMode,
      [normalized.mode]: normalized,
    },
  };
  return writeJson(STORAGE_KEYS.lastRules, next);
}

export function loadUserPrefs(): UserPrefs {
  const raw = readJson<Partial<UserPrefs> | null>(STORAGE_KEYS.prefs, null);
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_USER_PREFS };
  }
  const volume =
    typeof raw.masterVolume === 'number' && Number.isFinite(raw.masterVolume)
      ? Math.min(1, Math.max(0, raw.masterVolume))
      : DEFAULT_USER_PREFS.masterVolume;
  const reduced =
    raw.reducedMotionOverride === 'reduce' ||
    raw.reducedMotionOverride === 'no-preference' ||
    raw.reducedMotionOverride === 'system'
      ? raw.reducedMotionOverride
      : DEFAULT_USER_PREFS.reducedMotionOverride;

  return {
    masterVolume: volume,
    muted: typeof raw.muted === 'boolean' ? raw.muted : DEFAULT_USER_PREFS.muted,
    hapticsEnabled:
      typeof raw.hapticsEnabled === 'boolean'
        ? raw.hapticsEnabled
        : DEFAULT_USER_PREFS.hapticsEnabled,
    reducedMotionOverride: reduced,
    showKeyboardHints:
      typeof raw.showKeyboardHints === 'boolean'
        ? raw.showKeyboardHints
        : DEFAULT_USER_PREFS.showKeyboardHints,
    showVietnameseMeaning:
      typeof raw.showVietnameseMeaning === 'boolean'
        ? raw.showVietnameseMeaning
        : DEFAULT_USER_PREFS.showVietnameseMeaning,
  };
}

export function saveUserPrefs(prefs: UserPrefs): boolean {
  return writeJson(STORAGE_KEYS.prefs, prefs);
}

const RESUMABLE_PHASES = new Set([
  'PRIVACY_CURTAIN',
  'ROUND_ACTIVE',
  'ROUND_PAUSED',
  'ROUND_RECAP',
  'SUDDEN_DEATH',
]);

export function loadActiveMatchSnapshot(): ActiveMatchSnapshot | null {
  const raw = readJson<unknown>(STORAGE_KEYS.activeMatchSnapshot, null);
  if (!raw || typeof raw !== 'object') return null;
  const snap = raw as Partial<ActiveMatchSnapshot>;
  if (snap.version !== 1) return null;
  if (!snap.phase || !RESUMABLE_PHASES.has(snap.phase)) return null;
  if (!snap.rules || !Array.isArray(snap.teams) || snap.teams.length < 2) return null;
  if (!Array.isArray(snap.turnOrder) || snap.turnOrder.length < 2) return null;
  return {
    ...(snap as ActiveMatchSnapshot),
    rules: normalizeRules(snap.rules.mode, snap.rules),
  };
}

export function saveActiveMatchSnapshot(snapshot: ActiveMatchSnapshot): boolean {
  return writeJson(STORAGE_KEYS.activeMatchSnapshot, snapshot);
}

export function clearActiveMatchSnapshot(): void {
  removeKey(STORAGE_KEYS.activeMatchSnapshot);
}
