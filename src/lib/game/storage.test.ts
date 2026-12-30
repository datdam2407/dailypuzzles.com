import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import {
  getDailyResult,
  savePuzzleState,
  getPuzzleSave,
  clearPuzzleSave,
  type PuzzleSave,
  getGameStats,
  getMuted,
  getSeniorMode,
  getStreakState,
  isBrowser,
  recordGameScore,
  saveDailyCompletion,
  setMuted,
  setSeniorMode,
  clearAllLocalProgress,
  exportLocalProgressJson,
  importLocalProgressJson,
  recordPracticeActivity,
  recentActivity,
  displayStreak,
  type ProgressBackup,
  type DailyResult,
} from './storage';

const result: DailyResult = {
  score: 80,
  memoryAge: 'Early 30s',
  percentile: 72,
  rounds: [20, 25, 35],
  shareText: '🟢🟢🟡',
};
const emptyStreak = {
  current: 0,
  longest: 0,
  lastCompletedDate: null,
  totalDaysActive: 0,
  activeDates: [],
};

function browserStorage() {
  const data = new Map<string, string>();
  const localStorage = {
    get length() {
      return data.size;
    },
    key: (n: number) => [...data.keys()][n] ?? null,
    removeItem: (key: string) => data.delete(key),
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
  };
  vi.stubGlobal('window', { localStorage });
  return data;
}

beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('versioned storage', () => {
  it('does not persist server-side values across requests', () => {
    vi.stubGlobal('window', undefined);
    expect(isBrowser()).toBe(false);
    setSeniorMode(true);
    setMuted(true);
    recordGameScore('tiles', 8);
    saveDailyCompletion('2026-01-01', result);
    expect(getSeniorMode()).toBe(false);
    expect(getMuted()).toBe(false);
    expect(getGameStats('tiles')).toBeNull();
    expect(getDailyResult('2026-01-01')).toBeNull();
    expect(getStreakState()).toEqual(emptyStreak);
  });

  it('stores the two preferences as separate boolean strings', () => {
    const data = browserStorage();
    expect(isBrowser()).toBe(true);
    setMuted(true);
    setSeniorMode(false);
    expect(data.get('pm_v1_muted')).toBe('true');
    expect(data.get('pm_v1_senior_mode')).toBe('false');
    expect(getMuted()).toBe(true);
    expect(getSeniorMode()).toBe(false);
    setMuted(false);
    setSeniorMode(true);
    expect(getMuted()).toBe(false);
    expect(getSeniorMode()).toBe(true);
  });

  it('handles denied access and maintains the preference for just this window', () => {
    vi.stubGlobal('window', {
      get localStorage(): never {
        throw new Error('Storage blocked');
      },
    });
    expect(getMuted()).toBe(false);
    setMuted(true);
    expect(getMuted()).toBe(true);
    browserStorage();
    expect(getMuted()).toBe(false);
  });

  it('survives a failed write and returns to persistent storage after recovery', () => {
    const data = browserStorage();
    vi.spyOn(window.localStorage, 'setItem').mockImplementationOnce(() => {
      throw new Error('Quota exceeded');
    });
    recordGameScore('tiles', 30);
    expect(data.has('pm_v1_stats')).toBe(false);
    recordGameScore('tiles', 15);
    expect(data.get('pm_v1_stats')).toBe(JSON.stringify({ tiles: getGameStats('tiles') }));
    expect(getGameStats('tiles')).toMatchObject({ bestScore: 30, totalPlays: 2 });
  });

  it('ignores malformed JSON and rejects malformed records without discarding valid siblings', () => {
    const data = browserStorage();
    data.set('pm_v1_stats', '{');
    data.set('pm_v1_streak', '{"current":"bad"}');
    data.set(
      'pm_v1_daily_history',
      JSON.stringify({
        '2026-01-01': result,
        '2026-01-02': { ...result, rounds: [1] },
      }),
    );
    expect(getGameStats('tiles')).toBeNull();
    expect(getStreakState()).toEqual(emptyStreak);
    expect(getDailyResult('2026-01-01')).toEqual(result);
    expect(getDailyResult('2026-01-02')).toBeNull();
    expect(saveDailyCompletion('2026-02-30', result)).toEqual(emptyStreak);
  });

  it('tracks best and latest scores per game and defaults to the local day', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2025, 11, 31, 23, 58));
    browserStorage();
    recordGameScore('tiles', 18, '2025-12-30');
    recordGameScore('recall', 5);
    const stats = recordGameScore('tiles', 7);
    expect(stats).toEqual({
      bestScore: 18,
      lastScore: 7,
      totalPlays: 2,
      lastPlayedDate: '2025-12-31',
      recentScores: [18, 7],
    });
    expect(getGameStats('tiles')).toEqual(stats);
    expect(getGameStats('recall')).toMatchObject({ bestScore: 5, totalPlays: 1 });
    expect(recordGameScore('tiles', 35).bestScore).toBe(35);
  });
});

describe('daily completions', () => {
  it('counts distinct consecutive local days, preserves the longest streak and ignores replays', () => {
    browserStorage();
    const first = saveDailyCompletion('2024-02-28', result);
    expect(first).toEqual({
      current: 1,
      longest: 1,
      totalDaysActive: 1,
      activeDates: ['2024-02-28'],
      lastCompletedDate: '2024-02-28',
    });
    expect(saveDailyCompletion('2024-02-28', result)).toEqual(first);
    saveDailyCompletion('2024-02-29', result);
    const third = saveDailyCompletion('2024-03-01', result);
    expect(third).toEqual({
      current: 3,
      longest: 3,
      totalDaysActive: 3,
      activeDates: ['2024-02-28', '2024-02-29', '2024-03-01'],
      lastCompletedDate: '2024-03-01',
    });
    expect(saveDailyCompletion('2024-02-29', result)).toEqual(third);
    saveDailyCompletion('2024-03-03', result);
    expect(getStreakState()).toEqual({
      current: 1,
      longest: 3,
      totalDaysActive: 4,
      activeDates: ['2024-02-28', '2024-02-29', '2024-03-01', '2024-03-03'],
      lastCompletedDate: '2024-03-03',
    });
    expect(getDailyResult('2024-03-03')).toEqual(result);
  });

  it('retains the latest 180 calendar dates regardless of insertion order', () => {
    const data = browserStorage();
    const dates = Array.from({ length: 181 }, (_, i) =>
      new Date(Date.UTC(2025, 0, i + 1)).toISOString().slice(0, 10),
    );
    const latest = dates[180];
    const first = dates[0];
    const second = dates[1];
    data.set(
      'pm_v1_daily_history',
      JSON.stringify(
        Object.fromEntries(
          dates
            .slice(0, 180)
            .reverse()
            .map((d) => [d, result]),
        ),
      ),
    );
    saveDailyCompletion(latest, result);
    expect(getDailyResult(first)).toBeNull();
    expect(getDailyResult(second)).toEqual(result);
    expect(getDailyResult(latest)).toEqual(result);
    const raw: unknown = JSON.parse(data.get('pm_v1_daily_history') ?? 'null');
    expect(raw).toEqual(Object.fromEntries(dates.slice(1).map((date) => [date, result])));
  });
});

describe('local calendar across games', () => {
  it('deduplicates independent games and daily completions and rolls over the new year', () => {
    browserStorage();
    recordGameScore('number-memory', 6, '2026-12-31');
    recordGameScore('chimp-test', 9, '2026-12-31');
    saveDailyCompletion('2026-12-31', result);
    expect(recordPracticeActivity('2026-12-31')).toMatchObject({ current: 1, totalDaysActive: 1 });
    expect(recordPracticeActivity('2027-01-01')).toMatchObject({
      current: 2,
      longest: 2,
      totalDaysActive: 2,
    });
    expect(recordPracticeActivity('2027-01-03')).toEqual({
      current: 1,
      longest: 2,
      totalDaysActive: 3,
      lastCompletedDate: '2027-01-03',
      activeDates: ['2026-12-31', '2027-01-01', '2027-01-03'],
    });
    expect(displayStreak(getStreakState(), '2027-01-05')).toBe(0);
    const days = recentActivity(new Date(2027, 0, 3));
    expect(days).toHaveLength(30);
    expect(days.at(-1)).toEqual({ day: '2027-01-03', active: true });
    expect(days.filter((d) => d.active)).toHaveLength(3);
  });
  it('retains only 365 recent active dates while lifetime counts and recentScores are independent', () => {
    browserStorage();
    vi.spyOn(console, 'log').mockImplementation(() => {});
    for (let i = 0; i < 370; i++)
      recordPracticeActivity(new Date(Date.UTC(2026, 0, i + 1)).toISOString().slice(0, 10));
    expect(getStreakState().activeDates).toHaveLength(365);
    expect(getStreakState()).toMatchObject({ current: 370, longest: 370, totalDaysActive: 370 });
    for (let i = 24; i >= 0; i--) recordGameScore('numbers', i, '2027-01-05');
    expect(getGameStats('numbers')).toMatchObject({
      totalPlays: 25,
      bestScore: 24,
      lastScore: 0,
      recentScores: Array.from({ length: 20 }, (_, i) => 19 - i),
    });
  });
  it('does not credit a second date for a Daily run across midnight', () => {
    browserStorage();
    saveDailyCompletion('2026-12-31', result, '2027-01-01');
    expect(getDailyResult('2026-12-31')).toEqual(result);
    expect(getStreakState().activeDates).toEqual(['2027-01-01']);
  });
  it('reads historical scores and older daily-only streaks without inventing missing dates', () => {
    const data = browserStorage();
    data.set(
      'pm_v1_stats',
      JSON.stringify({
        tiles: { bestScore: 9, totalPlays: 2, lastPlayedDate: '2026-12-30', lastScore: 5 },
      }),
    );
    data.set(
      'pm_v1_streak',
      JSON.stringify({ current: 2, longest: 4, totalDailies: 12, lastCompletedDate: '2026-12-30' }),
    );
    data.set('pm_v1_daily_history', JSON.stringify({ '2026-12-29': { ...result, memoryAge: 30 } }));
    expect(getGameStats('tiles')?.recentScores).toEqual([5]);
    expect(getDailyResult('2026-12-29')?.memoryAge).toBe('30');
    expect(recordPracticeActivity('2026-12-31')).toEqual({
      current: 3,
      longest: 4,
      totalDaysActive: 13,
      lastCompletedDate: '2026-12-31',
      activeDates: ['2026-12-29', '2026-12-30', '2026-12-31'],
    });
  });
});

describe('versioned local backups', () => {
  it('exports, clears only the app prefix, and replaces a snapshot idempotently', () => {
    const data = browserStorage();
    setSeniorMode(true);
    setMuted(true);
    recordGameScore('tiles', 82);
    saveDailyCompletion('2026-12-27', result);
    data.set('unrelated', 'keep');
    data.set('pm_v1_retired', 'remove');
    data.set('pm_v2_future', 'leave');
    const raw = exportLocalProgressJson();
    const backup: ProgressBackup = JSON.parse(raw);
    expect(backup).toMatchObject({
      version: 1,
      prefs: { seniorMode: true, muted: true },
      stats: { tiles: { recentScores: [82] } },
    });
    expect(raw).not.toContain('unrelated');
    clearAllLocalProgress();
    expect([...data.keys()]).toEqual(['unrelated', 'pm_v2_future']);
    expect(getSeniorMode()).toBe(false);
    expect(importLocalProgressJson(raw)).toEqual({ ok: true });
    expect(importLocalProgressJson(raw)).toEqual({ ok: true });
    expect(getGameStats('tiles')?.totalPlays).toBe(1);
    expect(getMuted()).toBe(true);
    expect(getDailyResult('2026-12-27')).toEqual(result);
  });
  it('rejects malformed or unsupported snapshots without changing a single value', () => {
    const data = browserStorage();
    recordGameScore('tiles', 42);
    const before = [...data];
    const b: ProgressBackup = JSON.parse(exportLocalProgressJson());
    const corrupt = [
      null,
      [],
      { ...b, version: 2 },
      { ...b, exportedAt: 'yesterday' },
      { ...b, prefs: { muted: 'true' } },
      { ...b, streak: { ...b.streak, activeDates: ['2026-02-30'] } },
      { ...b, stats: { tiles: { ...b.stats.tiles, recentScores: [1] } } },
      { ...b, dailyHistory: { '2026-02-30': result } },
      { ...b, dailyHistory: { '2026-12-29': { ...result, rounds: [3] } } },
      { ...b, stats: { ['__proto__']: b.stats.tiles } },
    ];
    for (const json of ['{', 'bad json', '', ...corrupt.map((x) => JSON.stringify(x))])
      expect(importLocalProgressJson(json).ok).toBe(false);
    expect([...data]).toEqual(before);
  });
  it('rolls back partial storage writes if the browser quota is exhausted', () => {
    const data = browserStorage();
    recordGameScore('tiles', 10);
    const raw = exportLocalProgressJson();
    recordGameScore('tiles', 20);
    saveDailyCompletion('2026-12-31', result);
    const before = [...data];
    vi.spyOn(window.localStorage, 'setItem')
      .mockImplementationOnce((k, v) => {
        data.set(k, v);
      })
      .mockImplementationOnce(() => {
        throw new Error('quota');
      });
    expect(importLocalProgressJson(raw).ok).toBe(false);
    expect([...data]).toEqual(before);
  });
  it('returns safe defaults or an error on SSR and denied storage', () => {
    vi.stubGlobal('window', undefined);
    const empty = exportLocalProgressJson();
    expect(importLocalProgressJson(empty).ok).toBe(false);
    expect(() => clearAllLocalProgress()).not.toThrow();
    vi.stubGlobal('window', {
      get localStorage(): never {
        throw new Error('blocked');
      },
    });
    expect(importLocalProgressJson(empty).ok).toBe(false);
    expect(() => clearAllLocalProgress()).not.toThrow();
  });
});

describe('local puzzle saves', () => {
  const sudoku: PuzzleSave = {
    kind: 'sudoku',
    seed: 39,
    date: '2026-12-28',
    cells: ['1', ...Array<string>(15).fill('')],
    cursor: 3,
  };
  const crossword: PuzzleSave = {
    kind: 'crossword',
    seed: 888,
    date: '2026-12-28',
    cells: ['', 'N', 'E', 'W', ...Array<string>(21).fill('')],
    cursor: 1,
    direction: 'down',
  };
  it('resumes each board independently, without awarding credit for a partial game', () => {
    const data = browserStorage();
    savePuzzleState('mini-sudoku', sudoku);
    savePuzzleState('mini-crossword-en', crossword);
    expect(data.has('pm_v1_saves')).toBe(true);
    expect(getPuzzleSave('mini-sudoku')).toEqual(sudoku);
    expect(getPuzzleSave('mini-crossword-en')).toEqual(crossword);
    expect(getStreakState().current).toBe(0);
    const raw = exportLocalProgressJson();
    clearPuzzleSave('mini-crossword-en');
    expect(getPuzzleSave('mini-crossword-en')).toBeNull();
    expect(getPuzzleSave('mini-sudoku')).toEqual(sudoku);
    clearAllLocalProgress();
    expect(getPuzzleSave('mini-sudoku')).toBeNull();
    expect(importLocalProgressJson(raw)).toEqual({ ok: true });
    expect(getPuzzleSave('mini-crossword-en')).toEqual(crossword);
  });
  it('rejects invalid cells, out-of-range cursors and unsafe keys before any writes', () => {
    const data = browserStorage();
    savePuzzleState('mini-sudoku', sudoku);
    const before = [...data];
    const snapshot: ProgressBackup = JSON.parse(exportLocalProgressJson());
    for (const saves of [
      { x: { ...crossword, cells: ['LETTER', ''] } },
      { x: { ...sudoku, cursor: 16 } },
      { x: { ...sudoku, cells: Array<string>(16).fill('9') } },
      { ['__proto__']: crossword },
      { x: { ...crossword, direction: 'invalid' } },
      null,
    ]) {
      expect(importLocalProgressJson(JSON.stringify({ ...snapshot, saves })).ok).toBe(false);
    }
    expect([...data]).toEqual(before);
  });
  it('keeps notes, difficulty, seeds and locale-specific numbered grids in a v1 snapshot', () => {
    browserStorage();
    const six: PuzzleSave = {
      kind: 'sudoku',
      date: '2027-01-01',
      seed: 0xffffffff,
      cursor: 1,
      cells: ['6', ...Array<string>(35).fill('')],
      notes: ['', '135', ...Array<string>(34).fill('')],
      mode: 'unlimited',
      difficulty: 'easy',
    };
    const words: PuzzleSave = {
      kind: 'code-cracker',
      date: '2026-12-31',
      seed: 0,
      cursor: 80,
      cells: ['H', ...Array<string>(80).fill('')],
      mode: 'daily',
    };
    savePuzzleState('jigsaw-sudoku-6x6', six);
    savePuzzleState('code-cracker-vi', words);
    savePuzzleState('mini-sudoku', sudoku);
    const raw = exportLocalProgressJson();
    clearAllLocalProgress();
    expect(importLocalProgressJson(raw)).toEqual({ ok: true });
    expect(getPuzzleSave('jigsaw-sudoku-6x6')).toEqual(six);
    expect(getPuzzleSave('code-cracker-vi')).toEqual(words);
    expect(getPuzzleSave('mini-sudoku')).toEqual(sudoku);
    expect(getStreakState().current).toBe(0);
  });
  it('refuses malformed pencil marks, number grids or foreign fields without losing progress', () => {
    const data = browserStorage();
    savePuzzleState('mini-sudoku', sudoku);
    const before = [...data];
    const snapshot: ProgressBackup = JSON.parse(exportLocalProgressJson());
    const blank = Array<string>(36).fill('');
    const six = { ...sudoku, cells: blank, notes: blank };
    const word = { ...sudoku, kind: 'code-cracker', mode: 'daily', cells: Array<string>(81).fill('') };
    for (const x of [
      { ...six, mode: 'test' },
      { ...six, difficulty: 'impossible' },
      { ...six, notes: [] },
      { ...six, cells: ['7', ...blank.slice(1)] },
      { ...six, direction: 'down' },
      ...['2', '66', '17', '31', null].map((n) => ({
        ...six,
        cells: ['2', ...blank.slice(1)],
        notes: [n, ...blank.slice(1)],
      })),
      ...['66', '17', '31', null].map((n) => ({ ...six, notes: [n, ...blank.slice(1)] })),
      { ...word, cells: blank },
      { ...word, cells: ['3', ...word.cells.slice(1)] },
      { ...word, notes: blank },
      { ...word, mode: undefined },
      { ...crossword, mode: 'daily' },
    ])
      expect(importLocalProgressJson(JSON.stringify({ ...snapshot, saves: { x } })).ok).toBe(false);
    expect([...data]).toEqual(before);
  });
  it('round trips two independent crossword editions and a trophy without double-counting a day', () => {
    browserStorage();
    const first: PuzzleSave = {
      kind: 'crossword',
      seed: 1,
      date: '2026-12-28',
      cells: ['', 'A', ''],
      cursor: 1,
      direction: 'down',
      elapsedSeconds: 83,
      relaxed: false,
      autoCheck: false,
      paused: true,
      hideTimer: true,
      savedAt: 301,
    };
    const second: PuzzleSave = {
      ...first,
      seed: 2,
      elapsedSeconds: 35,
      cursor: 0,
      relaxed: true,
      autoCheck: true,
      paused: false,
    };
    savePuzzleState('american-1-vi', first);
    savePuzzleState('american-2-vi', second);
    expect(getStreakState().current).toBe(0);
    recordGameScore('weekly-challenge', 17, '2026-12-28');
    recordGameScore('cryptic', 9, '2026-12-28');
    const raw = exportLocalProgressJson();
    clearAllLocalProgress();
    expect(importLocalProgressJson(raw)).toEqual({ ok: true });
    expect(getPuzzleSave('american-1-vi')).toEqual(first);
    expect(getPuzzleSave('american-2-vi')).toEqual(second);
    expect(getGameStats('weekly-challenge')?.trophy).toBe('weekly-challenge');
    expect(getGameStats('cryptic')?.trophy).toBeUndefined();
    expect(getStreakState().totalDaysActive).toBe(1);
  });
  it('rejects corrupt clocks and contradictory pace flags atomically', () => {
    const data = browserStorage();
    savePuzzleState('quick-1-en', crossword);
    const before = [...data];
    const snapshot: ProgressBackup = JSON.parse(exportLocalProgressJson());
    for (const change of [
      { elapsedSeconds: 0.5 },
      { elapsedSeconds: -20 },
      { savedAt: 'soon' },
      { autoCheck: 1 },
      { relaxed: 'yes' },
      { paused: null },
      { hideTimer: 2 },
      { relaxed: false, autoCheck: true },
    ]) {
      expect(
        importLocalProgressJson(
          JSON.stringify({ ...snapshot, saves: { entry: { ...crossword, ...change } } }),
        ).ok,
      ).toBe(false);
    }
    expect([...data]).toEqual(before);
  });
  it('does not persist grids during the static build', () => {
    vi.stubGlobal('window', undefined);
    savePuzzleState('sudoku', sudoku);
    expect(getPuzzleSave('sudoku')).toBeNull();
  });
});
