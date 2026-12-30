import { describe, expect, it } from 'vitest';
import { createJigsawSudoku } from './jigsaw-sudoku';
import { getDailySeed } from './prng';
import { countSudokuSolutions, type Difficulty } from './sudoku';

for (const size of [6, 9] as const) {
  const indices = Array.from({ length: size * size }, (_, i) => i);
  const row = (i: number) => Math.floor(i / size);
  const col = (i: number) => i % size;
  const difficulties: Difficulty[] = size === 6 ? ['easy'] : ['easy', 'medium', 'hard'];

  describe(`Jigsaw Sudoku ${size}×${size}`, () => {
    it('has three distinct layouts made entirely of connected, nonrectangular pieces', () => {
      const signatures = new Set<number>();
      for (const seed of [0, 1, 2]) {
        const { regions } = createJigsawSudoku(size, seed, 'easy');
        expect(regions).toHaveLength(size * size);
        let spread = 0;
        for (let id = 0; id < size; id++) {
          const piece = indices.filter((i) => regions[i] === id);
          expect(piece).toHaveLength(size);
          expect(new Set(piece.map(row)).size * new Set(piece.map(col)).size).toBeGreaterThan(size);

          // The Set iteration visits newly reached cells too. Only shared edges count.
          const reached = new Set([piece[0]]);
          for (const i of reached) {
            for (const j of piece) {
              const distance = Math.abs(row(i) - row(j)) + Math.abs(col(i) - col(j));
              if (distance === 1) reached.add(j);
              spread += distance;
            }
          }
          expect(reached.size).toBe(size);
        }
        // Total within-piece distance survives renumbering, rotations and reflections.
        signatures.add(spread);
      }
      expect(signatures.size).toBe(3);
    });

    it.each(difficulties)('has one valid completion for every %s layout', (difficulty) => {
      for (const seed of [0, 1, 2, 0xffffffff]) {
        const { regions, solution, givens, peers } = createJigsawSudoku(size, seed, difficulty);
        const digits = Array.from({ length: size }, (_, i) => String(i + 1));
        expect(solution).toHaveLength(size ** 2);
        expect(givens).toHaveLength(solution.length);
        expect(givens).toContain('');
        expect(givens.some(Boolean)).toBe(true);
        expect(givens.every((v, i) => v === '' || v === solution[i])).toBe(true);
        for (const unit of [row, col, (i: number) => regions[i]]) {
          for (let id = 0; id < size; id++) {
            const cells = indices.filter((i) => unit(i) === id);
            expect(cells.map((i) => solution[i]).sort()).toEqual(digits);
          }
        }
        for (const i of indices) {
          const expected = indices.filter(
            (j) => i !== j && (row(i) === row(j) || col(i) === col(j) || regions[i] === regions[j]),
          );
          expect(new Set(peers[i])).toEqual(new Set(expected));
        }
        expect(countSudokuSolutions(givens, size, regions, 2)).toBe(1);
      }
    });

    it('reproduces daily play and varies the digits even when a layout repeats', () => {
      const seed = getDailySeed('2026-12-28', 'jigsaw-sudoku');
      const daily = createJigsawSudoku(size, seed, 'easy');
      expect(createJigsawSudoku(size, seed, 'easy')).toEqual(daily);
      const another = createJigsawSudoku(size, seed + 3, 'easy');
      expect(another.regions).toEqual(daily.regions);
      expect(another.solution).not.toEqual(daily.solution);
      expect(another.givens).not.toEqual(daily.givens);
    });
  });
}
