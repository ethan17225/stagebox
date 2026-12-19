import { describe, expect, it } from 'vitest';
import {
  ALL_BUILT_IN_PACKS,
  BUILT_IN_ALPHA_PACKS,
  BUILT_IN_CHARADES_PACKS,
  DEFAULT_PACK_IDS_BY_MODE,
  getBuiltInPacksByMode,
} from '@/data';
import { ALPHABET, type Difficulty, type WordPack } from '@/types/game';

const VALID_DIFFICULTIES = new Set<Difficulty>(['EASY', 'MEDIUM', 'HARD']);

function normalizeText(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, ' ');
}

function assertValidEntries(packs: WordPack[], expectedMode: 'CHARADES' | 'ALPHA_CLUES') {
  const seenIds = new Set<string>();
  const seenTexts = new Set<string>();

  for (const pack of packs) {
    expect(pack.mode).toBe(expectedMode);
    expect(pack.isBuiltIn).toBe(true);
    expect(pack.words.length).toBeGreaterThan(0);

    const difficulties = new Set<Difficulty>();

    for (const word of pack.words) {
      expect(word.id.trim().length).toBeGreaterThan(0);
      expect(seenIds.has(word.id), `Duplicate ID found: ${word.id}`).toBe(false);
      seenIds.add(word.id);

      const normalized = normalizeText(word.text);
      expect(normalized.length).toBeGreaterThan(0);
      expect(
        /^[A-Za-z]+$/.test(word.text),
        `Word must be strictly one single English word (no spaces/hyphens/punctuation): "${word.text}" (${word.id})`,
      ).toBe(true);
      expect(
        seenTexts.has(normalized),
        `Duplicate normalized text in ${expectedMode}: "${word.text}"`,
      ).toBe(false);
      seenTexts.add(normalized);

      expect(
        typeof word.meaningVi === 'string' && word.meaningVi.trim().length > 0,
        `Missing meaningVi for "${word.text}" (${word.id})`,
      ).toBe(true);

      expect(
        VALID_DIFFICULTIES.has(word.difficulty),
        `Invalid difficulty "${word.difficulty}" for "${word.text}"`,
      ).toBe(true);
      difficulties.add(word.difficulty);

      expect(
        word.category.trim().length > 0,
        `Missing category for "${word.text}" (${word.id})`,
      ).toBe(true);
    }

    // Every built-in pack spans all three difficulty tiers
    expect(difficulties.has('EASY')).toBe(true);
    expect(difficulties.has('MEDIUM')).toBe(true);
    expect(difficulties.has('HARD')).toBe(true);
  }

  return { totalUniqueIds: seenIds.size, totalUniqueTexts: seenTexts.size };
}

describe('Built-in bilingual word banks', () => {
  it('exports expected pack indexes and helpers', () => {
    expect(ALL_BUILT_IN_PACKS).toHaveLength(10);
    expect(getBuiltInPacksByMode('CHARADES')).toBe(BUILT_IN_CHARADES_PACKS);
    expect(getBuiltInPacksByMode('ALPHA_CLUES')).toBe(BUILT_IN_ALPHA_PACKS);
    expect(DEFAULT_PACK_IDS_BY_MODE.CHARADES).toEqual([
      'charades-classics',
      'charades-actions',
      'charades-pop-culture',
      'charades-animals',
      'charades-everyday',
    ]);
    expect(DEFAULT_PACK_IDS_BY_MODE.ALPHA_CLUES).toEqual([
      'alpha-classics',
      'alpha-actions',
      'alpha-pop-culture',
      'alpha-animals',
      'alpha-everyday',
    ]);
  });

  it('has 5 valid themed Charades packs with >= 320 unique bilingual entries', () => {
    expect(BUILT_IN_CHARADES_PACKS).toHaveLength(5);

    const { totalUniqueIds, totalUniqueTexts } = assertValidEntries(
      BUILT_IN_CHARADES_PACKS,
      'CHARADES',
    );
    expect(totalUniqueIds).toBeGreaterThanOrEqual(320);
    expect(totalUniqueTexts).toBeGreaterThanOrEqual(320);

    const expectedThemes = ['Classics', 'Actions', 'Pop Culture', 'Animals', 'Everyday'];
    expect(BUILT_IN_CHARADES_PACKS.map((p) => p.name)).toEqual(expectedThemes);
  });

  it('has 5 valid themed Alpha packs with >= 18 unique entries for every letter A–Z', () => {
    expect(BUILT_IN_ALPHA_PACKS).toHaveLength(5);

    const { totalUniqueIds, totalUniqueTexts } = assertValidEntries(
      BUILT_IN_ALPHA_PACKS,
      'ALPHA_CLUES',
    );
    expect(totalUniqueIds).toBeGreaterThanOrEqual(26 * 18);
    expect(totalUniqueTexts).toBeGreaterThanOrEqual(26 * 18);

    const expectedThemes = ['Classics', 'Actions', 'Pop Culture', 'Animals', 'Everyday'];
    expect(BUILT_IN_ALPHA_PACKS.map((p) => p.name)).toEqual(expectedThemes);

    const letterCounts: Record<string, number> = Object.fromEntries(
      ALPHABET.map((letter) => [letter, 0]),
    );

    for (const pack of BUILT_IN_ALPHA_PACKS) {
      for (const word of pack.words) {
        expect(word.letter, `Missing letter on "${word.text}"`).toBeDefined();
        expect(ALPHABET).toContain(word.letter);
        expect(
          word.text.toLowerCase().startsWith('the '),
          `Alpha entry must not lead with "The ": "${word.text}"`,
        ).toBe(false);
        expect(
          word.letter,
          `Letter mismatch on "${word.text}": got ${word.letter}`,
        ).toBe(word.text[0].toUpperCase());
        expect(word.category).toBe(pack.name);
        letterCounts[word.letter!] += 1;
      }
    }

    for (const letter of ALPHABET) {
      expect(
        letterCounts[letter],
        `Letter ${letter} has only ${letterCounts[letter]} words (need >= 18)`,
      ).toBeGreaterThanOrEqual(18);
    }
  });

  it('has zero duplicate IDs across all combined built-in packs', () => {
    const allIds = ALL_BUILT_IN_PACKS.flatMap((pack) => pack.words.map((w) => w.id));
    expect(new Set(allIds).size).toBe(allIds.length);
  });
});
