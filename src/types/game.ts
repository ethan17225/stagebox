export type AppPhase =
  | 'HUB'
  | 'SETUP'
  | 'PRIVACY_CURTAIN'
  | 'ROUND_ACTIVE'
  | 'ROUND_PAUSED'
  | 'ROUND_RECAP'
  | 'SUDDEN_DEATH'
  | 'PODIUM_SEQUENCE'
  | 'PODIUM_FINAL';

export type GameMode = 'CHARADES' | 'ALPHA_CLUES';

export type Difficulty = 'EASY' | 'MEDIUM' | 'HARD';

export type TotemId =
  | 'ROCKET'
  | 'CROWN'
  | 'BOLT'
  | 'STAR'
  | 'ROBOT'
  | 'GEM'
  | 'CACTUS'
  | 'DUCK';

export type TeamColorId =
  | 'vermilion'
  | 'cobalt'
  | 'emerald'
  | 'marigold'
  | 'magenta'
  | 'teal'
  | 'tangerine'
  | 'violet';

export interface TeamColorMeta {
  id: TeamColorId;
  label: string;
  hex: string;
  shadow: string;
  tint: string;
  onColor: '#FFFFFF' | '#1B1A24';
}

export const TEAM_COLORS: Record<TeamColorId, TeamColorMeta> = {
  vermilion: {
    id: 'vermilion',
    label: 'Vermilion',
    hex: '#F04438',
    shadow: '#9E2119',
    tint: '#FFE6E4',
    onColor: '#FFFFFF',
  },
  cobalt: {
    id: 'cobalt',
    label: 'Cobalt',
    hex: '#2E6BFF',
    shadow: '#1740A8',
    tint: '#E3ECFF',
    onColor: '#FFFFFF',
  },
  emerald: {
    id: 'emerald',
    label: 'Emerald',
    hex: '#10B981',
    shadow: '#097350',
    tint: '#DCFCE7',
    onColor: '#1B1A24',
  },
  marigold: {
    id: 'marigold',
    label: 'Marigold',
    hex: '#F59E0B',
    shadow: '#A36305',
    tint: '#FEF3C7',
    onColor: '#1B1A24',
  },
  magenta: {
    id: 'magenta',
    label: 'Magenta',
    hex: '#EC4899',
    shadow: '#9B1C5C',
    tint: '#FCE7F3',
    onColor: '#FFFFFF',
  },
  teal: {
    id: 'teal',
    label: 'Teal',
    hex: '#06B6D4',
    shadow: '#056F82',
    tint: '#CFFAFE',
    onColor: '#1B1A24',
  },
  tangerine: {
    id: 'tangerine',
    label: 'Tangerine',
    hex: '#F97316',
    shadow: '#A64506',
    tint: '#FFEDD5',
    onColor: '#1B1A24',
  },
  violet: {
    id: 'violet',
    label: 'Violet',
    hex: '#7C3AED',
    shadow: '#4C1CA3',
    tint: '#EDE9FE',
    onColor: '#FFFFFF',
  },
};

export const TEAM_COLOR_LIST: TeamColorId[] = [
  'vermilion',
  'cobalt',
  'emerald',
  'marigold',
  'magenta',
  'teal',
  'tangerine',
  'violet',
];

export interface TotemMeta {
  id: TotemId;
  label: string;
  tagline: string;
}

export const TOTEM_META: Record<TotemId, TotemMeta> = {
  ROCKET: { id: 'ROCKET', label: 'Rocket', tagline: 'Blast-off vibes' },
  CROWN: { id: 'CROWN', label: 'Crown', tagline: 'Showtime royalty' },
  BOLT: { id: 'BOLT', label: 'Bolt', tagline: 'Lightning fast' },
  STAR: { id: 'STAR', label: 'Star', tagline: 'Main-stage icon' },
  ROBOT: { id: 'ROBOT', label: 'Robot', tagline: 'Precision clues' },
  GEM: { id: 'GEM', label: 'Gem', tagline: 'Pure brilliance' },
  CACTUS: { id: 'CACTUS', label: 'Cactus', tagline: 'Sharp instincts' },
  DUCK: { id: 'DUCK', label: 'Duck', tagline: 'Crowd favorite' },
};

export const TOTEM_LIST: TotemId[] = [
  'ROCKET',
  'CROWN',
  'BOLT',
  'STAR',
  'ROBOT',
  'GEM',
  'CACTUS',
  'DUCK',
];

export interface Team {
  id: string;
  name: string;
  colorId: TeamColorId;
  totemId: TotemId;
  order: number;
}

export interface WordEntry {
  id: string;
  text: string;
  meaningVi?: string;
  category: string;
  difficulty: Difficulty;
  letter?: string;
}

export interface WordPack {
  id: string;
  name: string;
  description?: string;
  mode: GameMode | 'BOTH';
  isBuiltIn: boolean;
  updatedAt: number;
  words: WordEntry[];
}

export type AlphaEndCondition = 'FIXED_ROUNDS' | 'COMPLETE_ALPHABET';

export interface MatchRules {
  mode: GameMode;
  roundDurationSec: number;
  roundsPerTeam: number;
  passLimitPerRound: number | null;
  pointsPerCorrect: number;
  streakBonusThreshold: number;
  streakBonusPoints: number;
  passPenaltyPoints: number;
  difficultyTiers: Difficulty[];
  selectedPackIds: string[];
  // Game 2 (Alphabetical One-Word Clues) specific rules
  alphaRangeStart: string;
  alphaRangeEnd: string;
  alphaEndCondition: AlphaEndCondition;
  alphaCompleteBonusPoints: number;
  alphaAdvanceOnPass: boolean;
  alphaResetPerRound: boolean;
}

export type RoundOutcome = 'CORRECT' | 'PASSED' | 'VOIDED';
export type VoidReason = 'MANUAL' | 'BUZZER_UNRESOLVED';

export interface RoundEvent {
  id: string;
  wordId: string;
  wordText: string;
  meaningVi?: string;
  category?: string;
  difficulty?: Difficulty;
  letter?: string;
  outcome: RoundOutcome;
  voidReason?: VoidReason;
  timestampMs: number;
  streakAtTime: number;
  awardedPoints: number;
  alphaWrapBonus?: number;
}

export interface ActiveRoundState {
  roundNumber: number;
  turnIndex: number;
  teamId: string;
  isSuddenDeath: boolean;
  startingLetter?: string;
  currentLetter?: string;
  currentWord: WordEntry | null;
  events: RoundEvent[];
  currentStreak: number;
  passesUsed: number;
  remainingMs: number;
  durationMs: number;
  startedAtMs: number;
  alphabetCompletions: number;
  lastActionAtMs: number;
  deckReshuffledCount: number;
  lastAlphaBonusTriggeredAt?: number;
}

export interface RoundSummary {
  roundNumber: number;
  turnIndex: number;
  teamId: string;
  isSuddenDeath?: boolean;
  startingLetter?: string;
  endingLetter?: string;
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
}

export interface TeamStanding {
  teamId: string;
  name: string;
  colorId: TeamColorId;
  totemId: TotemId;
  score: number;
  rank: number;
  isTied: boolean;
  totalCorrect: number;
  totalPassed: number;
  bestStreak: number;
  alphabetCompletions: number;
  currentLetter?: string;
}

export interface MatchHistoryRecord {
  id?: number;
  playedAt: number;
  mode: GameMode;
  rules: MatchRules;
  finalStandings: TeamStanding[];
  winnerTeamIds: string[];
  isCoChampions: boolean;
  totalWordsGuessed: number;
  bestStreak: number;
  fastestRoundPoints: number;
  roundsSummary: RoundSummary[];
}

export type ReducedMotionOverride = 'system' | 'reduce' | 'no-preference';

export interface UserPrefs {
  masterVolume: number;
  muted: boolean;
  hapticsEnabled: boolean;
  reducedMotionOverride: ReducedMotionOverride;
  showKeyboardHints: boolean;
  showVietnameseMeaning: boolean;
}

export interface ActiveMatchSnapshot {
  version: 1;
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
  savedAt: number;
}

export const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

export const DEFAULT_USER_PREFS: UserPrefs = {
  masterVolume: 0.78,
  muted: false,
  hapticsEnabled: true,
  reducedMotionOverride: 'system',
  showKeyboardHints: true,
  showVietnameseMeaning: true,
};

export const MODE_META: Record<
  GameMode,
  {
    title: string;
    shortTitle: string;
    subtitle: string;
    reminder: string;
    accentVar: string;
  }
> = {
  CHARADES: {
    title: 'Silent Charades',
    shortTitle: 'Charades',
    subtitle: 'Act it out with zero words, sounds, or lip-syncing.',
    reminder: 'No sounds, talking, or lip-syncing!',
    accentVar: 'var(--accent-charades)',
  },
  ALPHA_CLUES: {
    title: 'Alpha One-Word',
    shortTitle: 'Alpha Clues',
    subtitle: 'Password-style: secret word follows A→Z, give one-word clues.',
    reminder: 'One-word clues only! No rhyming or spelling.',
    accentVar: 'var(--accent-alpha)',
  },
};

export interface StageTelemetry {
  calls: number;
  triangles: number;
  geometries: number;
  textures: number;
  dpr: number;
  scene: string;
  teamCount?: number;
}

declare global {
  interface Window {
    __STAGEBOX_TELEMETRY__?: () => StageTelemetry;
  }
}
