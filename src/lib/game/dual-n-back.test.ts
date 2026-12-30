import { expect, it } from 'vitest';
import {
  defaultLevel,
  evaluateBlock,
  generateBlock,
  matchesAt,
  nLevels,
  recommendLevel,
  trialTiming,
  positions,
  consonants,
} from './dual-n-back';
it.each(nLevels)('produces balanced %i-back blocks without accidental matches', (n) => {
  for (let d = 0; d < 100; d++) {
    const day = new Date(Date.UTC(2027, 0, d + 1)).toISOString().slice(0, 10);
    const block = generateBlock('daily', day, n);
    expect(block).toHaveLength(n + 20);
    expect(block).toEqual(generateBlock('daily', day, n));
    const expected = block.map((_, i) => matchesAt(block, i, n));
    expect(
      block.every(
        (t) =>
          t.position !== 4 && positions.some((p) => p === t.position) && consonants.includes(t.letter),
      ),
    ).toBe(true);
    expect(expected.filter((t) => t.letter)).toHaveLength(6);
    expect(expected.filter((t) => t.position)).toHaveLength(6);
    const joint = expected.filter((t) => t.position && t.letter).length;
    expect(joint).toBeGreaterThan(0);
    expect(joint).toBeLessThanOrEqual(3);
    expect(evaluateBlock(block, expected, n).score).toBe(100);
  }
});
it('scores 40 decisions excluding warm-up, including false alarms and exact half-points', () => {
  const block = generateBlock('daily', '2026-12-28', 2);
  const answers = block.map(() => ({ position: true, letter: false }));
  const summary = evaluateBlock(block, answers, 2);
  expect(summary.position).toEqual({
    hits: 6,
    misses: 0,
    falseAlarms: 14,
    correctRejections: 0,
    accuracyPct: 30,
  });
  expect(summary.letter).toEqual({
    hits: 0,
    misses: 6,
    falseAlarms: 0,
    correctRejections: 14,
    accuracyPct: 70,
  });
  expect(summary.score).toBe(50);
  const index = block.findIndex((_, i) => matchesAt(block, i, 2).letter);
  answers[index].letter = true;
  expect(evaluateBlock(block, answers, 2).score).toBe(52.5);
  expect(evaluateBlock(block, [], 2).score).toBe(70);
});
it('clamps progression, checks defaults, timing and inclusive thresholds', () => {
  expect([49.9, 50, 79.9, 80].map((s) => recommendLevel(2, s))).toEqual([1, 2, 2, 3]);
  expect(recommendLevel(3, 100)).toBe(3);
  expect(recommendLevel(1, 0)).toBe(1);
  expect(defaultLevel(false)).toBe(2);
  expect(defaultLevel(true)).toBe(1);
  expect(trialTiming(true)).toEqual({ interval: 3600, cue: 1000 });
  expect(trialTiming(false)).toEqual({ interval: 2600, cue: 600 });
});
