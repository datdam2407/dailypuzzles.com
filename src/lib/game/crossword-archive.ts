import {
  computeClueNumbers,
  normalizeAnswer,
  type CrosswordPuzzle,
  type CrosswordStyle,
  type Direction,
} from './crossword';
import { cryptics, topics, type Locale, type Word } from './crossword-bank';
import { mulberry32, seededShuffle } from './prng';

// A v1 save contains cell offsets and a seed, not the board itself. Preserve the
// old vocabulary order, random draws and cropping so those offsets still match.
type Layout = { size: number; target: number };
const layouts: Record<string, Layout> = {
  'mini-crossword': { size: 5, target: 6 },
  'quick-crossword': { size: 7, target: 9 },
  'classic-crossword': { size: 11, target: 18 },
  'themed-crossword': { size: 9, target: 11 },
  'cryptic-crossword': { size: 8, target: 9 },
  'anagram-crossword': { size: 9, target: 12 },
  'fill-in-crossword': { size: 9, target: 12 },
};

type Definition = { answer: string; displayAnswer: string; clue: string };
type Hook = { definition: Definition; offset: number };
type Slot = Definition & { cells: number[]; direction: Direction };

function vocabulary(words: Word[], size: number, rng: () => number) {
  const eligible = words
    .map(([displayAnswer, clue]) => ({ answer: normalizeAnswer(displayAnswer), displayAnswer, clue }))
    .filter(({ answer }) => answer.length <= size);
  // A seed-specific shortlist prevents a few unusually long words from dominating
  // every edition while leaving enough compatible letters for dense crossings.
  const definitions = seededShuffle(eligible, rng).slice(0, Math.ceil(eligible.length * 0.6));
  const longest = Math.max(...definitions.map(({ answer }) => answer.length));
  const anchors = definitions.filter(({ answer }) => answer.length >= longest - 3);
  const hooks = new Map<string, Hook[]>();
  for (const definition of definitions) {
    [...definition.answer].forEach((letter, offset) => {
      if (!hooks.has(letter)) hooks.set(letter, []);
      hooks.get(letter)!.push({ definition, offset });
    });
  }
  return { anchors, hooks };
}

/** A one-square margin makes neighbor checks safe, including at the ends of rows. */
function interlock({ size, target }: Layout, bank: ReturnType<typeof vocabulary>, rng: () => number) {
  const stride = size + 2;
  const grid = Array<string>(stride ** 2).fill('');
  const used = new Set<string>();
  const slots: Slot[] = [];

  function place(definition: Definition, start: number, step: number) {
    const cells = [...definition.answer].map((letter, i) => {
      const cell = start + i * step;
      grid[cell] = letter;
      return cell;
    });
    slots.push({ ...definition, cells, direction: step === 1 ? 'across' : 'down' });
    used.add(definition.answer);
  }

  // Never put two words end-to-end, overwrite a letter, or create an unclued
  // side run. An occupied cell is legal only as a perpendicular crossing.
  function crossings(answer: string, start: number, step: number): number {
    if (grid[start - step] || grid[start + answer.length * step]) return 0;
    const side = step === 1 ? stride : 1;
    let count = 0;
    for (let i = 0; i < answer.length; i++) {
      const cell = start + i * step;
      if (grid[cell]) {
        if (grid[cell] !== answer[i] || grid[cell - step] || grid[cell + step]) return 0;
        count++;
      } else if (grid[cell - side] || grid[cell + side]) return 0;
    }
    return count;
  }

  const anchor = bank.anchors[Math.floor(rng() * bank.anchors.length)];
  const line = Math.ceil(size / 2) + Math.floor(rng() * 3) - 1;
  const inset = 1 + Math.floor(rng() * (size - anchor.answer.length + 1));
  if (rng() < 0.5) place(anchor, line * stride + inset, 1);
  else place(anchor, inset * stride + line, stride);

  while (slots.length < target) {
    let best: { definition: Definition; start: number; step: number; score: number } | undefined;
    for (const slot of slots) {
      const step = slot.direction === 'across' ? stride : 1;
      for (const cell of slot.cells) {
        if (grid[cell - step] || grid[cell + step]) continue;
        const position = step === 1 ? cell % stride : Math.floor(cell / stride);
        for (const { definition, offset } of bank.hooks.get(grid[cell])!) {
          const { answer } = definition;
          if (position <= offset || position - offset + answer.length - 1 > size || used.has(answer))
            continue;
          const start = cell - offset * step;
          const count = crossings(answer, start, step);
          if (!count) continue;
          const score = count * 7 + answer.length * 0.6 + rng() * 4;
          if (!best || score > best.score) best = { definition, start, step, score };
        }
      }
    }
    if (!best) break;
    place(best.definition, best.start, best.step);
  }
  return slots;
}

/** Fill-ins have no definitions to distinguish equal-length words. Try the most
 * constrained slots first and reject a layout if a second assignment exists. */
function uniqueFill(slots: Slot[]): boolean {
  const choices = slots.map(({ cells }) => ({
    cells,
    words: slots.filter((slot) => slot.answer.length === cells.length).map((slot) => slot.answer),
  }));
  choices.sort((a, b) => a.words.length - b.words.length || b.cells.length - a.cells.length);
  const used = new Set<string>();
  let solutions = 0;
  function search(depth: number, letters: string[]) {
    if (depth === slots.length) {
      solutions++;
      return;
    }
    const { words, cells } = choices[depth];
    for (const word of words) {
      if (used.has(word) || cells.some((cell, i) => letters[cell] && letters[cell] !== word[i]))
        continue;
      const next = letters.slice();
      cells.forEach((cell, i) => (next[cell] = word[i]));
      used.add(word);
      search(depth + 1, next);
      used.delete(word);
      if (solutions > 1) return;
    }
  }
  search(0, []);
  return solutions === 1;
}

function scramble(answer: string, rng: () => number) {
  const mixed = seededShuffle([...answer], rng).join('');
  return mixed === answer ? answer.slice(1) + answer[0] : mixed;
}

/** Recover an in-progress v1 board, not a new edition. Its shape and checking
 * density predate the current editorial constraints for the supplied style. */
export function readArchive(
  slug: string,
  locale: Locale,
  seed: number,
  style: CrosswordStyle,
): CrosswordPuzzle {
  if (!Object.hasOwn(layouts, slug)) throw new RangeError('Unknown archived crossword');
  const layout = layouts[slug];
  const rng = mulberry32(seed);
  const themes = topics[locale];
  const topic = slug === 'themed-crossword' ? themes[Math.floor(rng() * themes.length)] : undefined;
  const fillIn = slug === 'fill-in-crossword';
  const words =
    slug === 'cryptic-crossword' ? cryptics[locale] : (topic?.words ?? themes.flatMap((t) => t.words));
  const bank = vocabulary(words, layout.size, rng);

  // Prefer dense, well-connected grids over the first legal arrangement. The
  // bounded set of attempts uses only the puzzle seed, never wall-clock time.
  let chosen: Slot[] = [];
  let best = 0;
  for (let attempt = 0; attempt < 8; attempt++) {
    const slots = interlock(layout, bank, rng);
    // Removing in reverse insertion order preserves connectivity.
    if (fillIn) while (!uniqueFill(slots)) slots.pop();
    const score = slots.length * 10 + slots.reduce((sum, slot) => sum + slot.cells.length, 0);
    if (score > best) {
      chosen = slots;
      best = score;
    }
  }

  // Crop unused margins, then number shared starting squares only once.
  const stride = layout.size + 2;
  const x = (cell: number) => cell % stride;
  const y = (cell: number) => Math.floor(cell / stride);
  const occupied = chosen.flatMap((slot) => slot.cells);
  const left = Math.min(...occupied.map(x));
  const top = Math.min(...occupied.map(y));
  const width = Math.max(...occupied.map(x)) - left + 1;
  const height = Math.max(...occupied.map(y)) - top + 1;
  const rows = Array.from({ length: height }, () => Array<string>(width).fill('#'));
  for (const { answer, cells } of chosen) {
    cells.forEach((cell, i) => {
      rows[y(cell) - top][x(cell) - left] = answer[i];
    });
  }
  const grid = rows.map((row) => row.join(''));
  const numbers = computeClueNumbers(grid);
  const clues = chosen.map(({ answer, displayAnswer, cells, direction, clue }) => {
    const row = y(cells[0]) - top;
    const col = x(cells[0]) - left;
    const number = numbers.get(`${row},${col}`)!;
    // V1 shuffled the anagram letters in placement order, before clue sorting.
    // A fill-in used a separate word bank; give each slot its own hint instead.
    if (fillIn || slug === 'anagram-crossword') {
      const hint = `${locale === 'vi' ? 'Xếp lại chữ' : 'Unscramble'}: ${scramble(answer, rng)}`;
      clue = fillIn ? hint : `${clue} — ${hint}`;
    }
    return { answer, displayAnswer, clue, direction, row, col, number };
  });
  clues.sort((a, b) =>
    a.direction === b.direction ? a.number - b.number : a.direction === 'across' ? -1 : 1,
  );
  return {
    id: `${slug}-${locale}`,
    style,
    locale,
    title: locale === 'vi' ? 'Ván đã lưu trước đây' : 'Earlier saved puzzle',
    ...(topic && { theme: topic.title }),
    width,
    height,
    grid,
    clues,
  };
}
