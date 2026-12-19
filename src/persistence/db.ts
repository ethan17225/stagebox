import Dexie, { type Table } from 'dexie';
import type {
  Difficulty,
  GameMode,
  MatchHistoryRecord,
  WordEntry,
  WordPack,
} from '@/types/game';

export interface WordUsageRecord {
  mode: GameMode;
  wordId: string;
  lastPlayedAt: number;
  timesPlayed: number;
}

class StageboxDB extends Dexie {
  wordPacks!: Table<WordPack, string>;
  wordUsage!: Table<WordUsageRecord, [GameMode, string]>;
  matchHistory!: Table<MatchHistoryRecord, number>;

  constructor() {
    super('stagebox_db');
    this.version(1).stores({
      wordPacks: 'id, mode, isBuiltIn, updatedAt',
      wordUsage: '[mode+wordId], mode, lastPlayedAt',
      matchHistory: '++id, playedAt, mode',
    });
  }
}

export const db = new StageboxDB();

let builtInSyncPromise: Promise<void> | null = null;

export async function syncBuiltInPacks(packs: WordPack[]): Promise<void> {
  if (packs.length === 0) return;
  const now = Date.now();
  const normalized = packs.map((p) => ({
    ...p,
    isBuiltIn: true,
    updatedAt: p.updatedAt || now,
  }));
  const run = db.wordPacks.bulkPut(normalized).then(() => undefined);
  builtInSyncPromise = run;
  try {
    await run;
  } finally {
    if (builtInSyncPromise === run) {
      builtInSyncPromise = null;
    }
  }
}

export async function getAllWordPacks(mode?: GameMode): Promise<WordPack[]> {
  if (builtInSyncPromise) {
    await builtInSyncPromise;
  }
  const all = await db.wordPacks.toArray();
  const filtered = mode
    ? all.filter((p) => p.mode === mode || p.mode === 'BOTH')
    : all;
  return filtered.sort((a, b) => {
    if (a.isBuiltIn !== b.isBuiltIn) return a.isBuiltIn ? -1 : 1;
    return b.updatedAt - a.updatedAt;
  });
}

export async function getWordPackById(id: string): Promise<WordPack | undefined> {
  if (builtInSyncPromise) {
    await builtInSyncPromise;
  }
  return db.wordPacks.get(id);
}

export async function saveCustomPack(
  pack: Omit<WordPack, 'isBuiltIn' | 'updatedAt'> & { updatedAt?: number },
): Promise<WordPack> {
  const record: WordPack = {
    ...pack,
    isBuiltIn: false,
    updatedAt: pack.updatedAt ?? Date.now(),
  };
  await db.wordPacks.put(record);
  return record;
}

export async function deleteCustomPack(id: string): Promise<boolean> {
  const existing = await db.wordPacks.get(id);
  if (!existing || existing.isBuiltIn) {
    return false;
  }
  await db.wordPacks.delete(id);
  return true;
}

export async function getWordUsageForMode(mode: GameMode): Promise<WordUsageRecord[]> {
  return db.wordUsage.where('mode').equals(mode).toArray();
}

export async function getWordUsageMap(mode: GameMode): Promise<Record<string, number>> {
  const records = await getWordUsageForMode(mode);
  const map: Record<string, number> = {};
  for (const r of records) {
    map[r.wordId] = r.lastPlayedAt;
  }
  return map;
}

export async function markWordPlayed(
  mode: GameMode,
  wordId: string,
  playedAt = Date.now(),
): Promise<void> {
  const existing = await db.wordUsage.get([mode, wordId]);
  await db.wordUsage.put({
    mode,
    wordId,
    lastPlayedAt: playedAt,
    timesPlayed: (existing?.timesPlayed ?? 0) + 1,
  });
}

export async function resetWordUsage(mode?: GameMode): Promise<void> {
  if (mode) {
    await db.wordUsage.where('mode').equals(mode).delete();
  } else {
    await db.wordUsage.clear();
  }
}

function hashText(input: string): string {
  let hash = 5381;
  for (let i = 0; i < input.length; i += 1) {
    hash = ((hash << 5) + hash + input.charCodeAt(i)) >>> 0;
  }
  return hash.toString(36);
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24);
}

function detectLeadingLetter(text: string): string | undefined {
  const match = text.match(/[A-Za-z]/);
  return match ? match[0].toUpperCase() : undefined;
}

export interface ParseBulkWordOptions {
  mode: GameMode | 'BOTH';
  category?: string;
  difficulty?: Difficulty;
  packPrefix?: string;
}

export function parseBulkWordLines(
  raw: string,
  options: ParseBulkWordOptions,
): WordEntry[] {
  const category = options.category?.trim() || 'Custom';
  const difficulty: Difficulty = options.difficulty ?? 'MEDIUM';
  const modeTag = options.mode.toLowerCase();
  const prefix = options.packPrefix ? slugify(options.packPrefix) : `custom-${modeTag}`;

  const seen = new Map<string, WordEntry>();
  const lines = raw.split(/\r?\n/);

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;

    const pipeIndex = line.indexOf('|');
    let text: string;
    let meaningVi: string | undefined;

    if (pipeIndex >= 0) {
      text = line.slice(0, pipeIndex).trim();
      const rawMeaning = line.slice(pipeIndex + 1).trim();
      meaningVi = rawMeaning.length > 0 ? rawMeaning : undefined;
    } else {
      text = line;
      meaningVi = undefined;
    }

    if (!text) continue;

    const dedupeKey = text.toLowerCase().replace(/\s+/g, ' ');
    const existing = seen.get(dedupeKey);
    if (existing) {
      if (!existing.meaningVi && meaningVi) {
        existing.meaningVi = meaningVi;
      }
      continue;
    }

    const letter = detectLeadingLetter(text);
    const slug = slugify(text) || 'word';
    const id = `${prefix}-${slug}-${hashText(dedupeKey)}`;

    seen.set(dedupeKey, {
      id,
      text,
      meaningVi,
      category,
      difficulty,
      letter,
    });
  }

  return Array.from(seen.values());
}

export interface PackExportEnvelope {
  format: 'stagebox-packs';
  version: 1;
  exportedAt: number;
  packs: WordPack[];
}

export async function exportPacksJson(packIds?: string[]): Promise<string> {
  const all = await getAllWordPacks();
  const packs =
    packIds && packIds.length > 0
      ? all.filter((p) => packIds.includes(p.id))
      : all.filter((p) => !p.isBuiltIn);
  const envelope: PackExportEnvelope = {
    format: 'stagebox-packs',
    version: 1,
    exportedAt: Date.now(),
    packs,
  };
  return JSON.stringify(envelope, null, 2);
}

export interface ImportPacksResult {
  imported: number;
  skipped: number;
  packs: WordPack[];
  errors: string[];
}

function isValidMode(value: unknown): value is GameMode | 'BOTH' {
  return value === 'CHARADES' || value === 'ALPHA_CLUES' || value === 'BOTH';
}

function isValidDifficulty(value: unknown): value is Difficulty {
  return value === 'EASY' || value === 'MEDIUM' || value === 'HARD';
}

export async function importPacksJson(json: string): Promise<ImportPacksResult> {
  const errors: string[] = [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return { imported: 0, skipped: 0, packs: [], errors: ['Invalid JSON syntax'] };
  }

  let rawPacks: unknown[];
  if (Array.isArray(parsed)) {
    rawPacks = parsed;
  } else if (parsed && typeof parsed === 'object') {
    const obj = parsed as Record<string, unknown>;
    if (Array.isArray(obj.packs)) {
      rawPacks = obj.packs;
    } else if (typeof obj.name === 'string' && Array.isArray(obj.words)) {
      rawPacks = [obj];
    } else {
      return {
        imported: 0,
        skipped: 0,
        packs: [],
        errors: ['JSON does not contain a valid packs array'],
      };
    }
  } else {
    return {
      imported: 0,
      skipped: 0,
      packs: [],
      errors: ['Unexpected JSON payload'],
    };
  }

  const importedPacks: WordPack[] = [];
  let skipped = 0;

  for (let i = 0; i < rawPacks.length; i += 1) {
    const item = rawPacks[i];
    if (!item || typeof item !== 'object') {
      skipped += 1;
      errors.push(`Pack at index ${i} is not an object`);
      continue;
    }
    const obj = item as Record<string, unknown>;
    const name = typeof obj.name === 'string' ? obj.name.trim() : '';
    const mode: GameMode | 'BOTH' = isValidMode(obj.mode) ? obj.mode : 'BOTH';
    if (!name || !Array.isArray(obj.words)) {
      skipped += 1;
      errors.push(`Pack at index ${i} is missing name or words array`);
      continue;
    }

    const baseId =
      typeof obj.id === 'string' && obj.id.trim().length > 0
        ? obj.id.trim()
        : `custom-${slugify(name)}-${hashText(name + Date.now())}`;
    const existing = await db.wordPacks.get(baseId);
    const id =
      existing?.isBuiltIn
        ? `custom-${baseId}-${hashText(String(Date.now() + i))}`
        : baseId;

    const words: WordEntry[] = [];
    const seenTexts = new Set<string>();
    for (let j = 0; j < obj.words.length; j += 1) {
      const w = obj.words[j];
      if (!w || typeof w !== 'object') continue;
      const wObj = w as Record<string, unknown>;
      const text = typeof wObj.text === 'string' ? wObj.text.trim() : '';
      if (!text) continue;
      const key = text.toLowerCase();
      if (seenTexts.has(key)) continue;
      seenTexts.add(key);

      const letter =
        typeof wObj.letter === 'string' && /^[A-Za-z]$/.test(wObj.letter)
          ? wObj.letter.toUpperCase()
          : detectLeadingLetter(text);

      words.push({
        id:
          typeof wObj.id === 'string' && wObj.id.trim().length > 0
            ? wObj.id.trim()
            : `${id}-${slugify(text) || j}-${hashText(key)}`,
        text,
        meaningVi:
          typeof wObj.meaningVi === 'string' && wObj.meaningVi.trim().length > 0
            ? wObj.meaningVi.trim()
            : undefined,
        category:
          typeof wObj.category === 'string' && wObj.category.trim().length > 0
            ? wObj.category.trim()
            : 'Custom',
        difficulty: isValidDifficulty(wObj.difficulty) ? wObj.difficulty : 'MEDIUM',
        letter,
      });
    }

    if (words.length === 0) {
      skipped += 1;
      errors.push(`Pack "${name}" has no valid words`);
      continue;
    }

    const saved = await saveCustomPack({
      id,
      name,
      description: typeof obj.description === 'string' ? obj.description : undefined,
      mode,
      words,
    });
    importedPacks.push(saved);
  }

  return {
    imported: importedPacks.length,
    skipped,
    packs: importedPacks,
    errors,
  };
}

export async function saveMatchHistory(
  record: Omit<MatchHistoryRecord, 'id'>,
): Promise<number> {
  return db.matchHistory.add(record as MatchHistoryRecord);
}

export async function getMatchHistory(limit = 50): Promise<MatchHistoryRecord[]> {
  return db.matchHistory
    .orderBy('playedAt')
    .reverse()
    .limit(limit)
    .toArray();
}

export async function clearMatchHistory(): Promise<void> {
  await db.matchHistory.clear();
}
