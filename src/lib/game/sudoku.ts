import { fnv1aHash, mulberry32, seededShuffle } from './prng';

export type SudokuSize = 4 | 6 | 9;
export type Difficulty = 'easy' | 'medium' | 'hard';

export interface SudokuPuzzle {
  size: SudokuSize;
  /** Classic box height. Use the region IDs for all variants, including Jigsaw. */
  box: number;
  digits: string[];
  givens: string[];
  solution: string[];
  regions: number[];
  peers: number[][];
}

const indices = (length: number) => Array.from({ length }, (_, i) => i);
const boxHeight = (size: SudokuSize) => (size === 9 ? 3 : 2);
const symbols = (size: SudokuSize) => indices(size).map((i) => String(i + 1));

function puzzleFromSolution(size: SudokuSize, regions: number[], solution: string[]): SudokuPuzzle {
  const cells = indices(size * size);
  const peers = cells.map((i) =>
    cells.filter(
      (j) =>
        i !== j &&
        (Math.floor(i / size) === Math.floor(j / size) ||
          i % size === j % size ||
          regions[i] === regions[j]),
    ),
  );
  return {
    size,
    box: boxHeight(size),
    digits: symbols(size),
    givens: [...solution],
    solution: [...solution],
    regions: [...regions],
    peers,
  };
}

/** Count completions up to `limit`. Region labels are zero-based; every region
 * must have exactly `size` cells, but its geometry is otherwise unrestricted. */
export function countSudokuSolutions(
  cells: readonly string[],
  size: SudokuSize,
  regions: readonly number[],
  limit = 2,
): number {
  if (
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    cells.length !== size * size ||
    regions.length !== cells.length
  )
    return 0;
  const rows = new Uint16Array(size);
  const columns = new Uint16Array(size);
  const areas = new Uint16Array(size);
  const lengths = new Uint8Array(size);
  const blanks: number[] = [];
  const all = (1 << size) - 1;
  for (let i = 0; i < cells.length; i++) {
    const area = regions[i];
    if (!Number.isInteger(area) || area < 0 || area >= size || ++lengths[area] > size) return 0;
    const value = cells[i];
    if (value === '') {
      blanks.push(i);
      continue;
    }
    if (typeof value !== 'string' || value.length !== 1 || value < '1' || value > String(size)) return 0;
    const bit = 1 << (Number(value) - 1);
    const r = Math.floor(i / size);
    const c = i % size;
    if ((rows[r] | columns[c] | areas[area]) & bit) return 0;
    rows[r] |= bit;
    columns[c] |= bit;
    areas[area] |= bit;
  }

  // The suffix of blanks is the undecided set. Branch on its most constrained
  // cell (minimum remaining values), undoing only local bit masks and swaps.
  let found = 0;
  function search(start: number) {
    if (start === blanks.length) {
      found++;
      return;
    }
    let best = start;
    let fewest = size + 1;
    let choices = 0;
    for (let k = start; k < blanks.length; k++) {
      const i = blanks[k];
      const mask = all & ~(rows[Math.floor(i / size)] | columns[i % size] | areas[regions[i]]);
      if (!mask) return;
      let count = 0;
      for (let bits = mask; bits; bits &= bits - 1) count++;
      if (count < fewest) {
        best = k;
        fewest = count;
        choices = mask;
        if (count === 1) break;
      }
    }
    const i = blanks[best];
    const r = Math.floor(i / size);
    const c = i % size;
    const area = regions[i];
    blanks[best] = blanks[start];
    blanks[start] = i;
    while (choices && found < limit) {
      const bit = choices & -choices;
      choices ^= bit;
      rows[r] |= bit;
      columns[c] |= bit;
      areas[area] |= bit;
      search(start + 1);
      rows[r] ^= bit;
      columns[c] ^= bit;
      areas[area] ^= bit;
    }
    blanks[start] = blanks[best];
    blanks[best] = i;
  }
  search(0);
  return found;
}

// Difficulty is a clue budget, not a claim about a particular solving technique.
const blankTargets: Record<SudokuSize, Record<Difficulty, number>> = {
  4: { easy: 7, medium: 9, hard: 11 },
  6: { easy: 16, medium: 20, hard: 24 },
  9: { easy: 38, medium: 46, hard: 53 },
};

/** Remove a clue only when a second solution has been ruled out. Classic and
 * Jigsaw boards use exactly the same region-aware test and seeded ordering. */
export function makeSudoku(
  size: SudokuSize,
  seed: number,
  difficulty: Difficulty,
  regions: number[],
  solution: string[],
): SudokuPuzzle {
  if (solution.includes('') || countSudokuSolutions(solution, size, regions, 1) !== 1) {
    throw new RangeError('Invalid completed Sudoku or region map');
  }
  const puzzle = puzzleFromSolution(size, regions, solution);
  let remaining = blankTargets[size][difficulty];
  for (const i of seededShuffle(indices(solution.length), mulberry32(seed))) {
    puzzle.givens[i] = '';
    if (countSudokuSolutions(puzzle.givens, size, regions) !== 1) puzzle.givens[i] = solution[i];
    else if (--remaining === 0) break;
  }
  return puzzle;
}

/** We started with a legal answer. If all but one of the digits are visible in a
 * blank's peers, that answer's digit is forced. Keep only removals where this
 * argument alone reconstructs the entire board, with no guesses or branching. */
function forcedToFinish({ size, givens, solution, peers }: SudokuPuzzle): boolean {
  const cells = [...givens];
  let left = cells.filter((v) => !v).length;
  const seen = new Set<string>();
  while (left > 0) {
    const before = left;
    for (let i = 0; i < cells.length; i++) {
      if (cells[i]) continue;
      seen.clear();
      for (const j of peers[i]) if (cells[j]) seen.add(cells[j]);
      if (seen.size === size - 1) {
        cells[i] = solution[i];
        left--;
      }
    }
    if (left === before) return false;
  }
  return true;
}

/** Permute digits, bands/stacks and rows/columns within each band/stack.
 * Transposition is legal only for square boxes. A level selects the new
 * generator; two-argument 4×4 and 9×9 calls must reproduce pre-level saves. */
export function createSudoku(size: SudokuSize, seed: number, difficulty?: Difficulty): SudokuPuzzle {
  const legacy = size !== 6 && difficulty === undefined;
  const level = difficulty ?? 'easy';
  const rng = mulberry32(legacy ? seed : fnv1aHash(`sudoku:${size}:${level}:${seed}`));
  const height = boxHeight(size);
  const width = size / height;
  const regions = indices(size * size).map(
    (i) => Math.floor(i / (size * height)) * (size / width) + Math.floor((i % size) / width),
  );
  const labels = seededShuffle(symbols(size), rng);
  const axis = (span: number) =>
    seededShuffle(indices(size / span), rng).flatMap((band) =>
      seededShuffle(indices(span), rng).map((i) => band * span + i),
    );
  const rows = axis(height);
  const columns = axis(width);
  const transpose = !legacy && height === width && rng() < 0.5;
  const digit = (r: number, c: number) => labels[(r * width + Math.floor(r / height) + c) % size];
  const solution = rows.flatMap((r) => columns.map((c) => (transpose ? digit(c, r) : digit(r, c))));
  if (!legacy) return makeSudoku(size, seed, level, regions, solution);

  // Keep both the random stream and singles-only removal rule for old boards.
  const puzzle = puzzleFromSolution(size, regions, solution);
  const { givens } = puzzle;
  let remaining = size === 4 ? 8 : 44;
  for (const i of seededShuffle(indices(solution.length), rng)) {
    givens[i] = '';
    if (!forcedToFinish(puzzle)) givens[i] = solution[i];
    else if (--remaining === 0) break;
  }
  return puzzle;
}

export function sudokuSolved({ solution }: SudokuPuzzle, cells: readonly string[]): boolean {
  return cells.length === solution.length && solution.every((v, i) => cells[i] === v);
}

/** Saves contain the entire board, including clues. Reject mismatched editions
 * and finished boards; wrong but legal player digits must survive a reload. */
export function restoreSudoku(puzzle: SudokuPuzzle, cells: readonly string[]): string[] | null {
  const { givens, digits } = puzzle;
  if (cells.length !== givens.length || sudokuSolved(puzzle, cells)) return null;
  const valid = givens.every((v, i) =>
    v ? cells[i] === v : cells[i] === '' || digits.includes(cells[i]),
  );
  return valid ? [...cells] : null;
}

export function editSudoku(
  puzzle: SudokuPuzzle,
  cells: readonly string[],
  index: number,
  value: string,
): readonly string[] {
  if (
    puzzle.givens[index] !== '' ||
    cells[index] === value ||
    (value !== '' && !puzzle.digits.includes(value)) ||
    sudokuSolved(puzzle, cells)
  )
    return cells;
  const next = [...cells];
  next[index] = value;
  return next;
}

export function sudokuMistakes({ solution }: SudokuPuzzle, cells: readonly string[]): number[] {
  return solution.flatMap((v, i) => (cells[i] && v !== cells[i] ? [i] : []));
}

export function sudokuHint(
  { solution }: SudokuPuzzle,
  cells: readonly string[],
  selected: number,
): number {
  if (solution[selected] && cells[selected] !== solution[selected]) return selected;
  return solution.findIndex((v, i) => v !== cells[i]);
}
