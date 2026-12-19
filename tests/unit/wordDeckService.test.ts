import { beforeEach, describe, expect, it } from 'vitest';
import {
  db,
  deleteCustomPack,
  exportPacksJson,
  getAllWordPacks,
  importPacksJson,
  parseBulkWordLines,
  saveCustomPack,
  syncBuiltInPacks,
} from '@/persistence/db';
import {
  WordDeckSession,
  buildLruDeck,
  filterCandidatesByPacksAndDifficulty,
  getAlphaSequence,
  getNextAlphaLetter,
} from '@/persistence/wordDeckService';
import type { WordEntry, WordPack } from '@/types/game';

function makeWord(
  id: string,
  text: string,
  difficulty: WordEntry['difficulty'] = 'EASY',
  letter?: string,
): WordEntry {
  return {
    id,
    text,
    category: 'Test',
    difficulty,
    letter: letter ?? text[0].toUpperCase(),
  };
}

describe('Alpha helpers', () => {
  it('computes forward and wrap-around sequences', () => {
    expect(getAlphaSequence('A', 'E')).toEqual(['A', 'B', 'C', 'D', 'E']);
    expect(getAlphaSequence('Y', 'B')).toEqual(['Y', 'Z', 'A', 'B']);
    expect(getAlphaSequence('M', 'M')).toEqual(['M']);
  });

  it('advances letters and detects wrap-around accurately', () => {
    expect(getNextAlphaLetter('A', 'A', 'D', true)).toEqual({
      nextLetter: 'B',
      wrapped: false,
    });
    expect(getNextAlphaLetter('D', 'A', 'D', true)).toEqual({
      nextLetter: 'A',
      wrapped: true,
    });
    expect(getNextAlphaLetter('D', 'A', 'D', false)).toEqual({
      nextLetter: 'D',
      wrapped: false,
    });
  });
});

describe('LRU WordDeckSession', () => {
  it('serves never-played words before older timestamps and reshuffles on exhaustion', () => {
    const words = [
      makeWord('w1', 'Apple'),
      makeWord('w2', 'Banana'),
      makeWord('w3', 'Cherry'),
    ];
    const usage = { w1: 200, w2: 100 }; // w3 never played, then w2, then w1

    const ordered = buildLruDeck(words, usage, () => 0.42);
    expect(ordered.map((w) => w.id)).toEqual(['w3', 'w2', 'w1']);

    const session = new WordDeckSession({
      mode: 'CHARADES',
      words,
      usageMap: usage,
      rng: () => 0.42,
    });

    const first = session.drawNextWord();
    const second = session.drawNextWord();
    const third = session.drawNextWord();
    expect(first.word?.id).toBe('w3');
    expect(second.word?.id).toBe('w2');
    expect(third.word?.id).toBe('w1');
    expect(first.reshuffled).toBe(false);
    expect(second.reshuffled).toBe(false);
    expect(third.reshuffled).toBe(false);

    // 4th draw exhausts deck and auto-reshuffles without immediate repeat of w1
    const fourth = session.drawNextWord();
    expect(fourth.reshuffled).toBe(true);
    expect(fourth.word?.id).not.toBe('w1');
    expect(session.reshuffleCount).toBe(1);
  });

  it('draws per-letter alpha words, reshuffles exhausted letters, and falls back safely', () => {
    const words = [
      makeWord('a1', 'Anchor', 'EASY', 'A'),
      makeWord('a2', 'Atlas', 'EASY', 'A'),
      makeWord('b1', 'Bridge', 'EASY', 'B'),
    ];
    const session = new WordDeckSession({
      mode: 'ALPHA_CLUES',
      words,
      rng: () => 0.1,
    });

    const drawA1 = session.drawNextAlphaWord('A');
    const drawA2 = session.drawNextAlphaWord('A');
    expect(new Set([drawA1.word?.id, drawA2.word?.id])).toEqual(new Set(['a1', 'a2']));
    expect(drawA1.usedFallbackLetter).toBe(false);

    // Exhausted A pool reshuffles automatically
    const drawA3 = session.drawNextAlphaWord('A');
    expect(drawA3.reshuffled).toBe(true);
    expect(['a1', 'a2']).toContain(drawA3.word?.id);
    expect(drawA3.word?.id).not.toBe(drawA2.word?.id);

    // Missing letter Z falls back gracefully instead of crashing
    const drawZ = session.drawNextAlphaWord('Z');
    expect(drawZ.word).not.toBeNull();
    expect(drawZ.usedFallbackLetter).toBe(true);
  });

  it('gracefully falls back when difficulty filter or pack selection matches 0 words', () => {
    const packs: WordPack[] = [
      {
        id: 'p1',
        name: 'Pack 1',
        mode: 'CHARADES',
        isBuiltIn: true,
        updatedAt: 1,
        words: [makeWord('e1', 'Elephant', 'EASY')],
      },
    ];
    const fromEmptyDifficulty = filterCandidatesByPacksAndDifficulty(
      packs,
      ['p1'],
      ['HARD'],
      'CHARADES',
    );
    expect(fromEmptyDifficulty.map((w) => w.id)).toEqual(['e1']);

    const fromEmptySelected = filterCandidatesByPacksAndDifficulty(
      packs,
      [],
      ['EASY'],
      'CHARADES',
    );
    expect(fromEmptySelected.map((w) => w.id)).toEqual(['e1']);
  });
});

describe('Dexie db & parseBulkWordLines', () => {
  beforeEach(async () => {
    await db.wordPacks.clear();
    await db.wordUsage.clear();
    await db.matchHistory.clear();
  });

  it('parses pipe-delimited Vietnamese meanings, plain English lines, deduplicates, and detects letters', () => {
    const raw = `
      # Comment line
      Astronaut | Phi hành gia
      Bicycle
      astronaut | Phi hành gia
      Coffee |
      Zebra | Ngựa vằn
      
    `;
    const parsed = parseBulkWordLines(raw, {
      mode: 'ALPHA_CLUES',
      category: 'Class A',
      difficulty: 'HARD',
    });

    expect(parsed).toHaveLength(4);
    expect(parsed[0]).toMatchObject({
      text: 'Astronaut',
      meaningVi: 'Phi hành gia',
      category: 'Class A',
      difficulty: 'HARD',
      letter: 'A',
    });
    expect(parsed[1]).toMatchObject({
      text: 'Bicycle',
      meaningVi: undefined,
      letter: 'B',
    });
    expect(parsed[2]).toMatchObject({
      text: 'Coffee',
      meaningVi: undefined,
      letter: 'C',
    });
    expect(parsed[3]).toMatchObject({
      text: 'Zebra',
      meaningVi: 'Ngựa vằn',
      letter: 'Z',
    });
  });

  it('protects built-in packs and supports custom pack export/import', async () => {
    await syncBuiltInPacks([
      {
        id: 'built-in-1',
        name: 'Starter',
        mode: 'CHARADES',
        isBuiltIn: true,
        updatedAt: 100,
        words: [makeWord('s1', 'Shark')],
      },
    ]);

    const deletedBuiltIn = await deleteCustomPack('built-in-1');
    expect(deletedBuiltIn).toBe(false);

    const custom = await saveCustomPack({
      id: 'custom-1',
      name: 'My Party Pack',
      mode: 'BOTH',
      words: [
        {
          id: 'c1',
          text: 'Lantern',
          meaningVi: 'Đèn lồng',
          category: 'Party',
          difficulty: 'EASY',
          letter: 'L',
        },
      ],
    });
    expect(custom.isBuiltIn).toBe(false);

    const json = await exportPacksJson(['custom-1']);
    expect(await deleteCustomPack('custom-1')).toBe(true);

    const res = await importPacksJson(json);
    expect(res.imported).toBe(1);
    expect(res.errors).toEqual([]);

    const all = await getAllWordPacks('ALPHA_CLUES');
    expect(all.map((p) => p.id)).toContain('custom-1');
  });
});
