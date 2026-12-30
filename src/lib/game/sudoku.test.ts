import { describe, expect, it } from 'vitest';
import { fnv1aHash, getDailySeed } from './prng';
import {
  countSudokuSolutions,
  createSudoku,
  editSudoku,
  makeSudoku,
  restoreSudoku,
  sudokuHint,
  sudokuMistakes,
  sudokuSolved,
  type SudokuPuzzle,
} from './sudoku';

// Independent of the generator: reconstruct each digit from the remaining choices
// in its three units. A chain of forced moves proves there is exactly one answer.
function solveByElimination({ givens, digits, size, box }: SudokuPuzzle) {
  const cells = [...givens];
  const indices = digits.map((_, i) => i);
  let changed: boolean;
  do {
    changed = false;
    for (let i = 0; i < cells.length; i++) {
      if (cells[i]) continue;
      const row = Math.floor(i / size);
      const col = i % size;
      const top = row - (row % box);
      const left = col - (col % box);
      const candidates = new Set(digits);
      for (const n of indices) {
        candidates.delete(cells[row * size + n]);
        candidates.delete(cells[n * size + col]);
        candidates.delete(cells[(top + Math.floor(n / box)) * size + left + (n % box)]);
      }
      if (candidates.size === 1) {
        cells[i] = [...candidates][0];
        changed = true;
      }
    }
  } while (changed);
  return cells;
}

for (const size of [4, 9] as const) {
  const slug = size === 4 ? 'mini-sudoku' : 'sudoku';
  const seed = getDailySeed('2026-12-28', slug);
  const puzzle = createSudoku(size, seed);
  const { givens, solution } = puzzle;
  const blank = givens.indexOf('');
  const clue = givens.findIndex(Boolean);
  const wrong = solution[blank] === '1' ? '2' : '1';

  describe(slug, () => {
    it('replays by date and seed, with different boards for other editions', () => {
      expect(createSudoku(size, seed)).toEqual(puzzle);
      expect(createSudoku(size, seed + 1).givens).not.toEqual(givens);
      expect(createSudoku(size, getDailySeed('2026-12-29', slug)).givens).not.toEqual(givens);
    });

    it('has valid rows, columns and boxes and a unique, guess-free solution', () => {
      for (const s of [0, 1, 0xffffffff, ...Array.from({ length: 20 }, (_, i) => seed + i)]) {
        const board = createSudoku(size, s);
        const { digits, solution: answer, box } = board;
        expect(answer).toHaveLength(size ** 2);
        expect(board.givens.filter((v) => !v).length).toBeGreaterThanOrEqual(size === 4 ? 6 : 36);
        for (let i = 0; i < size; i++) {
          const row = answer.slice(i * size, (i + 1) * size);
          const column = answer.filter((_, j) => j % size === i);
          const square = answer.filter(
            (_, j) => Math.floor(j / size / box) * box + Math.floor((j % size) / box) === i,
          );
          for (const unit of [row, column, square]) expect(unit.sort()).toEqual(digits);
        }
        expect(solveByElimination(board)).toEqual(answer);
      }
    });

    it('protects clues, rejects invalid edits and lets players erase their entries', () => {
      for (const i of [-1, clue, givens.length]) expect(editSudoku(puzzle, givens, i, '1')).toBe(givens);
      for (const value of ['0', String(size + 1), '01', 'a']) {
        expect(editSudoku(puzzle, givens, blank, value)).toBe(givens);
      }
      const trial = editSudoku(puzzle, givens, blank, wrong);
      expect(sudokuMistakes(puzzle, trial)).toEqual([blank]);
      expect(sudokuMistakes(puzzle, givens)).toEqual([]);
      expect(editSudoku(puzzle, trial, blank, '')).toEqual(givens);
      expect(givens[blank]).toBe('');
    });

    it('checks saved cells against the original seed without discarding mistakes', () => {
      const trial = editSudoku(puzzle, givens, blank, wrong);
      expect(restoreSudoku(puzzle, trial)).toEqual(trial);
      expect(restoreSudoku(puzzle, trial.slice(1))).toBeNull();
      expect(
        restoreSudoku(
          puzzle,
          trial.map((v, i) => (i === clue ? '' : v)),
        ),
      ).toBeNull();
      expect(
        restoreSudoku(
          puzzle,
          trial.map((v, i) => (i === blank ? 'x' : v)),
        ),
      ).toBeNull();
      expect(restoreSudoku(puzzle, solution)).toBeNull();
    });

    it('reveals one cell per hint and locks a completed board', () => {
      let cells = editSudoku(puzzle, givens, blank, wrong);
      expect(sudokuHint(puzzle, cells, blank)).toBe(blank);
      for (let i = 0; i < givens.filter((v) => !v).length; i++) {
        expect(sudokuSolved(puzzle, cells)).toBe(false);
        const index = sudokuHint(puzzle, cells, clue);
        expect(cells[index]).not.toBe(solution[index]);
        cells = editSudoku(puzzle, cells, index, solution[index]);
      }
      expect(sudokuSolved(puzzle, cells)).toBe(true);
      expect(sudokuHint(puzzle, cells, blank)).toBe(-1);
      expect(editSudoku(puzzle, cells, blank, '')).toBe(cells);
    });
  });
}

describe('pre-difficulty save compatibility', () => {
  it('reproduces the clues and answers of 103 previous editions per board size', () => {
    // Fingerprints captured with the original two-argument generator before the upgrade.
    for (const [size, daily, digest] of [
      [4, 2355103314, 4288945059],
      [9, 2220751864, 3140679321],
    ] as const) {
      const seeds = [daily, 0, 0xffffffff, ...Array.from({ length: 100 }, (_, i) => i + 1)];
      const boards = seeds.map((seed) => {
        const { givens, solution } = createSudoku(size, seed);
        return givens.map((v) => v || '.').join('') + solution.join('');
      });
      expect(fnv1aHash(boards.join('|'))).toBe(digest);
    }
  });
});

describe('bounded solution counts', () => {
  const regions = Object.freeze([0, 0, 1, 1, 0, 0, 1, 1, 2, 2, 3, 3, 2, 2, 3, 3]);
  const empty = Object.freeze(Array.from({ length: 16 }, () => ''));
  it('stops at the requested limit and counts all 288 classic 4×4 grids with a larger limit', () => {
    expect(countSudokuSolutions(empty, 4, regions)).toBe(2);
    expect(countSudokuSolutions(empty, 4, regions, 1)).toBe(1);
    expect(countSudokuSolutions(empty, 4, regions, 0)).toBe(0);
    expect(countSudokuSolutions(empty, 4, regions, 300)).toBe(288);
  });

  it('rejects malformed boards, duplicate clues and contradictory partial boards', () => {
    expect(countSudokuSolutions(empty.slice(1), 4, regions)).toBe(0);
    expect(countSudokuSolutions(empty, 4, regions.slice(1))).toBe(0);
    for (const area of [-1, 0.5, 1, 4]) {
      expect(countSudokuSolutions(empty, 4, [area, ...regions.slice(1)])).toBe(0);
    }
    for (const digit of ['0', '5', '01', 'x', ' ']) {
      expect(countSudokuSolutions([digit, ...empty.slice(1)], 4, regions)).toBe(0);
    }
    for (const j of [3, 12, 5]) {
      const cells = [...empty];
      cells[0] = cells[j] = '1';
      expect(countSudokuSolutions(cells, 4, regions)).toBe(0);
    }
    const impossible = ['1', '2', '3', '', '', '', '', '4', ...empty.slice(8)];
    expect(countSudokuSolutions(impossible, 4, regions)).toBe(0);
  });

  it('uses irregular peers for both clue removal and conflict detection, without mutating caller arrays', () => {
    // Two interlocking L shapes above two rectangular regions.
    const areas = [0, 1, 1, 1, 0, 0, 0, 1, 2, 2, 3, 3, 2, 2, 3, 3];
    const solution = [...'1234432121433412'];
    const board = makeSudoku(4, 43, 'hard', areas, solution);
    expect(makeSudoku(4, 43, 'hard', areas, solution)).toEqual(board);
    expect(board.peers[1]).toContain(7);
    expect(board.peers[1]).not.toContain(4);
    expect(countSudokuSolutions(board.givens, 4, areas)).toBe(1);
    const conflict = [...empty];
    conflict[1] = conflict[7] = '2';
    expect(countSudokuSolutions(conflict, 4, areas)).toBe(0);
    expect(countSudokuSolutions(conflict, 4, regions)).toBe(2);
    expect(solution.join('')).toBe('1234432121433412');
    expect(board.solution).not.toBe(solution);
    expect(board.regions).not.toBe(areas);
    expect(() => makeSudoku(4, 43, 'easy', areas, [...empty])).toThrow(RangeError);
    expect(() => makeSudoku(4, 43, 'easy', areas, solution.fill('1'))).toThrow(RangeError);
  });
});

describe('level-aware classic boards', () => {
  it('uses two rows by three columns for each 6×6 box, with easy as its default', () => {
    const board = createSudoku(6, 15);
    expect(board).toEqual(createSudoku(6, 15, 'easy'));
    expect(board.box).toBe(2);
    expect(board.regions.join('')).toBe('000111000111222333222333444555444555');
  });

  for (const size of [4, 6, 9] as const) {
    it(`builds reproducible, distinct ${size}×${size} boards for all levels`, () => {
      for (const level of ['easy', 'medium', 'hard'] as const) {
        const board = createSudoku(size, 1234, level);
        expect(board).toEqual(createSudoku(size, 1234, level));
        expect(board.givens).not.toEqual(createSudoku(size, 1235, level).givens);
        expect(restoreSudoku(board, board.givens)).toEqual(board.givens);
      }
    });

    it(`checks every ${size}×${size} level across 100 seeds for valid groups and a unique completion`, () => {
      for (let seed = 0; seed < 100; seed++) {
        let clues = size * size;
        for (const level of ['easy', 'medium', 'hard'] as const) {
          const { digits, givens, solution, regions } = createSudoku(size, seed, level);
          const visible = givens.filter(Boolean).length;
          expect(visible).toBeLessThan(clues);
          clues = visible;
          expect(givens.every((v, i) => !v || v === solution[i])).toBe(true);
          for (let i = 0; i < size; i++) {
            const row = solution.slice(i * size, (i + 1) * size);
            const column = solution.filter((_, j) => j % size === i);
            const region = solution.filter((_, j) => regions[j] === i);
            for (const unit of [row, column, region]) expect(unit.sort().join('')).toBe(digits.join(''));
          }
          expect(countSudokuSolutions(givens, size, regions)).toBe(1);
        }
      }
    });
  }
});
