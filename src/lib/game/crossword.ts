import { calendarDaysBetween } from './prng';

export interface CrosswordClue {
  number: number;
  direction: 'across' | 'down';
  row: number;
  col: number;
  answer: string;
  displayAnswer?: string;
  clue: string;
  explanation?: string;
}
export interface CrosswordPuzzle {
  id: string;
  style:
    'quick' | 'cryptic' | 'american' | 'universal' | 'nostalgia' | 'coffee-break' | 'weekly-challenge';
  locale: 'en' | 'vi';
  title: string;
  theme?: string;
  width: number;
  height: number;
  /** One solution row per string; '#' denotes a blocked square. */
  grid: string[];
  clues: CrosswordClue[];
}
export type CrosswordStyle = CrosswordPuzzle['style'];
export type Direction = CrosswordClue['direction'];
export type Entry = CrosswordClue & { cells: number[] };
export const directions = ['across', 'down'] as const;
export const bounds: Record<CrosswordStyle, [number, number]> = {
  quick: [9, 11],
  cryptic: [7, 9],
  american: [7, 9],
  universal: [9, 11],
  nostalgia: [9, 9],
  'coffee-break': [5, 7],
  'weekly-challenge': [11, 13],
};
export function normalizeAnswer(text: string) {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toUpperCase()
    .replaceAll('Đ', 'D')
    .replace(/[^A-Z]/g, '');
}
const key = (r: number, c: number) => `${r},${c}`;
const white = (grid: readonly string[], r: number, c: number) => /^[A-Z]$/.test(grid[r]?.[c] ?? '');
function starts(grid: readonly string[], r: number, c: number, d: Direction) {
  const dy = +(d === 'down'),
    dx = 1 - dy;
  return white(grid, r, c) && !white(grid, r - dy, c - dx) && white(grid, r + dy, c + dx);
}
/** Zero-based "row,col" coordinates; two starts in one square share a number. */
export function computeClueNumbers(grid: readonly string[]): Map<string, number> {
  const numbers = new Map<string, number>();
  for (let r = 0; r < grid.length; r++)
    for (let c = 0; c < grid[r].length; c++) {
      if (starts(grid, r, c, 'across') || starts(grid, r, c, 'down'))
        numbers.set(key(r, c), numbers.size + 1);
    }
  return numbers;
}
function rectangular(grid: readonly string[]) {
  return (
    Array.isArray(grid) &&
    grid.length > 0 &&
    grid.every(
      (row) => typeof row === 'string' && row.length === grid[0].length && /^[A-Z#]+$/.test(row),
    )
  );
}
export function isFullyCheckedGrid(grid: readonly string[]): boolean {
  if (!rectangular(grid)) return false;
  let letters = 0;
  for (let r = 0; r < grid.length; r++)
    for (let c = 0; c < grid[r].length; c++) {
      if (!white(grid, r, c)) continue;
      letters++;
      if (
        !(white(grid, r, c - 1) || white(grid, r, c + 1)) ||
        !(white(grid, r - 1, c) || white(grid, r + 1, c))
      )
        return false;
    }
  return letters > 0;
}
// Enumerate maximal runs independently of the supplied clue text and answer lengths.
function slots(grid: readonly string[]) {
  const numbers = computeClueNumbers(grid);
  const result: Omit<Entry, 'clue'>[] = [];
  for (const direction of directions) {
    const dr = +(direction === 'down'),
      dc = 1 - dr;
    for (let row = 0; row < grid.length; row++)
      for (let col = 0; col < grid[row].length; col++) {
        if (!starts(grid, row, col, direction)) continue;
        const cells: number[] = [];
        let answer = '';
        for (let y = row, x = col; white(grid, y, x); y += dr, x += dc) {
          cells.push(y * grid[0].length + x);
          answer += grid[y][x];
        }
        result.push({ row, col, direction, number: numbers.get(key(row, col))!, answer, cells });
      }
  }
  return result;
}
export interface CrosswordError {
  code:
    | 'shape'
    | 'metadata'
    | 'empty'
    | 'start'
    | 'number'
    | 'answer'
    | 'display'
    | 'missing'
    | 'duplicate'
    | 'orphan'
    | 'disconnected'
    | 'unchecked'
    | 'explanation';
  message: string;
  row?: number;
  col?: number;
  direction?: Direction;
}
export function validateCrosswordPuzzle(puzzle: CrosswordPuzzle) {
  const errors: CrosswordError[] = [];
  const { grid, width, height, clues, style } = puzzle;
  const error = (
    code: CrosswordError['code'],
    message: string,
    at?: Pick<CrosswordClue, 'row' | 'col' | 'direction'>,
  ) => {
    errors.push({ code, message, ...(at && { row: at.row, col: at.col, direction: at.direction }) });
  };
  if (!rectangular(grid) || grid.length !== height || grid[0].length !== width) {
    error('shape', 'Expected a non-empty rectangular grid of A–Z and # with the stated dimensions.');
    return { valid: false, errors };
  }
  if (
    !puzzle.id?.trim() ||
    !puzzle.title?.trim() ||
    !Object.hasOwn(bounds, style) ||
    !['en', 'vi'].includes(puzzle.locale)
  )
    error('metadata', 'Missing or invalid puzzle identity.');
  const expected = slots(grid);
  const address = (s: Pick<CrosswordClue, 'row' | 'col' | 'direction'>) =>
    `${s.row},${s.col}:${s.direction}`;
  const remaining = new Map(expected.map((s) => [address(s), s]));
  const seen = new Set<string>();
  const covered = new Set<number>();
  for (const clue of clues) {
    if (!clue.clue?.trim()) error('empty', 'Empty clue.', clue);
    if (style === 'cryptic' && !clue.explanation?.trim())
      error('explanation', 'Cryptic clues require an explanation.', clue);
    const id = address(clue);
    if (seen.has(id)) {
      error('duplicate', 'Clue already assigned.', clue);
      continue;
    }
    seen.add(id);
    const slot = remaining.get(id);
    if (!slot || !Number.isInteger(clue.row) || !Number.isInteger(clue.col)) {
      error('start', 'Not the start of a word in this direction.', clue);
      continue;
    }
    remaining.delete(id);
    if (clue.number !== slot.number) error('number', `Expected ${slot.number}.`, clue);
    if (clue.answer !== slot.answer)
      error('answer', `Expected ${slot.answer}, received ${clue.answer}.`, clue);
    if (clue.displayAnswer !== undefined && normalizeAnswer(clue.displayAnswer) !== clue.answer)
      error('display', 'Display spelling differs from the entry.', clue);
    slot.cells.forEach((i) => covered.add(i));
  }
  for (const slot of remaining.values())
    error('missing', `No clue for ${slot.number} ${slot.direction}.`, slot);
  const squares = [...grid.join('')].flatMap((ch, i) => (ch === '#' ? [] : [i]));
  for (const i of squares)
    if (!covered.has(i))
      errors.push({
        code: 'orphan',
        message: 'White cell without any clue.',
        row: Math.floor(i / width),
        col: i % width,
      });
  if (!squares.length) error('empty', 'No playable cells.');
  const visited = new Set(squares.slice(0, 1));
  for (const i of visited) {
    const r = Math.floor(i / width),
      c = i % width;
    for (const [y, x] of [
      [r, c - 1],
      [r, c + 1],
      [r - 1, c],
      [r + 1, c],
    ])
      if (white(grid, y, x)) visited.add(y * width + x);
  }
  if (visited.size !== squares.length) error('disconnected', 'The white cells form separate islands.');
  if (style === 'american' && !isFullyCheckedGrid(grid))
    error('unchecked', 'Every American square must be checked both ways.');
  return { valid: !errors.length, errors };
}

type Definition = readonly [displayAnswer: string, clue: string, explanation?: string];
/** The author supplies each answer independently. Numbering is derived, never the answer. */
export function definePuzzle(
  style: CrosswordStyle,
  locale: 'en' | 'vi',
  edition: number,
  title: string,
  grid: readonly string[],
  across: readonly Definition[],
  down: readonly Definition[],
  theme?: string,
): CrosswordPuzzle {
  const id = `${style}-${edition}-${locale}`;
  if (!rectangular(grid)) throw new Error(`${id}: non-rectangular grid or invalid symbol`);
  const runs = slots(grid);
  const clues = directions.flatMap((direction) => {
    const words = direction === 'across' ? across : down;
    const lines = runs.filter((line) => line.direction === direction);
    if (words.length !== lines.length)
      throw new Error(`${id}: ${direction} has ${words.length} clues for ${lines.length} slots`);
    return words.map(([displayAnswer, clue, explanation], i) => {
      const { number, row, col } = lines[i];
      return {
        number,
        row,
        col,
        direction,
        answer: normalizeAnswer(displayAnswer),
        displayAnswer,
        clue,
        ...(explanation && { explanation }),
      };
    });
  });
  const puzzle = {
    id,
    style,
    locale,
    title,
    grid: [...grid],
    width: grid[0].length,
    height: grid.length,
    clues,
    ...(theme && { theme }),
  };
  const check = validateCrosswordPuzzle(puzzle);
  if (!check.valid) throw new Error(`${id}: ${JSON.stringify(check.errors)}`);
  return puzzle;
}

/** Rotate editions by device calendar days, or by Monday-based weeks. */
export function dailyIndex(style: CrosswordStyle, date: string, count: number) {
  if (!Number.isInteger(count) || count < 1) throw new RangeError('Empty crossword pack');
  const days = calendarDaysBetween('2026-12-28', date);
  const n = style === 'weekly-challenge' ? Math.floor(days / 7) : days;
  return ((n % count) + count) % count;
}
export function prepareCrossword(puzzle: CrosswordPuzzle) {
  const { width } = puzzle;
  const solution = [...puzzle.grid.join('')].map((c) => (c === '#' ? '' : c));
  const entries: Entry[] = puzzle.clues.map((clue) => ({
    ...clue,
    cells: [...clue.answer].map(
      (_, i) => clue.row * width + clue.col + i * (clue.direction === 'across' ? 1 : width),
    ),
  }));
  const crossings = solution.map((_, i) => entries.filter((e) => e.cells.includes(i)));
  const numbers = new Map(entries.map((e) => [e.cells[0], e.number]));
  return { ...puzzle, entries, solution, crossings, numbers };
}
export type Board = ReturnType<typeof prepareCrossword>;
export interface Position {
  cursor: number;
  direction: Direction;
  cells: string[];
}
export function entryAt(p: Board, cursor: number, direction: Direction) {
  const group = p.crossings[cursor];
  return group.find((e) => e.direction === direction) ?? group[0];
}
export function initialPosition(p: Board): Position {
  const first = p.entries[0];
  return { cursor: first.cells[0], direction: first.direction, cells: p.solution.map(() => '') };
}
export function progress(p: Board, cells: readonly string[]) {
  const errors = p.solution.flatMap((v, i) => (cells[i] && cells[i] !== v ? [i] : []));
  const total = p.solution.filter(Boolean).length,
    filled = cells.filter(Boolean).length;
  return {
    errors,
    total,
    filled,
    complete: cells.length === p.solution.length && !errors.length && total === filled,
  };
}
export function canResume(p: Board, state: Position) {
  return (
    !!p.solution[state.cursor] &&
    state.cells.length === p.solution.length &&
    state.cells.every((v, i) => v === '' || (!!p.solution[i] && /^[A-Z]$/.test(v))) &&
    !progress(p, state.cells).complete
  );
}
export function selectSquare(
  p: Board,
  state: Position,
  cursor: number,
  preferred: Direction = state.direction,
): Position {
  if (!p.solution[cursor]) return state;
  return { ...state, cursor, direction: entryAt(p, cursor, preferred).direction };
}
export function toggleDirection(p: Board, state: Position) {
  return selectSquare(p, state, state.cursor, state.direction === 'across' ? 'down' : 'across');
}
export function jumpClue(p: Board, state: Position, step: number): Position {
  const i = p.entries.indexOf(entryAt(p, state.cursor, state.direction));
  const next = p.entries[(i + step + p.entries.length) % p.entries.length];
  return selectSquare(
    p,
    state,
    next.cells.find((j) => !state.cells[j]) ?? next.cells[0],
    next.direction,
  );
}
export function arrow(p: Board, state: Position, key: string) {
  const vertical = ['ArrowUp', 'ArrowDown'].includes(key);
  const sign = key === 'ArrowUp' || key === 'ArrowLeft' ? -1 : 1;
  const direction = vertical ? 'down' : 'across';
  const row = Math.floor(state.cursor / p.width);
  for (
    let i = state.cursor + sign * (vertical ? p.width : 1);
    i >= 0 && i < p.solution.length;
    i += sign * (vertical ? p.width : 1)
  ) {
    if (!vertical && Math.floor(i / p.width) !== row) break;
    if (p.solution[i]) return selectSquare(p, state, i, direction);
  }
  return selectSquare(p, state, state.cursor, direction);
}
export function erase(p: Board, state: Position, backspace = true): Position {
  const { cells, cursor, direction } = state;
  const path = entryAt(p, cursor, direction).cells;
  const target = backspace && !cells[cursor] ? path[Math.max(0, path.indexOf(cursor) - 1)] : cursor;
  const next = [...cells];
  next[target] = '';
  return { cursor: target, direction, cells: next };
}
export function typeLetters(p: Board, state: Position, raw: string): Position {
  const letters = normalizeAnswer(raw);
  if (!letters) return state;
  const { cursor, direction } = state;
  const path = entryAt(p, cursor, direction).cells;
  const start = path.indexOf(cursor);
  const cells = [...state.cells];
  let i = start;
  for (const letter of letters) {
    if (i === path.length) break;
    cells[path[i++]] = letter;
  }
  if (i < path.length) return { cells, direction, cursor: path[i] };
  // Pasted text never spills into a different answer. Advance to the next unfinished clue.
  for (let step = 1; step <= p.entries.length; step++) {
    const next = jumpClue(p, { ...state, cells }, step);
    if (!cells[next.cursor]) return next;
  }
  return { cells, direction, cursor: path[path.length - 1] };
}
export function reveal(p: Board, state: Position, word: boolean): Position {
  const cells = [...state.cells];
  const targets = word ? entryAt(p, state.cursor, state.direction).cells : [state.cursor];
  for (const index of targets) cells[index] = p.solution[index];
  return { ...state, cells };
}
