import { describe, expect, it } from 'vitest';
import { getDailySeed } from './prng';
import { cryptics, topics } from './crossword-bank';
import { readArchive } from './crossword-archive';
import {
  arrow,
  canResume,
  entryAt,
  initialPosition,
  normalizeAnswer,
  prepareCrossword,
  progress,
  typeLetters,
  type Board,
} from './crossword';

const styles = ['mini', 'quick', 'classic', 'themed', 'cryptic', 'anagram', 'fill-in'] as const;

// Captured with the v1 decoder. Determinism alone wouldn't catch a changed
// layout that silently put a player's saved letters in different squares.
const archivedGrids = {
  en: {
    mini: 'P#OWL/L#C#A/A#E#D/TRAIL/E#N#E',
    quick: '##D###I/SEED##S/T#S#OWL/OVEN##A/R#R#PEN/M#TEA#D/####N##',
    classic:
      '#B#CLOUD###/#E##I##EGG#/DEW#O##S###/##A#N##E##K/B#T##G#RICE/ELEPHANT##T/A#R##R##CAT/V#F##L#R##L/E#A#GIRAFFE/R#L##C#I###/#GLUE##NEST',
    themed: '#S##TRAIL/#T#####S#/WATERFALL/#R###O#A#/#####R#N#/##TIDE#D#/#####S###/####STORM',
    cryptic: '#####HEN/###T#E##/T#BREAD#/E##A#R##/A##I#TAP/PEAL###O/O######T/TRAIN###',
    anagram: 'CRAB####A/A##L##G#P/T##E##I#R/#KANGAROO/#O#D##A#N/CAMEL#F##/#L#R##F##/BAY#POEM#',
    'fill-in': '##DESERT/#N####A#/MOUNTAIN/#T##I#N#/PEN#G#B#/#B#LEMON/DOG#R#W#/#O######/#KETTLE#',
  },
  vi: {
    mini: '##K#S/#THIA/M#I#N/U###H/CAHEO',
    quick: 'D#THUOC/A#####A/TRANG#U/###A##V/#DONGCO/#A#G##N/COM#ONG',
    classic:
      '#####R##R##/###NGUAVAN#/B#C##A##U#O/A#A#####M#N/I#THUNGLUNG/C####U##O##/A##DAIBANG#/THIA#L##G##/#A#O#U#E#S#/#M##SANCHOI/SACH###H#C#',
    themed: '####D#DAT/####O#A#U/##SANHO#Y/####G###E/S###C###T/A#SUONG##/MUA##A###/A#O##N###/C####G###',
    cryptic: '####C###/#NGUAVAN/####V###/DAO#O#M#/U#NUILUA/O#G###A#/N##BANDO/G#####A#',
    anagram: 'BAUTROI#S/###R####A/#GIAOVIEN/#I#N#O##C/SONG#I##H/U#####T#O/T#MATTROI/U###H#A##/#CAVOI###',
    'fill-in':
      '#B###B##R/#A#DUAHAU/#N#A#N##N/#DOITHONG/#O#B#C#U#/##BANHMI#/#V#N#U#L#/SONG#N#U#/#I###GIAY',
  },
};

function checkLayout(puzzle: Board) {
  const { width, height, solution, entries } = puzzle;
  expect(solution).toHaveLength(width * height);
  expect(new Set(entries.map((entry) => entry.answer)).size).toBe(entries.length);
  expect(entries.length).toBeGreaterThanOrEqual(4);
  const reached = new Set(entries[0].cells);
  for (let pass = 0; pass < entries.length; pass++) {
    for (const entry of entries) {
      if (entry.cells.some((cell) => reached.has(cell)))
        entry.cells.forEach((cell) => reached.add(cell));
    }
  }
  expect(reached.size).toBe(solution.filter(Boolean).length);
  const starts = [...new Set(entries.map((entry) => entry.cells[0]))].sort((a, b) => a - b);
  for (const entry of entries) {
    expect(entry.number).toBe(starts.indexOf(entry.cells[0]) + 1);
    expect(entry.answer).toMatch(/^[A-Z]{3,}$/);
    expect(entry.cells.map((index) => solution[index]).join('')).toBe(entry.answer);
    expect(
      entries.some(
        (other) =>
          other.direction !== entry.direction && other.cells.some((cell) => entry.cells.includes(cell)),
      ),
    ).toBe(true);
  }
  // Every run of two or more adjacent white squares must be exactly one clued slot.
  const runs = [];
  for (const step of [1, width]) {
    const next = (index: number) => (step === 1 && index % width === width - 1 ? -1 : index + step);
    for (let start = 0; start < solution.length; start++) {
      if (!solution[start] || (next(start - step) === start && solution[start - step])) continue;
      const cells = [];
      for (let i = start; solution[i]; i = next(i)) cells.push(i);
      if (cells.length > 1) runs.push(cells);
    }
  }
  expect(entries.map((entry) => entry.cells)).toEqual(runs);
}

for (const locale of ['en', 'vi'] as const) {
  describe(`${locale} archived crossword boards`, () => {
    it.each(styles)('recovers the exact connected, numbered %s grid', (variant) => {
      const slug = `${variant}-crossword`;
      const seed = getDailySeed('2026-12-28', `${slug}-${locale}`);
      const style = variant === 'cryptic' ? 'cryptic' : 'quick';
      const data = readArchive(slug, locale, seed, style);
      expect(data).toMatchObject({
        id: `${slug}-${locale}`,
        locale,
        style,
        title: locale === 'vi' ? 'Ván đã lưu trước đây' : 'Earlier saved puzzle',
        grid: archivedGrids[locale][variant].split('/'),
      });
      expect(readArchive(slug, locale, seed, style)).toEqual(data);
      const puzzle = prepareCrossword(data);
      const another = prepareCrossword(readArchive(slug, locale, seed + 1, style));
      expect(another.solution).not.toEqual(puzzle.solution);
      checkLayout(puzzle);
      checkLayout(another);
      expect(puzzle.theme).toBe(
        variant === 'themed' ? (locale === 'en' ? 'Out in nature' : 'Giữa thiên nhiên') : undefined,
      );
      const mixed: string[] = [];
      for (const { answer, displayAnswer, clue } of puzzle.entries) {
        expect(normalizeAnswer(displayAnswer!)).toBe(answer);
        expect(clue.trim()).not.toBe('');
        if (variant === 'cryptic') expect(cryptics[locale]).toContainEqual([displayAnswer, clue]);
        if (variant === 'anagram' || variant === 'fill-in') {
          const label = locale === 'en' ? 'Unscramble: ' : 'Xếp lại chữ: ';
          const [definition, scramble] = clue.split(label);
          expect(Boolean(definition)).toBe(variant === 'anagram');
          expect(scramble).not.toBe(answer);
          expect([...scramble].sort()).toEqual([...answer].sort());
          mixed.push(scramble);
        }
      }
      if (variant === 'anagram') {
        expect(mixed.join(' ')).toBe(
          locale === 'en'
            ? 'BRAC NOROAGKA MECLA AYB OMEP ACT EBEDLNR APRNO IFAFGER LKAAO'
            : 'OTRUBIA VNAGEIIO NGSO TRTIAOM CVIAO RNATG CANSOHI IOG VIO UTUS ATR OHT',
        );
      }
      const { cells: blank, cursor } = initialPosition(puzzle);
      expect(progress(puzzle, blank)).toMatchObject({ complete: false, errors: [], filled: 0 });
      const wrong = [...puzzle.solution];
      wrong[cursor] = wrong[cursor] === 'X' ? 'Y' : 'X';
      expect(progress(puzzle, wrong)).toMatchObject({ complete: false, errors: [cursor] });
      expect(progress(puzzle, puzzle.solution).complete).toBe(true);
    });

    it.each(styles)('can finish %s using the shared player’s auto-advance', (variant) => {
      const puzzle = prepareCrossword(readArchive(`${variant}-crossword`, locale, 982, 'quick'));
      let state = initialPosition(puzzle);
      const maxSteps = puzzle.entries.reduce((count, entry) => count + entry.cells.length, 0);
      for (let i = 0; i < maxSteps && !progress(puzzle, state.cells).complete; i++) {
        state = typeLetters(puzzle, state, puzzle.solution[state.cursor].toLowerCase());
      }
      expect(state.cells).toEqual(puzzle.solution);
    });

    it('has playable clue lengths and literal hidden-word hints', () => {
      const words = [...cryptics[locale], ...topics[locale].flatMap((topic) => topic.words)];
      for (const [word, clue] of words) {
        const answer = normalizeAnswer(word);
        expect(answer).toMatch(/^[A-Z]{3,11}$/);
        expect(clue.trim()).not.toBe('');
        const hidden = clue.match(/“([^”]+)”/)?.[1];
        if (hidden) expect(normalizeAnswer(hidden)).toContain(answer);
      }
    });
  });
}

it('folds Vietnamese keyboard input and pasted phrases into A–Z cells', () => {
  expect(normalizeAnswer('Đường đua, hoa quả!')).toBe('DUONGDUAHOAQUA');
  expect(normalizeAnswer('NƯỚC đá'.normalize('NFD'))).toBe('NUOCDA');
  expect(normalizeAnswer('12? -')).toBe('');
});

// These assignments were verified unique by the original v1 solver. Compare
// the actual saved words, not just whether a new layout also has a solution.
it.each([
  [
    1,
    'PEN ANT ELEPHANT GIRAFFE TEASPOON PEEL NOTE SEED KANGAROO HEN GOAT',
    'SUTU RUNG GAUTRUC HUOU CAUVONG THUNGLUNG RAUMUONG GAO MUC SACH',
  ],
  [
    17,
    'DEW PAN GLOBE TEACHER PANDA WATERFALL EGG PIE COLANDER PENCIL TOAST',
    'TAY CAT THUNGLUNG GIAOVIEN RUNG TUYET BAT DONGCO CHUOI TUDIEN GUNG VIT',
  ],
  [
    22,
    'BASIN BUTTER PENCIL SCISSORS PAPER BAY ZEBRA BAT RECESS RULER ICE SKY',
    'SANCHOI CACHUA GAUTRUC ONG NUI BANHCHUNG GHE GIO DONGCO BUTCHI',
  ],
  [
    560,
    'PENCIL FOG ELEPHANT TOAST DEW KANGAROO HEN NOTEBOOK COLANDER LESSON',
    'BAICAT HOA NGUAVAN GIO BANHCHUNG SUOI NGUA THUNGLUNG RUNG SANCHOI SONG',
  ],
  [
    0xffffffff,
    'APRON LAB KETTLE GIRAFFE WATERFALL ANT RULE LEAF BUS TURTLE DEW OWL',
    'BAUTROI CHIMSE KEO RUA RACHOI ECH BACHTUOC GIAOVIEN MAYXAY HOA',
  ],
] as const)('preserves the unique fill-in assignments at seed %i', (seed, en, vi) => {
  for (const locale of ['en', 'vi'] as const) {
    const puzzle = readArchive('fill-in-crossword', locale, seed, 'quick');
    expect(puzzle.clues.map((c) => c.answer).join(' ')).toBe(locale === 'en' ? en : vi);
  }
});

it('rejects a layout where two words can take either slot', () => {
  // Anagrams and fill-ins had the same layout recipe, but only fill-ins
  // rejected ambiguous banks. Here BAT and BAY differ only at unchecked ends.
  const board = prepareCrossword(readArchive('anagram-crossword', 'en', 26, 'quick'));
  const pair = board.entries.filter((e) => ['BAT', 'BAY'].includes(e.answer));
  expect(pair).toHaveLength(2);
  for (const entry of pair) expect(board.crossings[entry.cells[2]]).toHaveLength(1);
  const alternate = readArchive('fill-in-crossword', 'en', 26, 'quick');
  expect(alternate.clues.map((c) => c.answer).join(' ')).toBe(
    'CLASS TEASPOON KOALA NEST KANGAROO ICE ISLAND PLATE OCEAN BAT',
  );
});

it('moves in both directions, skips blocks, and never wraps across an edge', () => {
  const board = prepareCrossword(readArchive('mini-crossword', 'en', 1615243243, 'coffee-break'));
  expect(board.grid.join('/')).toBe(archivedGrids.en.mini);
  const start = initialPosition(board);
  const move = (cursor: number, key: string) => arrow(board, { ...start, cursor }, key).cursor;
  expect(move(0, 'ArrowRight')).toBe(2);
  expect(move(4, 'ArrowRight')).toBe(4);
  expect(move(3, 'ArrowDown')).toBe(18);
  expect(move(18, 'ArrowUp')).toBe(3);
  expect(move(5, 'ArrowLeft')).toBe(5);
});

it('resumes partial boards, rejecting incompatible, completed or damaged saves', () => {
  const puzzle = prepareCrossword(readArchive('classic-crossword', 'vi', 15, 'american'));
  const state = initialPosition(puzzle);
  const block = puzzle.solution.indexOf('');
  state.cells[state.cursor] = 'A';
  expect(canResume(puzzle, state)).toBe(true);
  expect(canResume(puzzle, { ...state, cells: state.cells.slice(1) })).toBe(false);
  expect(canResume(puzzle, { ...state, cursor: block })).toBe(false);
  expect(canResume(puzzle, { ...state, cells: puzzle.solution })).toBe(false);
  state.cells[block] = 'A';
  expect(canResume(puzzle, state)).toBe(false);
});

it('distinguishes intersecting directions and confines pasted words to one slot', () => {
  const puzzle = prepareCrossword(readArchive('quick-crossword', 'vi', 2, 'quick'));
  const across = puzzle.entries[0];
  const cross = across.cells.find((c) => puzzle.crossings[c].length === 2)!;
  expect(entryAt(puzzle, cross, 'across')).toBe(across);
  expect(entryAt(puzzle, cross, 'down').direction).toBe('down');
  const blank = initialPosition(puzzle);
  const next = typeLetters(puzzle, blank, `${across.displayAnswer} EXTRA`);
  expect(next.cells.filter(Boolean).join('')).toBe(across.answer);
  expect(blank.cells.some(Boolean)).toBe(false);
  expect(typeLetters(puzzle, blank, '!!!')).toBe(blank);
});

it('does not guess a board for an unknown v1 slug', () => {
  expect(() => readArchive('unknown-crossword', 'en', 1, 'quick')).toThrow(RangeError);
});
