import { describe, expect, it } from 'vitest';
import { cageCombinations, createKillerSudoku, killerSolved } from './killer-sudoku';
import { getDailySeed } from './prng';
import { createSudoku } from './sudoku';

const grid = Array.from({ length: 81 }, (_, i) => i);
const daily = getDailySeed('2026-12-28', 'killer-sudoku');
const add = (a: number, b: number) => a + b;

function connected(cells: number[]) {
  const found = new Set([cells[0]]);
  for (const i of found) {
    for (const j of cells) {
      const dy = Math.abs(Math.floor(i / 9) - Math.floor(j / 9));
      const dx = Math.abs((i % 9) - (j % 9));
      if (dx + dy === 1) found.add(j);
    }
  }
  return found.size === cells.length;
}

function permutations(values: number[]): string[] {
  if (!values.length) return [''];
  return values.flatMap((d) => permutations(values.filter((v) => v !== d)).map((tail) => `${d}${tail}`));
}

// Independent reconstruction from the visible clues. Keep all permutations
// on paper, crossing off impossibilities until each cell has one choice.
function solve({ givens, digits, peers, regions, cages }: ReturnType<typeof createKillerSudoku>) {
  const choices = givens.map((value) => new Set(value ? [value] : digits));
  const options = cages.map(({ sum, cells }) =>
    cageCombinations(sum, cells.length).flatMap(permutations),
  );
  const units = digits.flatMap((_, n) => [
    grid.slice(9 * n, 9 * n + 9),
    grid.filter((i) => i % 9 === n),
    grid.filter((i) => regions[i] === n),
  ]);
  for (const unit of units) {
    const inside = cages.filter((c) => c.cells.every((i) => unit.includes(i)));
    const remaining = unit.filter((i) => !inside.some((c) => c.cells.includes(i)));
    if (remaining.length === 1) {
      const missing = 45 - inside.map((c) => c.sum).reduce(add, 0);
      choices[remaining[0]] = new Set([String(missing)]);
    }
  }
  const count = () => choices.map((set) => set.size).reduce(add);
  let before: number;
  do {
    before = count();
    for (const [n, { cells }] of cages.entries()) {
      options[n] = options[n].filter((tuple) => cells.every((i, p) => choices[i].has(tuple[p])));
      cells.forEach((i, p) => (choices[i] = new Set(options[n].map((tuple) => tuple[p]))));
    }
    for (const i of grid) {
      if (choices[i].size !== 1) continue;
      for (const j of peers[i]) choices[j].delete([...choices[i]][0]);
    }
    for (const unit of units) {
      for (const d of digits) {
        const places = unit.filter((i) => choices[i].has(d));
        if (places.length === 1) choices[places[0]] = new Set([d]);
      }
    }
  } while (count() < before);
  return choices.map((set) => [...set].join(''));
}

describe('Killer Sudoku', () => {
  for (const level of ['easy', 'medium', 'hard'] as const) {
    it(`replays the ${level} daily grid and varies other editions`, () => {
      const puzzle = createKillerSudoku(daily, level);
      expect(createKillerSudoku(daily, level)).toEqual(puzzle);
      const next = createKillerSudoku(getDailySeed('2026-12-29', 'killer-sudoku'), level);
      expect(next.cages).not.toEqual(puzzle.cages);
      expect(next.solution).not.toEqual(puzzle.solution);
    });

    it(`partitions ${level} grids into connected cages with distinct digits and accurate sums`, () => {
      const seeds = [0, 1, 14, 127, 0xffffffff, ...Array.from({ length: 40 }, (_, n) => daily + n)];
      for (const seed of seeds) {
        const puzzle = createKillerSudoku(seed, level);
        const { cages, solution, givens } = puzzle;
        expect(givens.filter(Boolean)).toHaveLength(level === 'easy' ? 12 : 0);
        expect(givens.every((v, i) => v === '' || v === solution[i])).toBe(true);
        expect(cages.flatMap((c) => c.cells).sort((a, b) => a - b)).toEqual(grid);
        expect(cages.map((c) => c.sum).reduce(add)).toBe(405);
        for (const { cells, sum } of cages) {
          const values = cells.map((i) => Number(solution[i]));
          expect(cells.length).toBeGreaterThanOrEqual(2);
          expect(cells.length).toBeLessThanOrEqual(5);
          expect(cells[0]).toBe(Math.min(...cells));
          expect(connected(cells)).toBe(true);
          expect(new Set(values).size).toBe(cells.length);
          expect(values.reduce(add)).toBe(sum);
        }
        expect(killerSolved(puzzle, givens)).toBe(false);
        expect(killerSolved(puzzle, solution)).toBe(true);
      }
    });

    it(`forces one answer on ${level} grids, including the fallback seed`, () => {
      for (const seed of [8, 14, 127, daily, 0xffffffff]) {
        const puzzle = createKillerSudoku(seed, level);
        expect(puzzle.solution).toEqual(createSudoku(9, seed, level).solution);
        expect(solve(puzzle)).toEqual(puzzle.solution);
      }
    });
  }

  it('lists each distinct combination once and in ascending digit order', () => {
    const expected = new Map<string, string[]>();
    for (let mask = 1; mask < 512; mask++) {
      const values = Array.from({ length: 9 }, (_, i) => i + 1).filter((_, i) => mask & (1 << i));
      const key = `${values.length}:${values.reduce(add)}`;
      expected.set(key, [...(expected.get(key) ?? []), values.join('')]);
    }
    for (let count = 0; count <= 10; count++) {
      for (let sum = -1; sum <= 46; sum++) {
        const combinations = cageCombinations(sum, count).map((values) => values.join(''));
        expect(combinations).toEqual((expected.get(`${count}:${sum}`) ?? []).sort());
      }
    }
    expect(cageCombinations(8.5, 2)).toEqual([]);
    expect(cageCombinations(10, 2.5)).toEqual([]);
  });

  it('rejects incomplete grids, illegal digits, changed clues, repeats and wrong totals', () => {
    const puzzle = createKillerSudoku(daily, 'easy');
    const { solution, cages } = puzzle;
    expect(killerSolved(puzzle, solution.slice(1))).toBe(false);
    const i = puzzle.givens.indexOf('');
    for (const value of ['', '0', '01', '10', solution[puzzle.peers[i][0]]]) {
      const trial = [...solution];
      trial[i] = value;
      expect(killerSolved(puzzle, trial)).toBe(false);
    }
    const givens = [...puzzle.givens];
    givens[0] = solution[1];
    expect(killerSolved({ ...puzzle, givens }, solution)).toBe(false);
    const wrong = { ...cages[0], sum: cages[0].sum + 1 };
    expect(killerSolved({ ...puzzle, cages: [wrong, ...cages.slice(1)] }, solution)).toBe(false);
    const repeated = { cells: [0, solution.indexOf(solution[0], 1)], sum: Number(solution[0]) * 2 };
    expect(killerSolved({ ...puzzle, cages: [repeated] }, solution)).toBe(false);
  });

  it('accepts any rule-valid solution even if a supplied puzzle is ambiguous', () => {
    const base = createKillerSudoku(daily, 'medium');
    // Swapping rows within a band preserves every vertical three-cell cage.
    const cages = grid
      .filter((i) => i % 27 < 9)
      .map((i) => {
        const cells = [i, i + 9, i + 18];
        return { cells, sum: cells.map((j) => Number(base.solution[j])).reduce(add) };
      });
    const alternative = grid.map((i) => base.solution[i < 18 ? (i + 9) % 18 : i]);
    expect(alternative).not.toEqual(base.solution);
    expect(killerSolved({ ...base, cages }, alternative)).toBe(true);
  });
});
