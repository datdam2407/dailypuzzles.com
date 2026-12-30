import { createSeededRng, seededInt, seededShuffle } from './prng';
import type { GameMode, Locale } from './runtime';

export const themes = ['animals', 'fruit', 'outdoors', 'school', 'travel'] as const;
export const sizes = [8, 10, 12] as const;
export type Theme = (typeof themes)[number];
export type Size = (typeof sizes)[number];

export const themeNames: Record<Theme, Record<Locale, string>> = {
  animals: { en: 'Animals', vi: 'Động vật' },
  fruit: { en: 'Fruit', vi: 'Trái cây' },
  outdoors: { en: 'Outdoors', vi: 'Thiên nhiên' },
  school: { en: 'School', vi: 'Trường học' },
  travel: { en: 'Travel', vi: 'Du lịch' },
};

export const wordBanks: Record<Theme, Record<Locale, readonly string[]>> = {
  animals: {
    en: [
      'Tiger',
      'Owl',
      'Otter',
      'Zebra',
      'Bear',
      'Duck',
      'Rabbit',
      'Fox',
      'Koala',
      'Frog',
      'Panda',
      'Whale',
      'Snail',
      'Goat',
      'Mouse',
      'Horse',
    ],
    vi: [
      'Mèo',
      'Thỏ',
      'Gấu',
      'Hươu',
      'Chim sẻ',
      'Voi',
      'Cá voi',
      'Ngựa',
      'Sư tử',
      'Sóc',
      'Báo',
      'Chó',
      'Khỉ',
      'Rùa',
      'Rái cá',
      'Chim cú',
    ],
  },
  fruit: {
    en: [
      'Melon',
      'Pear',
      'Apple',
      'Banana',
      'Orange',
      'Kiwi',
      'Grape',
      'Mango',
      'Peach',
      'Cherry',
      'Plum',
      'Papaya',
      'Lemon',
      'Guava',
      'Apricot',
      'Coconut',
    ],
    vi: [
      'Xoài',
      'Chuối',
      'Dưa hấu',
      'Đu đủ',
      'Dâu tây',
      'Thanh long',
      'Cam',
      'Bưởi',
      'Chanh',
      'Nho',
      'Đào',
      'Mận',
      'Sầu riêng',
      'Chôm chôm',
      'Nhãn',
      'Dừa',
    ],
  },
  outdoors: {
    en: [
      'River',
      'Leaf',
      'Forest',
      'Cloud',
      'Ocean',
      'Stone',
      'Hill',
      'Rain',
      'Pond',
      'Grass',
      'Lake',
      'Tree',
      'Snow',
      'Wind',
      'Sun',
      'Flower',
    ],
    vi: [
      'Suối',
      'Biển',
      'Rừng',
      'Sông',
      'Mây',
      'Cầu vồng',
      'Thác',
      'Mưa',
      'Nắng',
      'Đồi',
      'Núi',
      'Gió',
      'Đá cuội',
      'Bầu trời',
      'Cồn cát',
      'Hoa sen',
    ],
  },
  school: {
    en: [
      'Book',
      'Pen',
      'Desk',
      'Ruler',
      'Chalk',
      'Map',
      'Paper',
      'Eraser',
      'Bell',
      'Brush',
      'Globe',
      'Crayon',
      'Lunch',
      'Art',
      'Math',
      'Music',
    ],
    vi: [
      'Sách',
      'Phấn',
      'Bút chì',
      'Thước kẻ',
      'Bảng',
      'Ghế',
      'Hộp bút',
      'Bài tập',
      'Cặp',
      'Lớp',
      'Mực',
      'Giấy',
      'Toán',
      'Âm nhạc',
      'Bản đồ',
      'Cô giáo',
    ],
  },
  travel: {
    en: [
      'Train',
      'Bus',
      'Ticket',
      'Boat',
      'Plane',
      'Beach',
      'Tent',
      'Hotel',
      'City',
      'Map',
      'Bridge',
      'Taxi',
      'Bike',
      'Road',
      'Island',
      'Port',
    ],
    vi: [
      'Xe đạp',
      'Tàu',
      'Máy bay',
      'Bến xe',
      'Ba lô',
      'Du thuyền',
      'Lều',
      'Xe buýt',
      'Đường',
      'Hải đăng',
      'Đảo',
      'Bãi biển',
      'Va li',
      'Sân bay',
      'Bản đồ',
      'Khách sạn',
    ],
  },
};

/** Keep the original label for the list. Đ is a separate letter, not a combining mark. */
export function normalizeWord(label: string): string {
  return label
    .toUpperCase()
    .normalize('NFD')
    .replace(/Đ/g, 'D')
    .replace(/[^A-Z]/g, '');
}

export interface WordSearch {
  size: Size;
  grid: string[];
  words: { label: string; letters: string }[];
}

// Column and row steps, ordered so each level extends the previous one.
const steps = [
  [1, 0],
  [0, 1],
  [1, 1],
  [-1, 1],
  [-1, 0],
  [0, -1],
  [1, -1],
  [-1, -1],
] as const;
const directionCount = { 8: 2, 10: 4, 12: 8 };

/** Row-major indices, with no row wrapping, bends or skipping letters. */
export function selectionPath(size: Size, start: number, end: number): number[] {
  if (![start, end].every((i) => Number.isInteger(i) && i >= 0 && i < size * size) || start === end)
    return [];
  const x = (end % size) - (start % size);
  const y = Math.floor(end / size) - Math.floor(start / size);
  const distance = Math.max(Math.abs(x), Math.abs(y));
  const direction = steps.findIndex(([dx, dy]) => dx * distance === x && dy * distance === y);
  if (direction < 0 || direction >= directionCount[size]) return [];
  const stride = Math.sign(x) + size * Math.sign(y);
  return Array.from({ length: distance + 1 }, (_, i) => start + i * stride);
}

/** Try every start for each permitted direction before discarding a partial board. */
function placeWords(size: Size, words: WordSearch['words'], rng: () => number): string[] | undefined {
  const grid = Array<string>(size * size).fill('');
  const directions = seededShuffle(steps.slice(0, directionCount[size]), rng);
  const starts = Array.from(grid.keys());
  for (const { letters } of words) {
    const shuffled = seededShuffle(starts, rng);
    let placed = false;
    for (const [dx, dy] of directions) {
      const stride = dx + dy * size;
      const start = shuffled.find((i) => {
        const x = (i % size) + dx * (letters.length - 1);
        const y = Math.floor(i / size) + dy * (letters.length - 1);
        if (x < 0 || x >= size || y < 0 || y >= size) return false;
        for (let j = 0; j < letters.length; j++) {
          const cell = grid[i + j * stride];
          if (cell && cell !== letters[j]) return false;
        }
        return true;
      });
      if (start === undefined) continue;
      for (let j = 0; j < letters.length; j++) grid[start + j * stride] = letters[j];
      placed = true;
      break;
    }
    if (!placed) return undefined;
    // Give each orientation a turn rather than favoring horizontal words.
    directions.push(...directions.splice(0, 1));
  }
  return grid;
}

export function createWordSearch(
  locale: Locale,
  theme: Theme,
  size: Size,
  mode: GameMode,
  date: string,
): WordSearch {
  const rng = createSeededRng(mode, `word-search:${locale}:${theme}:${size}`, date);
  const words = seededShuffle(wordBanks[theme][locale], rng)
    .map((label) => ({ label, letters: normalizeWord(label) }))
    .filter(({ letters }) => letters.length <= size)
    .slice(0, size - 2);
  const longestFirst = [...words].sort((a, b) => b.letters.length - a.letters.length);
  let grid: string[] | undefined;
  for (let attempt = 0; attempt < 4 && !grid; attempt++) grid = placeWords(size, longestFirst, rng);
  if (!grid) {
    // At most size - 2 words, all of length <= size. A distinct row per word always fits.
    const rows = seededShuffle(
      Array.from({ length: size }, (_, i) => i),
      rng,
    );
    grid = Array<string>(size * size).fill('');
    for (const [i, { letters }] of words.entries()) {
      const start = rows[i] * size + seededInt(rng, 0, size - letters.length);
      grid.splice(start, letters.length, ...letters);
    }
  }
  const alphabet = locale === 'vi' ? 'ABCDEGHIKLMNOPQRSTUVXY' : 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  return {
    size,
    words,
    grid: grid.map((cell) => cell || alphabet[seededInt(rng, 0, alphabet.length - 1)]),
  };
}

export interface FoundWord {
  label: string;
  path: number[];
}

/** Accept a second valid occurrence created by filler, but award each word only once. */
export function findWord(
  puzzle: WordSearch,
  found: FoundWord[],
  start: number,
  end: number,
): FoundWord | undefined {
  const path = selectionPath(puzzle.size, start, end);
  const spelling = path.map((i) => puzzle.grid[i]).join('');
  const word = puzzle.words.find(({ letters }) => letters === spelling);
  if (!word || found.some(({ label }) => label === word.label)) return;
  return { label: word.label, path };
}
