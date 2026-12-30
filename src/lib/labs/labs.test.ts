import { it, expect } from 'vitest';
import { convertMajor, majorQuiz, consonants, pegs } from './major-system';
import { shoppingList, validAssignment, palaceScore, stations } from './palace';
import { leadingDigits, recallStages, displaySequence, studyMs } from './chunking';
import { mulberry32 } from '../game/prng';
it('preserves leading zeros and does not invent missing pegs', () => {
  expect(convertMajor('000124', 'en')?.pairs.map((p) => p.word)).toEqual(['Sauce', 'Seat', 'Nero']);
  expect(convertMajor('022535', 'vi')?.pairs.map((p) => p.word)).toEqual(['Sơn', 'Nồi', 'Mây']);
  expect(convertMajor('991', 'en')?.pairs).toEqual([
    { code: '99', word: null, sounds: 'p/b + p/b' },
    { code: '1', word: null, sounds: 't/d' },
  ]);
  expect(convertMajor('6708', 'vi')?.digits.map((d) => d.sound)).toEqual([
    'ch/tr',
    'c/k',
    'x/s',
    'v/ph',
  ]);
  expect(Object.keys(pegs.en)).toHaveLength(25);
  expect(Object.keys(pegs.vi)).toHaveLength(23);
  for (const invalid of ['', '0', 'one', '12x', '1234567'])
    expect(convertMajor(invalid, 'vi')).toBeNull();
});
it.each(['en', 'vi'] as const)('generates five unambiguous cards in %s', (locale) => {
  const quiz = majorQuiz(locale, mulberry32(27));
  expect(quiz).toHaveLength(5);
  expect(new Set(quiz.map((q) => q.prompt)).size).toBe(5);
  for (const q of quiz) {
    expect(q.choices).toContain(q.correct);
    expect(new Set(q.choices).size).toBe(4);
    if (q.kind === 'word') expect(pegs[locale][q.correct]).toBe(q.prompt);
    else expect(consonants[locale][Number(q.prompt)]).toBe(q.correct);
  }
});
it('requires exactly one of each grocery and scores each station independently', () => {
  const list = shoppingList(mulberry32(1));
  expect(stations).toHaveLength(5);
  expect(new Set(list).size).toBe(5);
  expect(validAssignment(list, list)).toBe(true);
  expect(validAssignment(list, [...list.slice(0, 4), list[0]])).toBe(false);
  expect(validAssignment(list, [...list.slice(0, 4), -1])).toBe(false);
  expect(palaceScore(list, list)).toBe(5);
  expect(palaceScore(list, [list[1], list[0], ...list.slice(2)])).toBe(3);
  expect(palaceScore(list, [])).toBe(0);
});
it('uses two fixed six-second cues and stops scoring at the first error', () => {
  expect(studyMs).toBe(6000);
  expect(displaySequence(0)).toBe('492817503624');
  expect(displaySequence(1)).toBe('835 — 194 — 620 — 715');
  expect(leadingDigits(recallStages[0], '492017503624')).toBe(3);
  expect(leadingDigits(recallStages[1], '835')).toBe(3);
  expect(leadingDigits(recallStages[0], recallStages[0])).toBe(12);
  expect(leadingDigits(recallStages[1], '')).toBe(0);
});
