import { describe, expect, it } from 'vitest';
import { createCryptoQuiz, proverbs, updateCryptoQuiz, type CryptoQuiz } from './crypto-quiz';
import { createSeededRng, getTodayDateString } from './prng';

function daily(locale: 'en' | 'vi', date = '2026-12-28') {
  return createCryptoQuiz(locale, createSeededRng('daily', 'crypto-quiz', date));
}

function fill(round: CryptoQuiz) {
  for (const { symbol } of round.counts) {
    round = updateCryptoQuiz(round, { type: 'guess', symbol, letter: round.answers[symbol] });
  }
  return round;
}

function verifyBoard(round: CryptoQuiz) {
  const { answers, board, counts, proverb } = round;
  const alphabet = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
  expect(Object.keys(answers).sort()).toEqual(alphabet);
  expect(Object.values(answers).sort()).toEqual(alphabet);
  expect(alphabet.every((letter) => answers[letter] !== letter)).toBe(true);
  expect(board).toMatch(/^[A-Z ,.’]+$/);
  const normalized = proverb.text
    .toUpperCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replaceAll('Đ', 'D');
  expect([...board].map((symbol) => answers[symbol] ?? symbol).join('')).toBe(normalized);
  const occurrences = [...board].filter((ch) => answers[ch]);
  expect(new Set(counts.map((item) => item.symbol))).toEqual(new Set(occurrences));
  expect(counts).toHaveLength(new Set(occurrences).size);
  expect(
    counts.every(
      ({ symbol, count }, index) =>
        count === occurrences.filter((ch) => ch === symbol).length &&
        (!index || count <= counts[index - 1].count),
    ),
  ).toBe(true);
}

for (const locale of ['en', 'vi'] as const) {
  describe(`Crypto Quiz · ${locale}`, () => {
    it('includes fifteen different traditional proverbs, each playable with its own original spelling', () => {
      const bank = proverbs[locale];
      expect(bank).toHaveLength(15);
      expect(new Set(bank.map((item) => item.text)).size).toBe(15);
      bank.forEach((proverb, index) => {
        expect(proverb.attribution).toContain(locale === 'vi' ? 'Việt Nam' : 'English proverb');
        if (locale === 'vi') expect(proverb.text).toMatch(/[^\x00-\x7F]/);
        const round = createCryptoQuiz(locale, () => (index + 0.5) / bank.length);
        expect(round.proverb).toBe(proverb);
        verifyBoard(round);
        const completed = updateCryptoQuiz(fill(round), { type: 'check' });
        expect(completed.check?.score).toBe(100);
        expect(completed.proverb.text).toBe(proverb.text);
      });
    });

    it('keeps punctuation, spaces and one distinct nonmatching symbol for every letter', () => {
      for (let day = 1; day <= 90; day++) {
        verifyBoard(daily(locale, getTodayDateString(new Date(2026, 10, day))));
      }
      verifyBoard(createCryptoQuiz(locale, () => 0.999999));
      verifyBoard(createCryptoQuiz(locale, () => 0));
    });

    it('reproduces the local daily edition and excludes the previous proverb in unlimited play', () => {
      const today = daily(locale, getTodayDateString(new Date(2026, 11, 28, 23, 59)));
      expect(today).toEqual(daily(locale));
      expect(today.board).not.toBe(daily(locale, '2026-12-29').board);
      const practice = createCryptoQuiz(
        locale,
        createSeededRng('unlimited', 'crypto-quiz'),
        today.proverb,
      );
      expect(practice.proverb).not.toEqual(today.proverb);
      verifyBoard(practice);
    });
  });
}

it('edits and clears all copies with a single guess, rejecting invalid and duplicate assignments', () => {
  const round = daily('en');
  const [{ symbol }, { symbol: other }] = round.counts;
  const letter = Object.keys(round.answers).find((ch) => ch !== symbol && ch !== other)!;
  const guessed = updateCryptoQuiz(round, { type: 'guess', symbol, letter: letter.toLowerCase() });
  expect(guessed.guesses).toEqual({ [symbol]: letter });
  expect([...guessed.board].filter((ch) => guessed.guesses[ch] === letter)).toHaveLength(
    round.counts[0].count,
  );
  expect(updateCryptoQuiz(guessed, { type: 'guess', symbol: other, letter }).notice).toBe('used');
  expect(updateCryptoQuiz(guessed, { type: 'guess', symbol, letter: symbol }).notice).toBe('same');
  for (const invalid of ['!', 'AA', '8', 'á', ' ']) {
    const rejected = updateCryptoQuiz(guessed, { type: 'guess', symbol, letter: invalid });
    expect(rejected.guesses).toEqual(guessed.guesses);
    expect(rejected.notice).toBe('invalid');
  }
  expect(updateCryptoQuiz(round, { type: 'reveal', symbol: '?' })).toBe(round);
  expect(updateCryptoQuiz(guessed, { type: 'guess', symbol, letter: '' }).guesses).toEqual({});
  expect(round.guesses).toEqual({});
});

it('clears conflicting guesses on reveal, locks the shared letter and scores distinct unaided letters', () => {
  const round = daily('vi');
  const { symbol } = round.counts[0];
  const letter = round.answers[symbol];
  const other = round.counts.find((item) => item.symbol !== letter && item.symbol !== symbol)!.symbol;
  const guessed = updateCryptoQuiz(round, { type: 'guess', symbol: other, letter });
  const hint = updateCryptoQuiz(guessed, { type: 'reveal', symbol });
  expect(hint.guesses).toEqual({ [symbol]: letter });
  expect(hint.notice).toBe('displaced');
  expect(hint.revealed).toEqual([symbol]);
  expect(updateCryptoQuiz(hint, { type: 'reveal', symbol })).toBe(hint);
  expect(updateCryptoQuiz(hint, { type: 'guess', symbol, letter: '' })).toBe(hint);
  const filled = fill(hint);
  expect(filled.check).toBeUndefined();
  const score = Math.round((100 * (round.counts.length - 1)) / round.counts.length);
  expect(updateCryptoQuiz(filled, { type: 'check' }).check?.score).toBe(score);
});

it('reports incomplete and incorrect boards, allows corrections, and never awards a win twice', () => {
  const round = daily('en');
  const { symbol } = round.counts[0];
  const present = round.counts.map(({ symbol }) => round.answers[symbol]);
  const incorrect = Object.keys(round.answers).find((ch) => ch !== symbol && !present.includes(ch))!;
  const blank = updateCryptoQuiz(round, { type: 'check' });
  expect(blank.check).toEqual({ missing: round.counts.length, wrong: [], score: undefined });
  const wrong = updateCryptoQuiz(fill(blank), { type: 'guess', symbol, letter: incorrect });
  const checked = updateCryptoQuiz(wrong, { type: 'check' });
  expect(checked.check).toEqual({ missing: 0, wrong: [symbol], score: undefined });
  const win = updateCryptoQuiz(fill(checked), { type: 'check' });
  expect(win.check?.score).toBe(100);
  expect(updateCryptoQuiz(win, { type: 'check' })).toBe(win);
  expect(updateCryptoQuiz(win, { type: 'guess', symbol, letter: '' })).toBe(win);
});

it('accepts a fully revealed board only on check and preserves its zero-point result', () => {
  let round = daily('vi');
  for (const { symbol } of round.counts) round = updateCryptoQuiz(round, { type: 'reveal', symbol });
  expect(round.check).toBeUndefined();
  const win = updateCryptoQuiz(round, { type: 'check' });
  expect(win.check?.score).toBe(0);
  expect(updateCryptoQuiz(win, { type: 'check' })).toBe(win);
});
