import { describe, expect, it } from 'vitest';
import {
  checkGrid,
  codeSeed,
  createNumberGrid,
  moveNumberCursor,
  nextNumber,
  placeLetter,
  restoreNumberGrid,
  revealLetter,
  wordPatterns,
} from './code-cracker';
import type { PuzzleSave } from './storage';

const words = {
  en: [
    ['FARM DEER ROW SUNFLOWER WIN CAKE', 'FOREST WINDOW BALLOON TOWER RIVERSIDE'],
    ['PUBLISH LILAC CHOCOLATE TREE EYE', 'JACKET PILLOW BALCONY LEATHER CHEESE'],
    ['PIN SAD AIR JELLYFISH EMOTION EARTH', 'BANJO PARALLEL KEYHOLE SUSHI DOLPHIN'],
  ],
  vi: [
    ['THIT HOC CAO BANHCHUNG OTO SAN', 'HOABINH CHONG DAICUONG CAUVONG TRONG'],
    ['BUT CHO TAO THUNGLUNG THO BANAN', 'MATTROI CHUOT DONGHO THUVIEN TRONGTAI'],
    ['BIEN ANH KHUNGCANH MAI OAI DUONG', 'BANHKEM MUOI CAYGAO HOAHONG BANHMI'],
  ],
};

for (const locale of ['en', 'vi'] as const) {
  describe(`${locale} numbered crosswords`, () => {
    it('contains only the three authored templates with all runs and crossings intact', () => {
      const seen = new Set<number>();
      for (let seed = 0; seed < 60; seed++) {
        const p = createNumberGrid(locale, seed);
        const { solution, size } = p;
        seen.add(p.template);
        expect(size).toBe(9);
        expect(solution).toHaveLength(size * size);
        const lines = (down: boolean) =>
          Array.from({ length: size }, (_, i) =>
            Array.from(
              { length: size },
              (_, j) => solution[down ? j * size + i : i * size + j] || '#',
            ).join(''),
          )
            .flatMap((line) => line.match(/[A-Z]{2,}/g) ?? [])
            .join(' ');
        expect([lines(false), lines(true)]).toEqual(words[locale][p.template]);
        const connected = new Set([solution.findIndex(Boolean)]);
        for (const cell of connected) {
          for (const key of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']) {
            const next = moveNumberCursor(p, cell, key);
            if ([1, size].includes(Math.abs(cell - next))) connected.add(next);
          }
        }
        expect(connected.size).toBe(solution.filter(Boolean).length);
      }
      expect(seen.size).toBe(3);
    });
    it('gives each distinct letter exactly one consecutive number and shows three starters everywhere', () => {
      const p = createNumberGrid(locale, 7462);
      const letters = new Set(p.solution.filter(Boolean));
      expect([...new Set(p.numbers)].sort((a, b) => a - b)).toEqual(
        Array.from({ length: letters.size + 1 }, (_, i) => i),
      );
      expect(new Set(p.initial.filter(Boolean)).size).toBe(3);
      p.numbers.forEach((n, i) => {
        expect(p.solution[i]).toBe(p.solution[p.numbers.indexOf(n)]);
        expect(p.initial[i]).toBe(p.initial[p.numbers.indexOf(n)]);
        if (p.initial[i]) expect(p.initial[i]).toBe(p.solution[i]);
      });
    });
    it('fills, checks, erases and reveals whole groups while protecting given letters', () => {
      const p = createNumberGrid(locale, 19);
      const i = p.initial.findIndex(Boolean);
      expect(placeLetter(p, p.initial, i, '')).toBe(p.initial);
      const a = p.cursor,
        b = nextNumber(p, p.initial, a);
      expect(p.numbers[a]).not.toBe(p.numbers[b]);
      const wrong = placeLetter(p, p.initial, a, p.solution[b]);
      expect(checkGrid(p, wrong).wrong).toEqual([p.numbers[a]]);
      expect(placeLetter(p, wrong, b, p.solution[b])).toBe(wrong);
      expect(placeLetter(p, wrong, a, '')).toEqual(p.initial);
      const fixed = revealLetter(p, wrong, b);
      expect(fixed[a]).toBe('');
      expect(fixed[b]).toBe(p.solution[b]);
      expect(checkGrid(p, fixed).wrong).toHaveLength(0);
      expect(wordPatterns(p, fixed, b).length).toBeGreaterThan(0);
      let cells = [...p.initial];
      for (let i = 0; i < p.solution.length; i++) cells = revealLetter(p, cells, i);
      expect(cells).toEqual(p.solution);
      expect(checkGrid(p, cells).complete).toBe(true);
    });
  });
}

it('derives replayable local dates and restores a consistent partial board only', () => {
  const date = '2026-12-28';
  const seed = codeSeed('daily', date);
  expect(seed).toBe(codeSeed('daily', date));
  expect(seed).not.toBe(codeSeed('daily', '2026-12-29'));
  const p = createNumberGrid('vi', seed);
  const cells = revealLetter(p, p.initial, p.cursor);
  const save: PuzzleSave = { kind: 'code-cracker', mode: 'daily', seed, date, cells, cursor: p.cursor };
  expect(restoreNumberGrid('vi', save)).toEqual(p);
  expect(restoreNumberGrid('vi', { ...save, mode: 'unlimited' })).toEqual(p);
  const starter = p.initial.findIndex(Boolean);
  const block = p.solution.indexOf('');
  const other = nextNumber(p, cells, p.cursor);
  for (const invalid of [
    { ...save, seed: seed + 1 },
    { ...save, seed: -1, mode: 'unlimited' as const },
    { ...save, date: '2026-02-30' },
    { ...save, cursor: block },
    { ...save, cells: cells.slice(1) },
    { ...save, cells: p.solution },
    { ...save, cells: cells.with(block, 'K') },
    { ...save, cells: cells.with(starter, '') },
    { ...save, cells: cells.with(other, cells[starter]) },
    { ...save, cells: cells.with(other, 'Á') },
  ])
    expect(restoreNumberGrid('vi', invalid)).toBeNull();
});

it('folds Vietnamese keys, keeps blocks inert and rejects contradictory repeat assignments', () => {
  const p = createNumberGrid('vi', 114);
  const i = p.cursor;
  expect(placeLetter(p, p.initial, i, 'đ')).toEqual(placeLetter(p, p.initial, i, 'D'));
  expect(placeLetter(p, p.initial, i, 'BÀN')).toBe(p.initial);
  expect(placeLetter(p, p.initial, p.solution.indexOf(''), 'A')).toBe(p.initial);
  const repeat = p.numbers.findIndex((n, j) => n && !p.initial[j] && p.numbers.lastIndexOf(n) !== j);
  const partial = p.initial.with(repeat, p.solution[repeat]);
  expect(
    restoreNumberGrid('vi', {
      kind: 'code-cracker',
      date: '2026-12-28',
      mode: 'unlimited',
      seed: p.seed,
      cells: partial,
      cursor: i,
    }),
  ).toBeNull();
});
