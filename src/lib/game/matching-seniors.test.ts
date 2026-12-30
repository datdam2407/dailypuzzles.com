import { expect, it } from 'vitest';
import {
  catalog,
  themes,
  sizes,
  columns,
  dealDeck,
  flip,
  conceal,
  newRound,
  flipDelay,
  efficiencyStars,
  stopwatch,
} from './matching-seniors';
const day = '2026-12-28';
it('has distinct bilingual labels for all thirty illustrations', () => {
  const all = Object.values(catalog).flat();
  for (const field of ['id', 'en', 'vi'] as const)
    expect(new Set(all.map((card) => card[field])).size).toBe(30);
});
it.each(themes)(
  'shuffles %s once per local date, with exactly two of each face at each size',
  (theme) => {
    for (const count of sizes) {
      const deck = dealDeck(theme, count, 'daily', day);
      expect(deck).toEqual(dealDeck(theme, count, 'daily', day));
      expect(deck).not.toEqual(dealDeck(theme, count, 'daily', '2026-12-29'));
      expect(deck).toHaveLength(2 * count);
      expect(columns(count)).toBe(count === 6 ? 3 : 4);
      let run = newRound(deck);
      for (const face of new Set(deck.map((c) => c.id))) {
        const indices = deck.flatMap((c, i) => (c.id === face ? [i] : []));
        expect(indices).toHaveLength(2);
        for (const n of indices) run = flip(run, n);
      }
      expect(run.matched).toHaveLength(count * 2);
      expect(run.moves).toBe(count);
      expect(flip(run, 0)).toBe(run);
    }
  },
);
it('locks a mismatch and does not turn a card against itself', () => {
  const a = flip(newRound(catalog.travel), 0);
  expect(flip(a, 0)).toBe(a);
  expect(conceal(a)).toBe(a);
  const b = flip(a, 1);
  expect(flip(b, 2)).toBe(b);
  expect(conceal(b)).toMatchObject({ moves: 1, turned: [], matched: [] });
});
it('sets precise delays, stopwatch and star thresholds', () => {
  expect([flipDelay(true), flipDelay(false)]).toEqual([1800, 1000]);
  expect(stopwatch(61200)).toBe('01:01');
  expect([16, 17, 23, 24].map((m) => efficiencyStars(10, m))).toEqual([3, 2, 2, 1]);
  expect(efficiencyStars(6, 10)).toBe(2);
});
