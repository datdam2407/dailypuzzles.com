import { mulberry32, seededShuffle } from './prng';
import { createSudoku, type Difficulty, type SudokuPuzzle } from './sudoku';

export interface Cage {
  cells: number[];
  sum: number;
}

type KillerPuzzle = SudokuPuzzle & { cages: Cage[] };

const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const grid = Array.from({ length: 81 }, (_, i) => i);
const row = (i: number) => Math.floor(i / 9);
const col = (i: number) => i % 9;
const box = (i: number) => Math.floor(row(i) / 3) * 3 + Math.floor(col(i) / 3);
const units = [row, col, box].flatMap((unit) =>
  digits.map((d) => grid.filter((i) => unit(i) === d - 1)),
);
const neighbors = grid.map((i) =>
  grid.filter((j) => Math.abs(row(i) - row(j)) + Math.abs(col(i) - col(j)) === 1),
);
const edges = grid.flatMap((i) => neighbors[i].filter((j) => i < j).map((j) => [i, j]));

const bit = (digit: number) => 1 << (digit - 1);
const all = (1 << 9) - 1;
const single = (mask: number) => mask !== 0 && (mask & (mask - 1)) === 0;

// Visit each nonempty subset once, in the order shown in the combination helper.
const sets: number[][][] = Array.from({ length: 10 }, () => []);
function enumerate(first: number, count: number, sum: number, mask: number) {
  for (let d = first; d <= 9; d++) {
    const next = mask | bit(d);
    (sets[count + 1][sum + d] ??= []).push(next);
    enumerate(d + 1, count + 1, sum + d, next);
  }
}
enumerate(1, 0, 0, 0);

export function cageCombinations(sum: number, count: number): number[][] {
  return (sets[count]?.[sum] ?? []).map((mask) => digits.filter((d) => mask & bit(d)));
}

/** A digit can stay in a cell only if it is part of at least one complete
 * arrangement of this combination in the cage. Never branch on the board. */
function project(
  cells: number[],
  index: number,
  remaining: number,
  candidates: number[],
  supported: number[],
): boolean {
  if (!remaining) return true;
  const cell = cells[index];
  let possible = false;
  let available = candidates[cell] & remaining;
  while (available) {
    const digit = available & -available;
    if (project(cells, index + 1, remaining ^ digit, candidates, supported)) {
      supported[cell] |= digit;
      possible = true;
    }
    available ^= digit;
  }
  return possible;
}

function cageMap(cages: Cage[]) {
  const owner: Cage[] = [];
  for (const cage of cages) for (const i of cage.cells) owner[i] = cage;
  return owner;
}

/** If complete cages cover eight cells of a row, column or box, their sums
 * leave one known digit. This is the same 45 rule used in the worked example. */
function apply45(cages: Cage[], candidates: number[]) {
  const owner = cageMap(cages);
  for (const unit of units) {
    let missing = -1;
    let total = 45;
    for (const i of unit) {
      const cage = owner[i];
      if (cage.cells.every((j) => unit.includes(j))) {
        if (i === cage.cells[0]) total -= cage.sum;
      } else if (missing < 0) {
        missing = i;
      } else {
        missing = -1;
        break;
      }
    }
    if (missing >= 0) candidates[missing] = bit(total);
  }
}

/** The sums came from a valid solution. Prove it is forced using only the
 * printed clues, cage combinations and naked/hidden singles in each unit. */
function forced(cages: Cage[], givens: readonly string[]): boolean {
  const candidates = givens.map((d) => (d ? bit(Number(d)) : all));
  apply45(cages, candidates);
  const previous = grid.map(() => 0);
  const supported = grid.map(() => 0);
  let changed: boolean;
  do {
    changed = false;
    for (const { cells, sum } of cages) {
      if (cells.every((i) => candidates[i] === previous[i])) continue;
      for (const i of cells) supported[i] = 0;
      for (const mask of sets[cells.length][sum]) project(cells, 0, mask, candidates, supported);
      for (const i of cells) {
        if (supported[i] !== candidates[i]) changed = true;
        candidates[i] = previous[i] = supported[i];
      }
    }
    for (const unit of units) {
      let seen = 0;
      let repeated = 0;
      let fixed = 0;
      for (const i of unit) {
        const mask = candidates[i];
        repeated |= seen & mask;
        seen |= mask;
        if (single(mask)) fixed |= mask;
      }
      const unique = seen & ~repeated;
      for (const i of unit) {
        const mask = candidates[i];
        if (single(mask)) continue;
        const next = mask & unique || mask & ~fixed;
        if (next !== mask) changed = true;
        candidates[i] = next;
      }
    }
  } while (changed);
  return candidates.every(single);
}

/** Start with a random maximal matching. An isolated cell can only touch
 * cages already placed; absorb it without duplicating a digit, or retry. */
function partition(solution: readonly string[], rng: () => number): Cage[] | null {
  const cages: Cage[] = [];
  const owner: Cage[] = [];
  for (const i of seededShuffle(grid, rng)) {
    if (owner[i]) continue;
    const adjacent = seededShuffle(neighbors[i], rng);
    const pair = adjacent.find((j) => !owner[j]);
    if (pair !== undefined) {
      const cage = { cells: [i, pair], sum: Number(solution[i]) + Number(solution[pair]) };
      owner[i] = owner[pair] = cage;
      cages.push(cage);
    } else {
      const cage = adjacent
        .map((j) => owner[j])
        .find((c) => c.cells.length < 5 && c.cells.every((j) => solution[j] !== solution[i]));
      if (!cage) return null;
      cage.cells.push(i);
      cage.sum += Number(solution[i]);
      owner[i] = cage;
    }
  }
  return cages;
}

/** Larger cages hide more information. Every merge must still allow a logical
 * finish, so the target is a goal, not permission to accept an ambiguous grid. */
function merge(puzzle: KillerPuzzle, target: number, rng: () => number) {
  let { cages } = puzzle;
  const owner = cageMap(cages);
  for (const [i, j] of seededShuffle(edges, rng)) {
    if (cages.length <= target) break;
    const a = owner[i];
    const b = owner[j];
    if (a === b || a.cells.length + b.cells.length > 5) continue;
    const cells = a.cells.concat(b.cells);
    if (new Set(cells.map((k) => puzzle.solution[k])).size !== cells.length) continue;
    const combined = { cells, sum: a.sum + b.sum };
    const trial = cages.filter((c) => c !== a && c !== b).concat(combined);
    if (!forced(trial, puzzle.givens)) continue;
    for (const k of cells) owner[k] = combined;
    cages = trial;
  }
  return cages;
}

function startingBoard(seed: number, difficulty: Difficulty, rng: () => number): KillerPuzzle | null {
  const base = createSudoku(9, seed, difficulty);
  for (let attempt = 0; attempt < 64; attempt++) {
    const cages = partition(base.solution, rng);
    if (!cages) continue;
    const givens = grid.map(() => '');
    if (difficulty === 'easy') {
      for (const { cells } of cages.slice(0, 12)) givens[cells[0]] = base.solution[cells[0]];
    }
    if (forced(cages, givens)) return { ...base, givens, cages };
  }
  return null;
}

export function createKillerSudoku(seed: number, difficulty: Difficulty): KillerPuzzle {
  const rng = mulberry32(seed);
  // Seed 8 has a verified first partition at every level. In case the search
  // budget runs out, use it as a starting point but still vary the merges.
  const puzzle = startingBoard(seed, difficulty, rng) ?? startingBoard(8, difficulty, mulberry32(8));
  if (!puzzle) throw new Error('The verified Killer Sudoku seed changed');
  const cages = merge(puzzle, difficulty === 'hard' ? 29 : 35, rng);
  for (const cage of cages) cage.cells.sort((a, b) => a - b);
  cages.sort((a, b) => a.cells[0] - b.cells[0]);
  return { ...puzzle, cages };
}

/** Check the actual rules rather than comparing with a stored answer. */
export function killerSolved(
  { cages, givens, digits }: KillerPuzzle,
  cells: readonly string[],
): boolean {
  if (
    cells.length !== 81 ||
    grid.some((i) => !digits.includes(cells[i]) || (givens[i] && cells[i] !== givens[i]))
  )
    return false;
  if (!units.every((unit) => new Set(unit.map((i) => cells[i])).size === 9)) return false;
  return cages.every(
    ({ cells: indices, sum }) =>
      new Set(indices.map((i) => cells[i])).size === indices.length &&
      indices.reduce((total, i) => total + Number(cells[i]), 0) === sum,
  );
}
