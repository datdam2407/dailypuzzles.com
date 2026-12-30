import { describe, expect, it } from 'vitest';
import { mulberry32 } from './prng';
import { WHEEL_PACKS } from './wheel-packs';
import {
  checkWheelWord,
  makeWheel,
  MIN_LETTERS,
  shuffleWheel,
  startWheel,
  wheelGroups,
  wheelHint,
  wheelKey,
  wheelScore,
  type WheelRound,
} from './wheel-words';

function accept(round: WheelRound, word: string) {
  const result = checkWheelWord(round, word);
  if (result.kind !== 'found') throw new Error(`${word}: ${result.kind}`);
  return result.round;
}

for (const locale of ['en', 'vi'] as const) {
  describe(`Wheel Words · ${locale}`, () => {
    const packs = WHEEL_PACKS[locale];
    it('provides six different letter sets and six practice centers', () => {
      expect(packs).toHaveLength(6);
      expect(new Set(packs.map((p) => p.center)).size).toBe(6);
      expect(new Set(packs.map((p) => [...(p.outer + p.center)].sort().join(''))).size).toBe(6);
    });

    for (const pack of packs) {
      it(`verifies every target, hint and score for ${pack.center} + ${pack.outer}`, () => {
        let round = makeWheel(pack, locale, mulberry32(42));
        const letters = [round.center, ...round.outer];
        expect(letters).toHaveLength(8);
        expect(letters.join('')).toMatch(/^[a-z]{8}$/);
        expect(new Set(letters).size).toBe(letters.length);
        expect(round.entries).toHaveLength(20);
        expect(new Set(round.entries.map((entry) => entry.key)).size).toBe(round.entries.length);
        expect(round.entries.some((entry) => entry.fullWheel)).toBe(true);
        expect(wheelScore(round).score).toBe(0);
        for (const [i, entry] of round.entries.entries()) {
          const { word, key, clue, fullWheel } = entry;
          expect(word.normalize('NFC')).toBe(word);
          expect(word).toMatch(locale === 'vi' ? /^\p{L}+( \p{L}+)?$/u : /^[a-z]+$/);
          expect(key.length).toBeGreaterThanOrEqual(MIN_LETTERS);
          expect(key, word).toContain(round.center);
          expect(
            [...key].every((letter) => letters.includes(letter)),
            word,
          ).toBe(true);
          expect(fullWheel).toBe(new Set(key).size === letters.length);
          expect(clue.trim().length).toBeGreaterThanOrEqual(8);
          expect(wheelHint(round)).toBe(entry);
          round = accept(round, `  ${word.toUpperCase()} `);
          expect(round.found.at(-1)).toBe(entry);
          expect(wheelScore(round).score).toBe(i + 1);
          const repeated = checkWheelWord(round, key);
          expect(repeated.kind).toBe(i === round.entries.length - 1 ? 'complete' : 'duplicate');
        }
        expect(wheelScore(round)).toEqual({ score: 20, total: 20, complete: true, accuracyPct: 100 });
        expect(wheelHint(round)).toBeUndefined();
        expect(wheelGroups(round).every((group) => group.total === group.words.length)).toBe(true);
      });
    }

    it('seeds daily order and pack by date, unaffected by replay or a previous shuffle', () => {
      const day = '2026-12-28';
      const initial = startWheel(locale, 'daily', day);
      const other = shuffleWheel(initial, mulberry32(5));
      expect(other.outer).not.toEqual(initial.outer);
      expect(startWheel(locale, 'daily', day, initial.center)).toEqual(initial);
      const centers = Array.from(
        { length: 28 },
        (_, i) => startWheel(locale, 'daily', `2026-12-${String(i + 1).padStart(2, '0')}`).center,
      );
      expect(new Set(centers).size).toBeGreaterThan(1);
    });

    it('never repeats the preceding center on an unlimited replay', () => {
      for (const { center } of packs) {
        const replay = startWheel(locale, 'unlimited', '2026-12-28', center);
        expect(replay.center).not.toBe(center);
        expect(replay.found).toHaveLength(0);
      }
    });
  });
}

describe('Validation, spelling and progress', () => {
  const wheel = makeWheel(WHEEL_PACKS.en[0], 'en', mulberry32(2));
  it.each([
    ['', 'short'],
    ['   f  ', 'short'],
    ['fe', 'short'],
    ['fox', 'outside'],
    ['fee!', 'outside'],
    ['f ee', 'outside'],
    ['pie', 'center'],
    ['fff', 'unknown'],
    ['firefire', 'unknown'],
    ['f'.repeat(400), 'unknown'],
  ])('rejects %j as %s without changing progress', (word, reason) => {
    expect(checkWheelWord(wheel, word).kind).toBe(reason);
    expect(wheel.found).toHaveLength(0);
  });

  it('folds Vietnamese marks, spaces, crossed d and decomposed text only for Vietnamese', () => {
    expect(wheelKey(' ĐIỆN  thoẠI '.normalize('NFD'), 'vi')).toBe('dienthoai');
    expect(wheelKey('điện thoại', 'en')).toBe('điện thoại');
    const vi = makeWheel(WHEEL_PACKS.vi[1], 'vi', mulberry32(3));
    const played = accept(vi, 'dienThoai');
    expect(played.found[0]).toMatchObject({ word: 'điện thoại', key: 'dienthoai', fullWheel: true });
    expect(checkWheelWord(played, 'ĐIỆN THOẠI').kind).toBe('duplicate');
    expect(checkWheelWord(vi, 'điện-thoại').kind).toBe('outside');
    expect(wheelGroups(played).find(({ length }) => length === 9)?.words).toHaveLength(1);
  });

  it('retains solved words and center across a shuffle even if the RNG would leave the rim unchanged', () => {
    const before = accept(accept(wheel, 'campfire'), 'fee');
    const after = shuffleWheel(before, () => 0.9999);
    expect(after.center).toBe('f');
    expect(after.outer).not.toEqual(before.outer);
    expect([...after.outer].sort()).toEqual([...before.outer].sort());
    expect(after.found).toEqual(before.found);
    expect(checkWheelWord(after, 'FEE').kind).toBe('duplicate');
    expect(wheelScore(after)).toEqual({ score: 2, total: 20, complete: false, accuracyPct: 10 });
    const groups = wheelGroups(after).filter((group) => group.words.length);
    expect(groups.map((group) => group.length)).toEqual([3, 8]);
    expect(groups[1].words[0].fullWheel).toBe(true);
    expect(wheel.found).toHaveLength(0);
  });

  it('cycles hints past solved entries, wrapping around and keeping the last unsolved target available', () => {
    const played = accept(wheel, 'fee');
    expect(wheelHint(played, played.entries[0])?.word).toBe('fir');
    expect(wheelHint(played, played.entries.at(-1))?.word).toBe('far');
    const last = wheel.entries.slice(1).reduce((round, target) => accept(round, target.key), wheel);
    expect(wheelHint(last, last.entries[0])?.word).toBe('far');
  });
});
