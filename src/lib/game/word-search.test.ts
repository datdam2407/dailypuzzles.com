import { describe, expect, it, vi } from 'vitest';
import {
  createWordSearch,
  findWord,
  normalizeWord,
  selectionPath,
  sizes,
  themes,
  wordBanks,
  type FoundWord,
  type WordSearch,
} from './word-search';

// Search the finished board independently of the generator or its direction table.
function locate({ size, grid }: WordSearch, word: string) {
  for (let start = 0; start < grid.length; start++) {
    if (grid[start] !== word[0]) continue;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue;
        if (size < 12 && (dy < 0 || (dy === 0 && dx < 0))) continue;
        if (size === 8 && dx !== 0 && dy !== 0) continue;
        const path: number[] = [];
        for (let i = 0; i < word.length; i++) {
          const x = (start % size) + i * dx;
          const y = Math.floor(start / size) + i * dy;
          const index = y * size + x;
          if (x < 0 || x >= size || y < 0 || y >= size || grid[index] !== word[i]) break;
          path.push(index);
        }
        if (path.length === word.length) return path;
      }
    }
  }
  throw new Error(`Missing ${word} on ${size}×${size} board: ${grid.join('')}`);
}

describe('Word Search', () => {
  it('preserves Vietnamese labels while joining syllables and folding Đ and accents', () => {
    expect(normalizeWord('Đu đủ')).toBe('DUDU');
    expect(normalizeWord('Thước kẻ'.normalize('NFD'))).toBe('THUOCKE');
    expect(normalizeWord('Đường')).toBe('DUONG');
    expect(themes).toHaveLength(5);
    for (const theme of themes) {
      for (const locale of ['en', 'vi'] as const) {
        const words = wordBanks[theme][locale].map(normalizeWord);
        expect(words.filter((letters) => letters.length <= 8).length).toBeGreaterThanOrEqual(12);
        expect(new Set(words).size).toBe(words.length);
        expect(words.every((letters) => /^[A-Z]{3,12}$/.test(letters))).toBe(true);
      }
    }
  });

  for (const locale of ['en', 'vi'] as const) {
    for (const theme of themes) {
      it.each(sizes)(`${locale} ${theme}, size %i: every target can be found in 64 editions`, (size) => {
        for (let seed = 0; seed < 64; seed++) {
          const date = new Date(Date.UTC(2026, 0, 1 + seed)).toISOString().slice(0, 10);
          const puzzle = createWordSearch(locale, theme, size, 'daily', date);
          expect(puzzle.grid).toHaveLength(size * size);
          expect(puzzle.grid.every((cell) => /^[A-Z]$/.test(cell))).toBe(true);
          expect(puzzle.words).toHaveLength(size - 2);
          const found: FoundWord[] = [];
          for (const { label, letters } of puzzle.words) {
            const path = locate(puzzle, letters);
            const match = findWord(puzzle, found, path[0], path[path.length - 1]);
            if (!match || match.label !== label || match.path.join() !== path.join()) {
              throw new Error(`Could not select ${label} on ${date}`);
            }
            found.push(match);
          }
          expect(found).toHaveLength(puzzle.words.length);
        }
      });
    }
  }

  it('repeats a Daily board for the same local date and changes it the next day', () => {
    const daily = (date: string) => createWordSearch('vi', 'school', 12, 'daily', date);
    expect(daily('2026-12-31')).toEqual(daily('2026-12-31'));
    expect(daily('2027-01-01')).not.toEqual(daily('2026-12-31'));
  });

  it('draws fresh Unlimited boards even when starting in the same millisecond', () => {
    const clock = vi.spyOn(Date, 'now').mockReturnValue(1234);
    const random = vi.spyOn(Math, 'random').mockReturnValueOnce(0.2).mockReturnValueOnce(0.8);
    try {
      const play = () => createWordSearch('en', 'animals', 10, 'unlimited', '2026-12-28');
      expect(play()).not.toEqual(play());
    } finally {
      clock.mockRestore();
      random.mockRestore();
    }
  });

  it('adds diagonal and reverse directions only at the appropriate levels', () => {
    expect(selectionPath(8, 0, 3)).toEqual([0, 1, 2, 3]);
    expect(selectionPath(8, 7, 31)).toEqual([7, 15, 23, 31]);
    expect(selectionPath(8, 0, 18)).toEqual([]);
    expect(selectionPath(8, 3, 0)).toEqual([]);
    expect(selectionPath(10, 0, 22)).toEqual([0, 11, 22]);
    expect(selectionPath(10, 9, 27)).toEqual([9, 18, 27]);
    expect(selectionPath(10, 22, 0)).toEqual([]);
    expect(selectionPath(10, 22, 20)).toEqual([]);
    expect(selectionPath(12, 26, 0)).toEqual([26, 13, 0]);
    expect(selectionPath(12, 26, 24)).toEqual([26, 25, 24]);
    expect(selectionPath(12, 26, 2)).toEqual([26, 14, 2]);
  });

  it('rejects wrapped, crooked, empty and out-of-range lines', () => {
    for (const [start, end] of [
      [7, 8],
      [5, 15],
      [3, 3],
      [-1, 5],
      [0, 64],
      [0.2, 2.2],
    ]) {
      expect(selectionPath(8, start, end)).toEqual([]);
    }
  });

  it('accepts an alternate occurrence without double-counting it or blocking intersections', () => {
    const puzzle: WordSearch = {
      size: 8,
      grid: [...('CATXXCAT' + 'XRXXXXXX' + 'XTXXXXXX' + 'X'.repeat(40))],
      words: [
        { label: 'Cat', letters: 'CAT' },
        { label: 'Art', letters: 'ART' },
      ],
    };
    const first = { label: 'Cat', path: [0, 1, 2] };
    expect(findWord(puzzle, [], 5, 7)?.label).toBe('Cat');
    expect(findWord(puzzle, [], 0, 2)).toEqual(first);
    expect(findWord(puzzle, [first], 5, 7)).toBeUndefined();
    expect(findWord(puzzle, [first], 1, 17)?.path).toEqual([1, 9, 17]);
    expect(findWord(puzzle, [], 0, 3)).toBeUndefined();
  });
});
