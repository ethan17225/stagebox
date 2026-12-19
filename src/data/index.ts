import type { GameMode, WordPack } from '@/types/game';

export const BUILT_IN_CHARADES_PACKS: WordPack[] = [];
export const BUILT_IN_ALPHA_PACKS: WordPack[] = [];
export const ALL_BUILT_IN_PACKS: WordPack[] = [];

export const DEFAULT_PACK_IDS_BY_MODE: Record<GameMode, string[]> = {
  CHARADES: [],
  ALPHA_CLUES: [],
};
