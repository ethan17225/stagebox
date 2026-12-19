import {
  ALPHABET,
  type Difficulty,
  type GameMode,
  type WordEntry,
  type WordPack,
} from '@/types/game';
import { getAllWordPacks, getWordUsageMap, markWordPlayed } from './db';

export function getAlphaSequence(start: string, end: string): string[] {
  const s = (start || 'A').trim().toUpperCase().slice(0, 1);
  const e = (end || 'Z').trim().toUpperCase().slice(0, 1);
  const sIdx = ALPHABET.indexOf(s);
  const eIdx = ALPHABET.indexOf(e);

  if (sIdx === -1 || eIdx === -1) {
    return [...ALPHABET];
  }
  if (sIdx <= eIdx) {
    return ALPHABET.slice(sIdx, eIdx + 1);
  }
  // Wrap-around cyclic range (e.g. X -> C)
  return [...ALPHABET.slice(sIdx), ...ALPHABET.slice(0, eIdx + 1)];
}

export function getNextAlphaLetter(
  current: string,
  start: string,
  end: string,
  advance: boolean,
): { nextLetter: string; wrapped: boolean } {
  const seq = getAlphaSequence(start, end);
  const cur = (current || seq[0]).trim().toUpperCase().slice(0, 1);
  const idx = seq.indexOf(cur);

  if (!advance) {
    return {
      nextLetter: idx >= 0 ? seq[idx] : seq[0],
      wrapped: false,
    };
  }
  if (idx === -1) {
    return { nextLetter: seq[0], wrapped: false };
  }
  if (idx === seq.length - 1) {
    return { nextLetter: seq[0], wrapped: true };
  }
  return { nextLetter: seq[idx + 1], wrapped: false };
}

export function fisherYatesShuffle<T>(
  items: T[],
  rng: () => number = Math.random,
): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function buildLruDeck(
  candidates: WordEntry[],
  usageMap: Record<string, number>,
  rng: () => number = Math.random,
): WordEntry[] {
  if (candidates.length <= 1) return [...candidates];

  // Bucket by lastPlayedAt timestamp so ties are Fisher-Yates shuffled
  const buckets = new Map<number, WordEntry[]>();
  for (const word of candidates) {
    const ts = usageMap[word.id] ?? 0;
    const list = buckets.get(ts);
    if (list) {
      list.push(word);
    } else {
      buckets.set(ts, [word]);
    }
  }

  const sortedTimestamps = Array.from(buckets.keys()).sort((a, b) => a - b);
  const deck: WordEntry[] = [];
  for (const ts of sortedTimestamps) {
    const group = buckets.get(ts)!;
    deck.push(...fisherYatesShuffle(group, rng));
  }
  return deck;
}

export function filterCandidatesByPacksAndDifficulty(
  packs: WordPack[],
  selectedPackIds: string[],
  difficultyTiers: Difficulty[],
  mode?: GameMode,
): WordEntry[] {
  const compatible = mode
    ? packs.filter((p) => p.mode === mode || p.mode === 'BOTH')
    : packs;

  const packPool =
    selectedPackIds.length > 0
      ? compatible.filter((p) => selectedPackIds.includes(p.id))
      : compatible;

  // Graceful fallback if selectedPackIds matched nothing
  const effectivePacks = packPool.length > 0 ? packPool : compatible;

  const seenIds = new Set<string>();
  const allWords: WordEntry[] = [];
  for (const pack of effectivePacks) {
    for (const word of pack.words) {
      if (seenIds.has(word.id)) continue;
      seenIds.add(word.id);
      allWords.push(word);
    }
  }

  if (difficultyTiers.length === 0) {
    return allWords;
  }

  const filtered = allWords.filter((w) => difficultyTiers.includes(w.difficulty));
  // Graceful fallback to all words from selected packs if difficulty filter yields 0
  return filtered.length > 0 ? filtered : allWords;
}

function getWordLetter(word: WordEntry): string | undefined {
  if (word.letter && /^[A-Za-z]$/.test(word.letter)) {
    return word.letter.toUpperCase();
  }
  const match = word.text.match(/[A-Za-z]/);
  return match ? match[0].toUpperCase() : undefined;
}

export interface DrawWordResult {
  word: WordEntry | null;
  reshuffled: boolean;
}

export interface DrawAlphaWordResult extends DrawWordResult {
  usedFallbackLetter: boolean;
}

export interface WordDeckSessionOptions {
  mode: GameMode;
  words: WordEntry[];
  usageMap?: Record<string, number>;
  rng?: () => number;
  onWordDrawn?: (mode: GameMode, wordId: string, playedAt: number) => void;
}

export class WordDeckSession {
  readonly mode: GameMode;
  private readonly allWords: WordEntry[];
  private readonly usageMap: Record<string, number>;
  private readonly rng: () => number;
  private readonly onWordDrawn?: (
    mode: GameMode,
    wordId: string,
    playedAt: number,
  ) => void;

  private queue: WordEntry[] = [];
  private lastDrawnId: string | null = null;
  private lastTs = 0;

  private alphaPools = new Map<string, WordEntry[]>();
  private alphaQueues = new Map<string, WordEntry[]>();
  private alphaLastDrawnId = new Map<string, string>();

  reshuffleCount = 0;

  constructor(options: WordDeckSessionOptions) {
    this.mode = options.mode;
    this.allWords = [...options.words];
    this.usageMap = { ...(options.usageMap ?? {}) };
    this.rng = options.rng ?? Math.random;
    this.onWordDrawn = options.onWordDrawn;

    for (const w of this.allWords) {
      const letter = getWordLetter(w);
      if (!letter) continue;
      const pool = this.alphaPools.get(letter);
      if (pool) {
        pool.push(w);
      } else {
        this.alphaPools.set(letter, [w]);
      }
    }

    this.queue = buildLruDeck(this.allWords, this.usageMap, this.rng);
    for (const [letter, pool] of this.alphaPools.entries()) {
      this.alphaQueues.set(letter, buildLruDeck(pool, this.usageMap, this.rng));
    }
  }

  static async createFromDb(options: {
    mode: GameMode;
    selectedPackIds: string[];
    difficultyTiers: Difficulty[];
    fallbackPacks?: WordPack[];
    rng?: () => number;
    persistUsage?: boolean;
  }): Promise<WordDeckSession> {
    let packs: WordPack[] = [];
    let usageMap: Record<string, number> = {};
    try {
      packs = await getAllWordPacks(options.mode);
      usageMap = await getWordUsageMap(options.mode);
    } catch {
      packs = [];
      usageMap = {};
    }

    if (packs.length === 0 && options.fallbackPacks) {
      packs = options.fallbackPacks;
    }

    const words = filterCandidatesByPacksAndDifficulty(
      packs,
      options.selectedPackIds,
      options.difficultyTiers,
      options.mode,
    );

    const persistUsage = options.persistUsage !== false;
    return new WordDeckSession({
      mode: options.mode,
      words,
      usageMap,
      rng: options.rng,
      onWordDrawn: persistUsage
        ? (mode, wordId, ts) => {
            void markWordPlayed(mode, wordId, ts).catch(() => {});
          }
        : undefined,
    });
  }

  private nextTimestamp(): number {
    const now = Date.now();
    this.lastTs = Math.max(now, this.lastTs + 1);
    return this.lastTs;
  }

  private recordDrawn(word: WordEntry): void {
    const ts = this.nextTimestamp();
    this.usageMap[word.id] = ts;
    this.lastDrawnId = word.id;
    this.onWordDrawn?.(this.mode, word.id, ts);
  }

  drawNextWord(): DrawWordResult {
    if (this.allWords.length === 0) {
      return { word: null, reshuffled: false };
    }

    let reshuffled = false;
    if (this.queue.length === 0) {
      reshuffled = true;
      this.reshuffleCount += 1;
      const rebuilt = buildLruDeck(this.allWords, this.usageMap, this.rng);
      if (rebuilt.length > 1 && this.lastDrawnId && rebuilt[0].id === this.lastDrawnId) {
        const swapIdx = 1 + Math.floor(this.rng() * (rebuilt.length - 1));
        [rebuilt[0], rebuilt[swapIdx]] = [rebuilt[swapIdx], rebuilt[0]];
      }
      this.queue = rebuilt;
    }

    const word = this.queue.shift() ?? null;
    if (word) {
      this.recordDrawn(word);
    }
    return { word, reshuffled };
  }

  drawNextAlphaWord(letter: string): DrawAlphaWordResult {
    if (this.allWords.length === 0) {
      return { word: null, reshuffled: false, usedFallbackLetter: false };
    }

    const normalized = (letter || 'A').trim().toUpperCase().slice(0, 1);
    const pool = this.alphaPools.get(normalized);

    if (!pool || pool.length === 0) {
      const fallback = this.drawNextWord();
      return { ...fallback, usedFallbackLetter: true };
    }

    let queue = this.alphaQueues.get(normalized) ?? [];
    let reshuffled = false;

    if (queue.length === 0) {
      reshuffled = true;
      this.reshuffleCount += 1;
      const rebuilt = buildLruDeck(pool, this.usageMap, this.rng);
      const lastId = this.alphaLastDrawnId.get(normalized);
      if (rebuilt.length > 1 && lastId && rebuilt[0].id === lastId) {
        const swapIdx = 1 + Math.floor(this.rng() * (rebuilt.length - 1));
        [rebuilt[0], rebuilt[swapIdx]] = [rebuilt[swapIdx], rebuilt[0]];
      }
      queue = rebuilt;
    }

    const word = queue.shift() ?? null;
    this.alphaQueues.set(normalized, queue);
    if (word) {
      this.alphaLastDrawnId.set(normalized, word.id);
      this.recordDrawn(word);
    }
    return { word, reshuffled, usedFallbackLetter: false };
  }

  peekRemainingCount(letter?: string): number {
    if (!letter) return this.queue.length;
    const normalized = letter.trim().toUpperCase().slice(0, 1);
    return (this.alphaQueues.get(normalized) ?? []).length;
  }

  getTotalWordCount(): number {
    return this.allWords.length;
  }

  reset(): void {
    this.lastDrawnId = null;
    this.alphaLastDrawnId.clear();
    this.reshuffleCount = 0;
    this.queue = buildLruDeck(this.allWords, this.usageMap, this.rng);
    for (const [letter, pool] of this.alphaPools.entries()) {
      this.alphaQueues.set(letter, buildLruDeck(pool, this.usageMap, this.rng));
    }
  }
}
