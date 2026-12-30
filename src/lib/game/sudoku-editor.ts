import { editSudoku, type SudokuPuzzle } from './sudoku';

export interface Position {
  cells: readonly string[];
  notes: readonly string[];
  cursor: number;
}
export interface History {
  past: Position[];
  present: Position;
  future: Position[];
}

export function newBoard(
  cells: readonly string[],
  cursor = cells.indexOf(''),
  notes?: readonly string[],
): History {
  return {
    past: [],
    present: { cells, cursor: Math.max(0, cursor), notes: notes ?? cells.map(() => '') },
    future: [],
  };
}

// Snapshot the candidate eliminations with the digit so one Undo restores both.
export function place(
  puzzle: SudokuPuzzle,
  history: History,
  index: number,
  digit: string,
  pencil: boolean,
): History {
  const { cells, notes } = history.present;
  if (puzzle.givens[index] !== '' || (digit && !puzzle.digits.includes(digit))) return history;
  const nextNotes = [...notes];
  let nextCells = cells;
  if (pencil && digit) {
    if (cells[index]) return history;
    const current = notes[index];
    nextNotes[index] = current.includes(digit)
      ? current.replace(digit, '')
      : [...current, digit].sort().join('');
  } else {
    nextCells = editSudoku(puzzle, cells, index, digit);
    if (nextCells === cells && !notes[index]) return history;
    nextNotes[index] = '';
    if (digit) for (const peer of puzzle.peers[index]) nextNotes[peer] = notes[peer].replace(digit, '');
  }
  return {
    past: [...history.past.slice(-149), { ...history.present, cursor: index }],
    present: { cells: nextCells, notes: nextNotes, cursor: index },
    future: [],
  };
}

export function travel(history: History, direction: 'undo' | 'redo'): History {
  const { past, present, future } = history;
  if (direction === 'undo') {
    const previous = past.at(-1);
    return previous
      ? { past: past.slice(0, -1), present: previous, future: [...future, present] }
      : history;
  }
  const next = future.at(-1);
  return next ? { past: [...past, present], present: next, future: future.slice(0, -1) } : history;
}

/** SVG viewBox uses 100 units per cell. Draw each shared boundary only once. */
export function regionLines({ regions, size }: Pick<SudokuPuzzle, 'regions' | 'size'>) {
  return regions
    .map((region, i) => {
      const x = (i % size) * 100,
        y = Math.floor(i / size) * 100;
      return (
        (x && regions[i - 1] !== region ? `M${x} ${y}v100` : '') +
        (y && regions[i - size] !== region ? `M${x} ${y}h100` : '')
      );
    })
    .join('');
}

/** Trace exposed cage edges inwards. Extend the adjoining runs at a
 * reentrant corner so the dashed lines meet even in an L-shaped cage. */
export function cageOutline(cells: readonly number[], size: number) {
  const inset = 7;
  return cells
    .map((i) => {
      const c = i % size,
        r = Math.floor(i / size),
        x = c * 100,
        y = r * 100;
      const has = (dx: number, dy: number) =>
        c + dx >= 0 && c + dx < size && cells.includes((r + dy) * size + c + dx);
      const end = (dx: number, dy: number, ax: number, ay: number) =>
        !has(dx, dy) ? inset : has(dx + ax, dy + ay) ? -inset : 0;
      const path: string[] = [];
      for (const d of [-1, 1]) {
        const offset = d === -1 ? inset : 100 - inset;
        if (!has(0, d)) path.push(`M${x + end(-1, 0, 0, d)} ${y + offset}H${x + 100 - end(1, 0, 0, d)}`);
        if (!has(d, 0)) path.push(`M${x + offset} ${y + end(0, -1, d, 0)}V${y + 100 - end(0, 1, d, 0)}`);
      }
      return path.join('');
    })
    .join('');
}
