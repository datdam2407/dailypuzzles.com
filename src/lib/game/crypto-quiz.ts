import { seededShuffle } from './prng';
import type { Locale } from './runtime';

interface Proverb {
  readonly text: string;
  readonly attribution: string;
}

// Traditional sayings, not excerpts from modern translations. Keep the original spelling for results.
export const proverbs: Record<Locale, readonly Proverb[]> = {
  en: [
    'Out of sight, out of mind.',
    'A bird in the hand is worth two in the bush.',
    'Many hands make light work.',
    'All is fair in love and war.',
    'Easy come, easy go.',
    'Rome was not built in a day.',
    'No news is good news.',
    'As you sow, so shall you reap.',
    'Time and tide wait for no man.',
    'Well begun is half done.',
    'Haste makes waste.',
    'Every dog has his day.',
    'Live and let live.',
    'When the cat’s away, the mice will play.',
    'All’s well that ends well.',
  ].map((text) => ({ text, attribution: 'Traditional English proverb' })),
  vi: [
    'Có công mài sắt, có ngày nên kim.',
    'Ăn quả nhớ kẻ trồng cây.',
    'Uống nước nhớ nguồn.',
    'Đi một ngày đàng, học một sàng khôn.',
    'Lá lành đùm lá rách.',
    'Gần mực thì đen, gần đèn thì sáng.',
    'Có chí thì nên.',
    'Đói cho sạch, rách cho thơm.',
    'Một con ngựa đau, cả tàu bỏ cỏ.',
    'Ăn trông nồi, ngồi trông hướng.',
    'Đất lành chim đậu.',
    'Tốt gỗ hơn tốt nước sơn.',
    'Học thầy không tày học bạn.',
    'Kiến tha lâu cũng đầy tổ.',
    'Chớ thấy sóng cả mà ngã tay chèo.',
  ].map((text) => ({ text, attribution: 'Tục ngữ Việt Nam' })),
};

type Letters = Readonly<Record<string, string>>;

export interface CryptoQuiz {
  readonly proverb: Proverb;
  readonly board: string;
  readonly answers: Letters;
  readonly counts: readonly { symbol: string; count: number }[];
  readonly guesses: Letters;
  readonly revealed: readonly string[];
  readonly notice?: 'invalid' | 'same' | 'used' | 'revealed' | 'displaced';
  readonly check?: { missing: number; wrong: string[]; score?: number };
}

/** Generate only from the built-in bank. Each letter gets the next tile in a shuffled ring,
 * so even an unchanged shuffle gives every letter a different, unique tile. */
export function createCryptoQuiz(locale: Locale, rng: () => number, previous?: Proverb): CryptoQuiz {
  const pool = proverbs[locale].filter((entry) => entry !== previous);
  const proverb = pool[Math.floor(rng() * pool.length)];
  const letters = seededShuffle([...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'], rng);
  const tiles: Record<string, string> = {};
  const answers: Record<string, string> = {};
  letters.forEach((letter, index) => {
    const symbol = letters[(index + 1) % letters.length];
    tiles[letter] = symbol;
    answers[symbol] = letter;
  });

  const phrase = proverb.text.toUpperCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('Đ', 'D');
  const totals: Record<string, number> = {};
  const board = [...phrase]
    .map((letter) => {
      const symbol = tiles[letter];
      if (!symbol) return letter;
      totals[symbol] = (totals[symbol] ?? 0) + 1;
      return symbol;
    })
    .join('');
  const counts = Object.entries(totals)
    .map(([symbol, count]) => ({ symbol, count }))
    .sort((a, b) => b.count - a.count);
  return { proverb, board, answers, counts, guesses: {}, revealed: [] };
}

export type CryptoQuizMove =
  | { type: 'guess'; symbol: string; letter: string }
  | { type: 'reveal'; symbol: string }
  | { type: 'check' };

/** Players edit one shared slot per symbol. Only an explicit final check can finish a round. */
export function updateCryptoQuiz(round: CryptoQuiz, move: CryptoQuizMove): CryptoQuiz {
  if (round.check?.score !== undefined) return round;
  const { counts, answers, guesses, revealed } = round;
  if (move.type === 'check') {
    const missing = counts.length - Object.keys(guesses).length;
    const wrong = Object.keys(guesses).filter((symbol) => guesses[symbol] !== answers[symbol]);
    const score =
      missing || wrong.length ? undefined : Math.round(100 * (1 - revealed.length / counts.length));
    return { ...round, check: { missing, wrong, score }, notice: undefined };
  }

  const { symbol } = move;
  if (!counts.some((tile) => tile.symbol === symbol) || revealed.includes(symbol)) return round;
  const next = { ...round, check: undefined, notice: undefined };
  const letter = move.type === 'reveal' ? answers[symbol] : move.letter.toUpperCase();
  const prior = Object.keys(guesses).find((key) => key !== symbol && guesses[key] === letter);
  const edited = { ...guesses };
  if (move.type === 'reveal') {
    // A tentative choice elsewhere must not prevent a reveal or leave duplicate assignments.
    if (prior) delete edited[prior];
    return {
      ...next,
      guesses: { ...edited, [symbol]: letter },
      revealed: [...revealed, symbol],
      notice: prior ? 'displaced' : 'revealed',
    };
  }
  if (!letter) delete edited[symbol];
  else {
    if (!/^[a-zA-Z]$/.test(move.letter)) return { ...next, notice: 'invalid' };
    if (symbol === letter) return { ...next, notice: 'same' };
    if (prior) return { ...next, notice: 'used' };
    edited[symbol] = letter;
  }
  return { ...next, guesses: edited };
}
