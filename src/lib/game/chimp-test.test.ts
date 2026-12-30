import { expect, it } from 'vitest';
import {
  advanceChimp,
  chimpLayouts,
  chimpPercentile,
  chooseChimp,
  layouts,
  startChimp,
} from './chimp-test';
const day = '2026-12-28';
it.each(['mobile', 'desktop'] as const)('deals distinct valid positions up to the %s cap', (size) => {
  const deal = chimpLayouts('daily', day, size);
  const repeat = chimpLayouts('daily', day, size);
  let s = startChimp(size, deal);
  for (let n = 4; n <= layouts[size].cap; n++) {
    expect(s.positions).toEqual(repeat(n));
    expect(new Set(s.positions).size).toBe(n);
    expect(s.positions.every((i) => i >= 0 && i < layouts[size].cells)).toBe(true);
    for (const tile of s.positions) s = chooseChimp(s, tile);
    expect(s.cleared).toBe(n);
    s = advanceChimp(s, deal);
  }
  expect(s.phase).toBe('done');
  expect(s.strikes).toBe(3);
});
it('masks after 1, ignores spent cells, deals a new retry and keeps strikes across levels', () => {
  const deal = chimpLayouts('daily', day, 'mobile');
  let s = startChimp('mobile', deal);
  s = chooseChimp(s, s.positions[0]);
  expect(s.phase).toBe('masked');
  expect(chooseChimp(s, s.positions[0])).toBe(s);
  const old = s.positions;
  s = advanceChimp(chooseChimp(s, s.positions[2]), deal);
  expect(s.positions).not.toEqual(old);
  expect(s.level).toBe(4);
  for (const i of s.positions) s = chooseChimp(s, i);
  s = advanceChimp(s, deal);
  expect(s.level).toBe(5);
  expect(s.strikes).toBe(2);
  s = advanceChimp(chooseChimp(s, s.positions[3]), deal);
  s = chooseChimp(s, s.positions[1]);
  expect(s).toMatchObject({ strikes: 0, phase: 'done', cleared: 4 });
  expect(advanceChimp(s, deal)).toBe(s);
});
it('uses the cleared-level bands', () =>
  expect([0, 5, 6, 7, 8, 9, 10, 11, 12, 13, 40].map(chimpPercentile)).toEqual([
    15, 15, 28, 42, 58, 72, 84, 92, 92, 98, 98,
  ]));
