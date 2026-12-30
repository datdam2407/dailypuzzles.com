import { expect, it } from 'vitest';
import { numberDeck, displayMs, numberPercentile, compareDigits } from './number-memory';
it('builds 30 reproducible digit strings without a leading zero', () => {
  const deck = numberDeck('daily', '2026-12-28');
  expect(deck).toEqual(numberDeck('daily', '2026-12-28'));
  expect(deck).not.toEqual(numberDeck('daily', '2026-12-29'));
  expect(deck).toHaveLength(30);
  deck.forEach((s, i) => {
    expect(s).toMatch(/^[1-9]\d*$/);
    expect(s).toHaveLength(i + 1);
  });
});
it('applies the display cap before relaxed scaling', () => {
  expect(displayMs(1, false)).toBe(1650);
  expect(displayMs(1, true)).toBe(2475);
  expect(displayMs(30, false)).toBe(12000);
  expect(displayMs(30, true)).toBe(18000);
});
it('ends on first error or on the 30th success, measuring correct span', () => {
  expect(compareDigits('4', '1')).toMatchObject({ span: 0, ended: true });
  expect(compareDigits('128', '108')).toMatchObject({ hits: 2, span: 2, ended: true });
  expect(compareDigits('122', '122').ended).toBe(false);
  expect(compareDigits('9'.repeat(30), '9'.repeat(30))).toMatchObject({ span: 30, ended: true });
  expect([0, 4, 5, 6, 7, 8, 9, 10, 11, 12, 30].map(numberPercentile)).toEqual([
    8, 8, 18, 34, 52, 69, 82, 91, 96, 99, 99,
  ]);
});
