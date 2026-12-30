import { expect, it } from 'vitest';
import {
  sequenceTiles,
  sequenceTiming,
  sequenceStream,
  sequencePercentile,
  checkStep,
} from './sequence-memory';
it('grows the same prefix for a shared local puzzle', () => {
  const a = sequenceStream('daily', '2026-12-28'),
    b = sequenceStream('daily', '2026-12-28');
  let x: number[] = [],
    y: number[] = [];
  for (let i = 0; i < 50; i++) {
    const previous = x;
    x = a(x);
    y = b(y);
    expect(x.slice(0, -1)).toEqual(previous);
    expect(x).toEqual(y);
  }
  expect(x.every((n) => n >= 1 && n <= 9)).toBe(true);
  expect(checkStep([2, 2], 0, 2)).toBe('continue');
  expect(checkStep([2, 2], 1, 2)).toBe('cleared');
  expect(checkStep([2, 2], 1, 1)).toBe('miss');
});
it('codes every key by four distinct cues and scales both timings', () => {
  for (const field of ['id', 'color', 'symbol', 'hz', 'path'] as const)
    expect(new Set(sequenceTiles.map((t) => t[field])).size).toBe(9);
  expect(sequenceTiles.map((t) => t.hz)).toEqual([
    261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25, 783.99,
  ]);
  expect(sequenceTiming(false)).toEqual({ on: 480, gap: 220 });
  expect(sequenceTiming(true)).toEqual({ on: 720, gap: 330 });
});
it('maps all reached-level boundaries', () =>
  expect([4, 5, 6, 7, 8, 9, 10, 11, 13, 14, 16, 17, 30].map(sequencePercentile)).toEqual([
    12, 28, 28, 48, 48, 68, 68, 84, 84, 94, 94, 98, 98,
  ]));
