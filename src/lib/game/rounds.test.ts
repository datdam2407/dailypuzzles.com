import { siteConfig } from '../../config/site';
import { it, expect } from 'vitest';
import { makeRounds, scoreRound, summarize, personalPercentile, type Round } from './rounds';
const day = '2026-12-28';
it('generates the same challenge in two languages, without disclosing answers in shares', () => {
  const run = makeRounds('word-pairs', 'daily', day, 'en');
  expect(run).toEqual(makeRounds('word-pairs', 'daily', day, 'en'));
  expect(run.map((r) => r.answer)).toEqual(
    makeRounds('word-pairs', 'daily', day, 'vi').map((r) => r.answer),
  );
  expect(run.map((r) => r.kind)).toEqual(['word-pairs', 'word-pairs', 'word-pairs']);
  for (const round of run) expect(scoreRound(round, round.answer)).toBe(100);
  expect(summarize([100, 50, 0], 'Daily', '/', day)).toEqual({
    score: 50,
    grid: '🟩🟨⬜',
    shareText: `${siteConfig.brandName} · Daily #28\n🟩🟨⬜ 50%\n/`,
  });
});
it('does not count duplicate cells or accept the wrong sequence order', () => {
  const round: Round = { answer: [1, 2, 3], pairs: [], kind: 'visual-memory' };
  expect(scoreRound(round, [3, 2, 1])).toBe(100);
  expect(scoreRound(round, [3, 3, 3])).toBe(33);
  expect(scoreRound({ ...round, kind: 'sequence-memory' }, [3, 2, 1])).toBe(33);
});

it('uses personal midranks and distinguishes ties from improvements', () => {
  expect(personalPercentile(80, [])).toBe(0);
  expect(personalPercentile(80, [90, 80, 70])).toBe(50);
  expect(personalPercentile(90, [70, 70, 80])).toBe(100);
});
