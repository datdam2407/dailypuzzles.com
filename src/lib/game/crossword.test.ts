import { describe, expect, it } from 'vitest';
import {
  bounds,
  computeClueNumbers,
  isFullyCheckedGrid,
  validateCrosswordPuzzle,
  normalizeAnswer,
  dailyIndex,
  prepareCrossword,
  initialPosition,
  progress,
  selectSquare,
  toggleDirection,
  entryAt,
  jumpClue,
  erase,
  arrow,
  reveal,
  typeLetters,
  canResume,
  type CrosswordPuzzle,
} from './crossword';
import { crosswordPacks, getCrosswordPack } from './crossword-packs';

const puzzles = Object.values(crosswordPacks).flat();
it('has all seven style pairs, distinct IDs and original grids', () => {
  expect(Object.keys(crosswordPacks).sort()).toEqual(Object.keys(bounds).sort());
  expect(new Set(puzzles.map((p) => p.id)).size).toBe(puzzles.length);
  expect(new Set(puzzles.map((p) => p.grid.join('/'))).size).toBe(puzzles.length);
  for (const slug of Object.keys(bounds))
    for (const locale of ['en', 'vi'] as const) {
      const editions = getCrosswordPack(slug, locale);
      expect([2, 3]).toContain(editions.length);
      expect(new Set(editions.map((p) => p.title)).size).toBe(editions.length);
      editions.forEach((p, i) => expect(p.id).toBe(`${slug}-${i + 1}-${locale}`));
    }
  expect(() => getCrosswordPack('unlisted', 'en')).toThrow();
});
for (const puzzle of puzzles) {
  describe(puzzle.id, () => {
    const p = prepareCrossword(puzzle);
    it('has complete, nonempty clues that agree with every actual run, start and intersection', () => {
      const validation = validateCrosswordPuzzle(puzzle);
      expect(validation.errors).toEqual([]);
      expect(validation.valid).toBe(true);
      const [min, max] = bounds[p.style];
      for (const n of [p.width, p.height]) {
        expect(n).toBeGreaterThanOrEqual(min);
        expect(n).toBeLessThanOrEqual(max);
      }
      expect(p.grid.every((row) => /[A-Z]/.test(row))).toBe(true);
      expect(p.grid[0].split('').every((_, i) => p.grid.some((row) => row[i] !== '#'))).toBe(true);
      expect(new Set(p.entries.map((e) => e.answer)).size).toBe(p.entries.length);
      // Independent row/column run extraction, with row-major shared numbering.
      const runs: Array<{ start: number; answer: string; direction: string }> = [];
      for (const down of [false, true]) {
        const lines = down
          ? Array.from({ length: p.width }, (_, c) => p.grid.map((row) => row[c]).join(''))
          : p.grid;
        lines.forEach((line, i) => {
          for (const match of line.matchAll(/[A-Z]{2,}/g))
            runs.push({
              start: down ? match.index * p.width + i : i * p.width + match.index,
              answer: match[0],
              direction: down ? 'down' : 'across',
            });
        });
      }
      const numbering = [...new Set(runs.map((r) => r.start))].sort((a, b) => a - b);
      expect(runs.length).toBe(p.entries.length);
      for (const run of runs) {
        const entry = p.entries.find((e) => e.direction === run.direction && e.cells[0] === run.start)!;
        expect(entry.number).toBe(numbering.indexOf(run.start) + 1);
        expect(entry.answer).toBe(run.answer);
        expect(entry.clue.trim()).not.toBe('');
        expect(normalizeAnswer(entry.displayAnswer ?? entry.answer)).toBe(entry.answer);
        if (p.style === 'cryptic') expect(entry.explanation?.trim().length).toBeGreaterThan(18);
      }
      p.solution.forEach((cell, i) => {
        const entries = p.crossings[i];
        if (!cell) expect(entries).toHaveLength(0);
        else {
          expect(entries.length).toBeGreaterThan(0);
          if (p.style === 'american') expect(entries).toHaveLength(2);
          for (const e of entries) expect(e.answer[e.cells.indexOf(i)]).toBe(cell);
        }
      });
      if (p.style === 'american') expect(isFullyCheckedGrid(p.grid)).toBe(true);
    });
    it('can be solved by typing one square at a time and by revealing whole words', () => {
      let state = initialPosition(p);
      expect(canResume(p, state)).toBe(true);
      for (let step = 0; step < p.solution.length * 3 && !progress(p, state.cells).complete; step++) {
        state = typeLetters(p, state, p.solution[state.cursor].toLowerCase());
      }
      expect(state.cells).toEqual(p.solution);
      expect(canResume(p, state)).toBe(false);
      state = initialPosition(p);
      for (const entry of p.entries)
        state = reveal(p, selectSquare(p, state, entry.cells[0], entry.direction), true);
      expect(progress(p, state.cells).complete).toBe(true);
    });
  });
}
const fixture: CrosswordPuzzle = {
  id: 'fixture',
  style: 'quick',
  locale: 'en',
  title: 'Fixture',
  grid: ['ABC', 'D##', 'EFG'],
  width: 3,
  height: 3,
  clues: [
    { row: 0, col: 0, direction: 'across', number: 1, answer: 'ABC', clue: 'First letters' },
    { row: 2, col: 0, direction: 'across', number: 2, answer: 'EFG', clue: 'After D' },
    { row: 0, col: 0, direction: 'down', number: 1, answer: 'ADE', clue: 'A cold drink ending' },
  ],
};
it('numbers shared starts once, skips blocks and does not mistake isolated letters for starts', () => {
  expect([...computeClueNumbers(fixture.grid)]).toEqual([
    ['0,0', 1],
    ['2,0', 2],
  ]);
  expect(validateCrosswordPuzzle(fixture)).toEqual({ valid: true, errors: [] });
  for (const invalid of [[], ['###'], ['A##'], ['AB', 'B'], ['ABC', 'D##', 'EFG']])
    expect(isFullyCheckedGrid(invalid)).toBe(false);
  expect(isFullyCheckedGrid(['ABC', 'DEF'])).toBe(true);
});
it('rejects each broken invariant with structured diagnostics', () => {
  const [a, ...others] = fixture.clues;
  const fail = (changes: Partial<CrosswordPuzzle>, code: string) => {
    const result = validateCrosswordPuzzle({ ...fixture, ...changes });
    expect(result.valid).toBe(false);
    expect(result.errors.map((e) => e.code)).toContain(code);
  };
  fail({ grid: ['A', 'BB'] }, 'shape');
  fail({ grid: ['ABC', 'D#Q', 'EF#'] }, 'orphan');
  fail({ grid: ['ABC', '###', 'EFG'] }, 'disconnected');
  fail({ style: 'american' }, 'unchecked');
  fail({ style: 'cryptic' }, 'explanation');
  fail({ clues: others }, 'missing');
  fail({ clues: [a, ...fixture.clues] }, 'duplicate');
  for (const [patch, code] of [
    [{ number: 3 }, 'number'],
    [{ col: 1 }, 'start'],
    [{ clue: ' ' }, 'empty'],
    [{ answer: 'ABD' }, 'answer'],
    [{ answer: 'AB' }, 'answer'],
    [{ displayAnswer: 'BAT' }, 'display'],
  ] as const)
    fail({ clues: [{ ...a, ...patch }, ...others] }, code);
});
it('confines typing to the selected entry and moves across blocks without wrapping', () => {
  const p = prepareCrossword(fixture);
  const start = initialPosition(p);
  const down = toggleDirection(p, start);
  expect(entryAt(p, down.cursor, down.direction).answer).toBe('ADE');
  expect(jumpClue(p, start, -1)).toEqual(down);
  expect(arrow(p, selectSquare(p, start, 2), 'ArrowRight').cursor).toBe(2);
  expect(arrow(p, selectSquare(p, start, 2), 'ArrowDown').cursor).toBe(8);
  const entered = typeLetters(p, start, 'ábcdef');
  expect(entered.cells.join('')).toBe('ABC');
  expect(start.cells.join('')).toBe('');
  expect(typeLetters(p, start, '123')).toBe(start);
  const partial = typeLetters(p, start, 'a');
  expect(erase(p, partial)).toEqual(start);
  expect(reveal(p, start, false).cells.join('')).toBe('A');
  expect(canResume(p, { ...start, cursor: 4 })).toBe(false);
});
it('chooses the same daily edition across locales and changes weekly only on Monday', () => {
  expect(dailyIndex('quick', '2026-12-28', 2)).toBe(0);
  expect(dailyIndex('quick', '2026-12-29', 2)).toBe(1);
  expect(dailyIndex('weekly-challenge', '2027-01-03', 2)).toBe(0);
  expect(dailyIndex('weekly-challenge', '2027-01-04', 2)).toBe(1);
  expect(dailyIndex('weekly-challenge', '2026-12-27', 2)).toBe(1);
});

it('commits bulk Vietnamese input to just the active word and leaves the next entry untouched', () => {
  const p = prepareCrossword(getCrosswordPack('weekly-challenge', 'vi')[0]);
  const entry = p.entries.find((e) => e.answer === 'THUDO')!;
  const start = selectSquare(p, initialPosition(p), entry.cells[0], entry.direction);
  const next = typeLetters(p, start, 'Thủ đô');
  expect(next.cells.filter(Boolean).join('')).toBe('THUDO');
  expect(next.cells.filter(Boolean)).toHaveLength(5);
  expect(next.cells[next.cursor]).toBe('');
  expect(entryAt(p, next.cursor, next.direction)).not.toBe(entry);
});
