import { siteConfig } from '../../config/site';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DAILY_PROFILES } from './daily-profiles';
import {
  buildDailyShareText,
  countdownToMidnight,
  generateDailyChallenge,
  getMemoryTier,
  scoreChallenge,
  scoreFaceRecall,
  scoreNumberFlash,
  scoreSpatialGrid,
  studyDurations,
  GRID_CELLS,
  SHAPES,
} from './daily-challenge';
import { getDailyResult, getStreakState, getGameStats } from './storage';
import { finishChallenge, todaysCard } from './daily-session';

const dateStr = '2026-12-28';
const daily = { mode: 'daily', locale: 'en', relaxed: false, dateStr } as const;
const sample = generateDailyChallenge(daily);
const perfect = {
  digits: sample.digits,
  cells: sample.targets,
  recalls: sample.questions.map((q) => q.correct),
};
const url = 'https://puzzlelab.example.com/daily/';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('shared daily editions', () => {
  it.each(['en', 'vi'] as const)('repeats exactly in %s, changes across consecutive dates', (locale) => {
    const puzzle = generateDailyChallenge({ ...daily, locale });
    expect(generateDailyChallenge({ ...daily, locale })).toEqual(puzzle);
    const next = generateDailyChallenge({ ...daily, locale, dateStr: '2026-12-29' });
    expect(next.digits).not.toBe(puzzle.digits);
    expect(next.targets).not.toEqual(puzzle.targets);
    expect(next.profiles).not.toEqual(puzzle.profiles);
  });
  it('uses one set of indices across languages and timing settings', () => {
    const other = generateDailyChallenge({ ...daily, locale: 'vi', relaxed: true });
    expect(other.digits).toBe(sample.digits);
    expect(other.targets).toEqual(sample.targets);
    expect(other.profiles.map((p) => p.avatar)).toEqual(sample.profiles.map((p) => p.avatar));
    expect(other.durations).toEqual([5500, 4200, 18000]);
    expect(studyDurations(false)).toEqual([3500, 2500, 12000]);
  });
  it('has 48 unique bank IDs and individually recognizable portraits per locale', () => {
    expect(
      new Set(
        Object.values(DAILY_PROFILES)
          .flat()
          .map((p) => p.id),
      ).size,
    ).toBe(48);
    for (const bank of Object.values(DAILY_PROFILES)) {
      expect(bank.length).toBe(24);
      for (const key of ['name', 'profession', 'trait', 'avatar'] as const)
        expect(new Set(bank.map((p) => JSON.stringify(p[key]))).size).toBe(24);
    }
  });
  it('verifies digit, cell and option invariants over a year', () => {
    for (let offset = 0; offset < 365; offset++) {
      const dateStr = new Date(Date.UTC(2027, 0, offset + 1)).toISOString().slice(0, 10);
      const p = generateDailyChallenge({ ...daily, dateStr, locale: offset % 2 ? 'vi' : 'en' });
      expect(p.digits).toMatch(/^[1-9]\d{6}$/);
      expect(p.digits).not.toMatch(/(\d)\1\1/);
      expect(new Set(p.targets).size).toBe(6);
      expect(p.targets.every((n) => GRID_CELLS.includes(n))).toBe(true);
      expect(new Set(p.shapes)).toEqual(new Set(SHAPES));
      expect(new Set(p.profiles.map((person) => person.id)).size).toBe(4);
      expect(p.questions.map((q) => q.field)).toEqual(['name', 'profession', 'trait']);
      for (const q of p.questions) {
        expect(new Set(q.options).size).toBe(4);
        expect(q.options).toContain(q.correct);
        expect(q.correct).toBe(q.profile[q.field]);
      }
    }
  });
  it('uses fresh entropy in practice', () => {
    vi.spyOn(Date, 'now').mockReturnValue(1000);
    vi.spyOn(Math, 'random').mockReturnValueOnce(0.2).mockReturnValueOnce(0.6);
    const play = () => generateDailyChallenge({ ...daily, mode: 'unlimited' });
    expect(play().digits).not.toBe(play().digits);
  });
  it('counts down to local midnight across year boundaries', () => {
    expect(countdownToMidnight(new Date(2026, 11, 31, 23, 59, 59, 740))).toBe('00:00:01');
    expect(countdownToMidnight(new Date(2027, 0, 1))).toBe('24:00:00');
    expect(countdownToMidnight(new Date(2027, 0, 1, 19, 55, 30))).toBe('04:04:30');
  });
});

describe('round scoring', () => {
  it('checks every possible combination of hit counts and all limits', () => {
    const wrong = GRID_CELLS.filter((n) => !sample.targets.includes(n));
    for (let n = 0; n <= 7; n++)
      for (let g = 0; g <= 6; g++)
        for (let f = 0; f <= 3; f++) {
          const answers = {
            digits: sample.digits.slice(0, n).padEnd(7, 'x'),
            cells: [...sample.targets.slice(0, g), ...wrong.slice(0, 6 - g)],
            recalls: perfect.recalls.slice(0, f),
          };
          const scored = scoreChallenge(sample, answers, 'en');
          expect(scored.rounds).toEqual([
            n === 7 ? 35 : n * 4,
            Math.max(0, Math.round((g / 6) * 35 - (6 - g) * 3)),
            f * 10,
          ]);
          expect(scored.totalScore).toBeGreaterThanOrEqual(0);
          expect(scored.totalScore).toBeLessThanOrEqual(100);
        }
    expect(scoreChallenge(sample, perfect, 'en')).toMatchObject({
      totalScore: 100,
      rounds: [35, 35, 30],
      accuracyPct: 100,
    });
  });
  it('scores position, uniqueness, penalties and mixed emoji feedback', () => {
    expect(scoreNumberFlash('1234567', '1234560')).toMatchObject({ points: 24, emoji: '🟦🟦🟦' });
    expect(scoreNumberFlash('1234567', '1234000').emoji).toBe('🟦🟦⬜');
    expect(scoreNumberFlash('1234567', '0000000').emoji).toBe('🟦⬜⬜');
    expect(scoreSpatialGrid([0, 1, 2, 3, 4, 5], [0, 1, 2, 3, 14, 15])).toMatchObject({
      points: 17,
      emoji: '🟩🟩⬜',
    });
    expect(scoreSpatialGrid([0, 1, 2, 3, 4, 5], [0, 0, 0, 0, 0, 0]).correct).toBe(1);
    expect(
      scoreFaceRecall(sample.questions, [perfect.recalls[0], '', perfect.recalls[2]]),
    ).toMatchObject({ points: 20, emoji: '🟩⬜🟩' });
  });
  it.each([
    [0, 49, 20, 'Practice Mode'],
    [50, 69, 45, '40s–50s'],
    [70, 84, 68, 'Late 30s'],
    [85, 94, 86, 'Early 30s'],
    [95, 100, 97, '20s'],
  ] as const)('maps tier boundaries %i–%i', (min, max, percentile, memoryAge) => {
    for (const score of [min, max])
      for (const locale of ['en', 'vi'] as const)
        expect(getMemoryTier(score, locale)).toMatchObject({ percentile, memoryAge });
  });
  it.each(['en', 'vi'] as const)('shares localized squares without answers: %s', (locale) => {
    const p = generateDailyChallenge({ ...daily, locale });
    const result = scoreChallenge(p, { ...perfect, recalls: p.questions.map((q) => q.correct) }, locale);
    const text = buildDailyShareText({
      locale,
      result,
      streakDays: 7,
      edition: p.edition,
      siteUrl: url,
    });
    expect(text).toBe(
      locale === 'en'
        ? `${siteConfig.brandName} Daily #28 🧠\nScore: 100/100 (Peak Recall)\n🔥 Streak: 7 day(s)\n🟦🟦🟦 🟩🟩🟩 🟩🟩🟩\n${url}`
        : `${siteConfig.brandName} Thử thách #28 🧠\nĐiểm: 100/100 (Trí nhớ Xuất sắc)\n🔥 Chuỗi: 7 ngày\n🟦🟦🟦 🟩🟩🟩 🟩🟩🟩\nhttps://puzzlelab.example.com/vi/daily/`,
    );
    expect(text).not.toContain(p.digits);
    for (const person of p.profiles)
      for (const item of [person.name, person.profession, person.trait])
        expect(text).not.toContain(item);
  });
});

it('credits each local day once across Daily and unlimited practice', () => {
  const data = new Map<string, string>();
  vi.stubGlobal(
    'window',
    Object.assign(new EventTarget(), {
      localStorage: {
        getItem: (key: string) => data.get(key) ?? null,
        setItem: (key: string, value: string) => data.set(key, value),
      },
    }),
  );
  vi.spyOn(console, 'log').mockImplementation(() => {});
  const finish = (dateStr: string, mode: 'daily' | 'unlimited' = 'daily') =>
    finishChallenge(
      { ...sample, dateStr, mode },
      scoreChallenge(sample, perfect, 'en'),
      'en',
      url,
      dateStr,
    );
  expect(finish(dateStr).streakDays).toBe(1);
  expect(finish(dateStr).streakDays).toBe(1);
  expect(todaysCard(dateStr, 'vi', url)?.shareText).toContain('Trí nhớ Xuất sắc');
  expect(getStreakState().totalDaysActive).toBe(1);
  expect(finish('2026-12-29').streakDays).toBe(2);
  finish('2026-12-30', 'unlimited');
  expect(getDailyResult('2026-12-30')).toBeNull();
  expect(finish('2026-12-31').streakDays).toBe(4);
  expect(getStreakState()).toMatchObject({ current: 4, longest: 4, totalDaysActive: 4 });
  expect(getGameStats('daily-challenge')?.totalPlays).toBe(4);
  expect(getGameStats('daily-challenge-practice')?.totalPlays).toBe(1);
});
