import type { GameMode } from './runtime';
import { createSeededRng, seededInt } from './prng';
export const MAX_DIGITS = 30;
export const numberId = 'number-memory';
export function numberDeck(mode: GameMode, date: string) {
  const rng = createSeededRng(mode, numberId, date);
  return Array.from({ length: MAX_DIGITS }, (_, level) =>
    Array.from({ length: level + 1 }, (_, i) => seededInt(rng, i === 0 ? 1 : 0, 9)).join(''),
  );
}
export function displayMs(level: number, relaxed: boolean) {
  const base = Math.min(12000, 1000 + level * 650);
  return relaxed ? Math.round(base * 1.5) : base;
}
const percentiles = [8, 18, 34, 52, 69, 82, 91, 96, 99];
export function numberPercentile(span: number) {
  return percentiles[Math.max(0, Math.min(8, span - 4))];
}
export function compareDigits(expected: string, answer: string) {
  const diff = [...expected].map((digit, i) => ({
    digit,
    response: answer[i] ?? '–',
    match: digit === answer[i],
  }));
  const passed = expected === answer;
  const span = passed ? expected.length : expected.length - 1;
  return {
    diff,
    span,
    passed,
    ended: !passed || span === MAX_DIGITS,
    percentile: numberPercentile(span),
    hits: diff.filter((pair) => pair.match).length,
  };
}
