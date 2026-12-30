import { describe, expect, it } from 'vitest';
import {
  createSeededRng,
  fnv1aHash,
  getDailyEditionNumber,
  getDailySeed,
  getTodayDateString,
  calendarDaysBetween,
  localMidnightDelay,
  mulberry32,
  seededInt,
  seededShuffle,
} from './prng';

const sample = (next: () => number) => Array.from({ length: 24 }, next);
const day = '2026-12-01';
describe('daily seed contract', () => {
  it('preserves known vectors and repeatability', () => {
    expect(fnv1aHash('hello')).toBe(0x4f9f2cab);
    expect(mulberry32(1)()).toBe(0.6270739405881613);
    expect(sample(mulberry32(42))).toEqual(sample(mulberry32(42)));
    expect(sample(createSeededRng('daily', 'grid', day))).toEqual(
      sample(mulberry32(getDailySeed(day, 'grid'))),
    );
  });
  it('changes with the game or day', () => {
    const stream = (date: string, game: string) => sample(createSeededRng('daily', game, date));
    expect(stream(day, 'grid')).not.toEqual(stream(day, 'digits'));
    expect(stream(day, 'grid')).not.toEqual(stream('2026-12-02', 'grid'));
  });
  it('rolls over by the local wall clock rather than the server timezone', () => {
    expect(getTodayDateString(new Date(2026, 11, 31, 23, 59, 59))).toBe('2026-12-31');
    expect(getTodayDateString(new Date(2027, 0, 1, 0, 0, 0))).toBe('2027-01-01');
    expect(getTodayDateString(new Date(2026, 1, 3, 0, 5))).toBe('2026-02-03');
    expect(localMidnightDelay(new Date(2026, 11, 31, 23, 59, 59))).toBe(1000);
    expect(calendarDaysBetween('2026-03-08', '2026-03-09')).toBe(1);
    expect(calendarDaysBetween('2026-11-01', '2026-11-02')).toBe(1);
    expect(getDailyEditionNumber('2026-11-30')).toBe(1);
    expect(getDailyEditionNumber(day)).toBe(1);
    expect(getDailyEditionNumber('2027-01-01')).toBe(32);
    expect(getDailyEditionNumber('2028-03-01', '2028-02-28')).toBe(3);
  });
  it('shuffles a copy, preserving duplicates and all elements', () => {
    const source = Object.freeze([1, 1, 2, 3, 4, 5]);
    const a = seededShuffle(source, mulberry32(27));
    expect(a).toEqual(seededShuffle(source, mulberry32(27)));
    expect(a).not.toBe(source);
    expect(a.sort()).toEqual(source);
    expect(seededShuffle([], mulberry32(1))).toEqual([]);
  });
  it('includes both integer endpoints', () => {
    expect(seededInt(() => 0, -1, 1)).toBe(-1);
    expect(seededInt(() => 0.9999, -1, 1)).toBe(1);
  });
});
