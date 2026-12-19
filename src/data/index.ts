import type { GameMode, WordPack } from '@/types/game';
import { BUILT_IN_ALPHA_PACKS } from './words-alpha';
import { BUILT_IN_CHARADES_PACKS } from './words-charades';

export { BUILT_IN_CHARADES_PACKS, BUILT_IN_ALPHA_PACKS };

export const ALL_BUILT_IN_PACKS: WordPack[] = [
  ...BUILT_IN_CHARADES_PACKS,
  ...BUILT_IN_ALPHA_PACKS,
];

export const DEFAULT_PACK_IDS_BY_MODE: Record<GameMode, string[]> = {
  CHARADES: BUILT_IN_CHARADES_PACKS.map((pack) => pack.id),
  ALPHA_CLUES: BUILT_IN_ALPHA_PACKS.map((pack) => pack.id),
};

export function getBuiltInPacksByMode(mode: GameMode): WordPack[] {
  return mode === 'CHARADES' ? BUILT_IN_CHARADES_PACKS : BUILT_IN_ALPHA_PACKS;
}
