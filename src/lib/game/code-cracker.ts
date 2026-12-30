import { createSeededRng, getTodayDateString, mulberry32, seededInt, seededShuffle } from './prng';
import type { GameMode, Locale } from './runtime';
import type { PuzzleSave } from './storage';

// Six finished, hand-set crosswords. Each row is written left to right; # is a
// block. The only variation within a layout is its numbering and initial letters.
const templates: Record<Locale, string[][]> = {
  en: [
    [
      'FARM#DEER',
      'O###B###I',
      'ROW#A#T#V',
      'E#I#L#O#E',
      'SUNFLOWER',
      'T#D#O#E#S',
      '##O#O#R#I',
      '##WIN###D',
      '#####CAKE',
    ],
    [
      '##PUBLISH',
      '##I#A####',
      'J#L#LILAC',
      'A#L#C#E#H',
      'CHOCOLATE',
      'K#W#N#T#E',
      'E###Y#H#S',
      'TREE##EYE',
      '######R##',
    ],
    [
      '##PIN#SAD',
      'B#A###U#O',
      'AIR#K#S#L',
      'N#A#E#H#P',
      'JELLYFISH',
      'O#L#H###I',
      '##EMOTION',
      '##L#L####',
      '####EARTH',
    ],
  ],
  vi: [
    // Thịt, học, cáo, bánh chưng, ô tô, sân. Hòa bình, chồng, đại cương, cầu vồng, trống.
    [
      '#####THIT',
      'HOC#D###R',
      'O#H#A#CAO',
      'A#O#I#A#N',
      'BANHCHUNG',
      'I#G#U#V##',
      'N###OTO##',
      'H#SAN#N##',
      '####G#G##',
    ],
    // Bút, chó, táo, thung lũng, thỏ, bàn ăn. Mặt trời, chuột, đồng hồ, thư viện, trọng tài.
    [
      '######BUT',
      'M###D###R',
      'A#CHO#TAO',
      'T#H#N#H#N',
      'THUNGLUNG',
      'R#O#H#V#T',
      'O#THO#I#A',
      'I#####E#I',
      '##BANAN##',
    ],
    // Biển, anh, khung cảnh, mai, oai, đường. Bánh kem, muối, cây gạo, hoa hồng, bánh mì.
    [
      'BIEN#####',
      'A###C###B',
      'N###ANH#A',
      'H#M#Y#O#N',
      'KHUNGCANH',
      'E#O#A#H#M',
      'MAI#O#OAI',
      '######N##',
      '##DUONG##',
    ],
  ],
};

export type NumberGrid = {
  seed: number;
  template: number;
  size: number;
  solution: string[];
  numbers: number[];
  initial: string[];
  cursor: number;
  total: number;
};

/** Persist the actual derived seed so an Unlimited board survives a reload too. */
export function codeSeed(mode: GameMode, date: string): number {
  return seededInt(createSeededRng(mode, 'code-cracker', date), 0, 0xffffffff);
}

export function createNumberGrid(locale: Locale, seed: number): NumberGrid {
  const rng = mulberry32(seed);
  const template = seededInt(rng, 0, templates[locale].length - 1);
  const rows = templates[locale][template];
  const solution = [...rows.join('')].map((c) => (c === '#' ? '' : c));
  const alphabet = seededShuffle([...new Set(solution.filter(Boolean))], rng);
  const numbers = solution.map((letter) => alphabet.indexOf(letter) + 1);
  // Prefer repeated letters so the three givens visibly demonstrate the rule.
  const repeats = alphabet.filter((letter) => solution.indexOf(letter) !== solution.lastIndexOf(letter));
  const starters = seededShuffle(repeats, rng).slice(0, 3);
  const initial = solution.map((c) => (starters.includes(c) ? c : ''));
  const cursor = numbers.findIndex((n, i) => n && !initial[i]);
  return {
    seed,
    template,
    size: rows.length,
    solution,
    numbers,
    initial,
    cursor,
    total: alphabet.length,
  };
}

export function singleLetter(value: string): string | null {
  const letter = value
    .normalize('NFD')
    .toUpperCase()
    .replace(/\p{Mark}/gu, '')
    .replace('Đ', 'D');
  return /^[A-Z]$/.test(letter) ? letter : null;
}

/** A letter can belong to only one number. A rejected edit leaves state intact. */
export function placeLetter(grid: NumberGrid, cells: string[], cursor: number, value: string): string[] {
  const selected = grid.numbers[cursor];
  if (!selected || grid.initial[cursor]) return cells;
  const letter = value === '' ? '' : singleLetter(value);
  if (letter === null || cells[cursor] === letter || (letter && cells.includes(letter))) return cells;
  return cells.map((c, i) => (grid.numbers[i] === selected ? letter : c));
}

/** Only reveal a letter from this template, freeing it if guessed elsewhere. */
export function revealLetter(grid: NumberGrid, cells: string[], cursor: number): string[] {
  const letter = grid.solution[cursor];
  if (!letter || cells[cursor] === letter) return cells;
  return cells.map((c, i) => (grid.solution[i] === letter ? letter : c === letter ? '' : c));
}

export function checkGrid(grid: NumberGrid, cells: string[]) {
  const wrong = new Set<number>();
  const filled = new Set<number>();
  cells.forEach((c, i) => {
    if (!c) return;
    filled.add(grid.numbers[i]);
    if (grid.solution[i] !== c) wrong.add(grid.numbers[i]);
  });
  return {
    wrong: [...wrong],
    filled: filled.size,
    complete: grid.solution.every((c, i) => c === cells[i]),
  };
}

/** Check the saved assignments, never trust a cached answer or count. */
export function restoreNumberGrid(locale: Locale, save: PuzzleSave): NumberGrid | null {
  if (save.kind !== 'code-cracker' || !['daily', 'unlimited'].includes(save.mode)) return null;
  const { date, seed, cells, cursor } = save;
  const noon = new Date(`${date}T12:00:00`);
  if (!Number.isFinite(noon.getTime()) || getTodayDateString(noon) !== date) return null;
  if (
    !Number.isInteger(seed) ||
    seed < 0 ||
    seed > 0xffffffff ||
    (save.mode === 'daily' && codeSeed('daily', date) !== seed)
  )
    return null;
  const grid = createNumberGrid(locale, seed);
  if (
    !Number.isInteger(cursor) ||
    !grid.numbers[cursor] ||
    !Array.isArray(cells) ||
    cells.length !== grid.solution.length
  )
    return null;
  const assignments = new Map<number, string>();
  const letters = new Set<string>();
  for (let i = 0; i < cells.length; i++) {
    const c = cells[i],
      n = grid.numbers[i];
    if (
      typeof c !== 'string' ||
      !/^[A-Z]?$/.test(c) ||
      (!n && c) ||
      (grid.initial[i] && c !== grid.initial[i])
    )
      return null;
    if (assignments.has(n)) {
      if (assignments.get(n) !== c) return null;
    } else {
      if (c && letters.has(c)) return null;
      assignments.set(n, c);
      if (c) letters.add(c);
    }
  }
  return checkGrid(grid, cells).complete ? null : grid;
}

export function moveNumberCursor(grid: NumberGrid, cursor: number, key: string): number {
  const horizontal = key === 'ArrowRight' || key === 'ArrowLeft';
  const step = (horizontal ? 1 : grid.size) * (key === 'ArrowUp' || key === 'ArrowLeft' ? -1 : 1);
  for (let i = cursor + step; i >= 0 && i < grid.numbers.length; i += step) {
    if (horizontal && Math.floor(i / grid.size) !== Math.floor(cursor / grid.size)) break;
    if (grid.numbers[i]) return i;
  }
  return cursor;
}

export function nextNumber(grid: NumberGrid, cells: string[], cursor: number): number {
  for (let offset = 1; offset <= grid.total; offset++) {
    const n = ((grid.numbers[cursor] + offset - 1) % grid.total) + 1;
    const i = grid.numbers.indexOf(n);
    if (!cells[i]) return i;
  }
  return cursor;
}

/** Relaxed view repeats only what is visible along the selected row and column. */
export function wordPatterns(grid: NumberGrid, cells: string[], cursor: number): string[] {
  return [1, grid.size]
    .map((step) => {
      const sameLine = (i: number) =>
        step > 1 || Math.floor(i / grid.size) === Math.floor(cursor / grid.size);
      let start = cursor;
      while (sameLine(start - step) && grid.numbers[start - step]) start -= step;
      const letters = [];
      for (let i = start; sameLine(i) && grid.numbers[i]; i += step) letters.push(cells[i] || '·');
      return letters.join('');
    })
    .filter((s) => s.length > 1);
}
