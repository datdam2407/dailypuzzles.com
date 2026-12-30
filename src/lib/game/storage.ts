import type { GameMode } from './runtime';
import type { Difficulty } from './sudoku';
import { calendarDaysBetween, getTodayDateString } from './prng';

declare global {
  interface WindowEventMap {
    'senior-mode-change': CustomEvent<{ enabled: boolean }>;
  }
}
export interface GameStats {
  trophy?: 'weekly-challenge';
  bestScore: number;
  totalPlays: number;
  lastScore: number;
  lastPlayedDate: string;
  recentScores: number[];
}
export interface StreakState {
  current: number;
  longest: number;
  lastCompletedDate: string | null;
  totalDaysActive: number;
  activeDates: string[];
}
export interface DailyResult {
  score: number;
  memoryAge: string;
  percentile: number;
  rounds: [number, number, number];
  shareText: string;
}
interface GridSnapshot {
  date: string;
  seed: number;
  cells: string[];
  cursor: number;
}
export type PuzzleSave = GridSnapshot &
  (
    | {
        kind: 'crossword';
        direction?: 'across' | 'down';
        elapsedSeconds?: number;
        savedAt?: number;
        relaxed?: boolean;
        autoCheck?: boolean;
        hideTimer?: boolean;
        paused?: boolean;
      }
    | { kind: 'code-cracker'; mode: GameMode }
    // Missing difficulty identifies the original 4x4/9x9 generator, even after editing.
    | { kind: 'sudoku'; mode?: GameMode; difficulty?: Difficulty; notes?: string[] }
  );
export interface ProgressBackup {
  version: 1;
  exportedAt: string;
  streak: StreakState;
  stats: Record<string, GameStats>;
  saves: Record<string, PuzzleSave>;
  dailyHistory: Record<string, DailyResult>;
  prefs: { seniorMode: boolean; muted: boolean };
}
const keys = {
  senior: 'pm_v1_senior_mode',
  muted: 'pm_v1_muted',
  streak: 'pm_v1_streak',
  stats: 'pm_v1_stats',
  history: 'pm_v1_daily_history',
  saves: 'pm_v1_saves',
} as const;
type Key = (typeof keys)[keyof typeof keys];
const limits = { days: 365, scores: 20, history: 180 };
export const MAX_BACKUP_BYTES = 2_000_000;
// A disabled or full storage area must never stop play. The unsaved values are
// ephemeral, scoped to this browser window only and never sent to another store.
const pending = new WeakMap<Window, Map<Key, string>>();
export function isBrowser() {
  return typeof window !== 'undefined';
}
function read(key: Key): unknown {
  if (!isBrowser()) return null;
  try {
    const text = pending.get(window)?.get(key) ?? window.localStorage.getItem(key);
    return text === null ? null : JSON.parse(text);
  } catch {
    return null;
  }
}
function write(key: Key, value: unknown) {
  if (!isBrowser()) return;
  const json = JSON.stringify(value);
  try {
    window.localStorage.setItem(key, json);
    pending.get(window)?.delete(key);
  } catch {
    const data = pending.get(window) ?? new Map<Key, string>();
    data.set(key, json);
    pending.set(window, data);
  }
}
export function progressIsPersistent() {
  if (!isBrowser()) return false;
  try {
    return !!window.localStorage && !pending.get(window)?.size;
  } catch {
    return false;
  }
}
function notify() {
  if (isBrowser() && typeof window.dispatchEvent === 'function')
    window.dispatchEvent(new Event('puzzlelab:score'));
}
export const getSeniorMode = () => read(keys.senior) === true;
export const getMuted = () => read(keys.muted) === true;
export const setSeniorMode = (enabled: boolean) => write(keys.senior, enabled);
export const setMuted = (muted: boolean) => write(keys.muted, muted);
function record(v: unknown): v is Record<string, unknown> {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}
function exact(value: Record<string, unknown>, fields: string[]) {
  return Object.keys(value).length === fields.length && fields.every((key) => Object.hasOwn(value, key));
}
function count(n: unknown): n is number {
  return typeof n === 'number' && Number.isSafeInteger(n) && n >= 0;
}
function score(n: unknown): n is number {
  return typeof n === 'number' && Number.isFinite(n) && n >= 0;
}
function date(s: unknown): s is string {
  if (typeof s !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(s)) return false;
  const noon = new Date(`${s}T12:00:00`);
  return Number.isFinite(noon.getTime()) && getTodayDateString(noon) === s;
}
function id(key: string) {
  return (
    /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,119}$/.test(key) &&
    !['constructor', 'prototype', '__proto__'].includes(key)
  );
}
function parseGame(value: unknown, legacy = false): GameStats | null {
  if (
    !record(value) ||
    !score(value.bestScore) ||
    !score(value.lastScore) ||
    !count(value.totalPlays) ||
    value.totalPlays < 1 ||
    !date(value.lastPlayedDate)
  )
    return null;
  if (value.trophy !== undefined && value.trophy !== 'weekly-challenge') return null;
  const recent = legacy && value.recentScores === undefined ? [value.lastScore] : value.recentScores;
  if (
    !legacy &&
    !exact(value, [
      'bestScore',
      'lastScore',
      'lastPlayedDate',
      'totalPlays',
      'recentScores',
      ...(value.trophy ? ['trophy'] : []),
    ])
  )
    return null;
  if (
    !Array.isArray(recent) ||
    !recent.length ||
    recent.length > Math.min(limits.scores, value.totalPlays) ||
    !recent.every(score) ||
    recent.at(-1) !== value.lastScore ||
    Math.max(...recent) > value.bestScore
  )
    return null;
  return {
    bestScore: value.bestScore,
    totalPlays: value.totalPlays,
    lastScore: value.lastScore,
    lastPlayedDate: value.lastPlayedDate,
    recentScores: [...recent],
    ...(value.trophy && { trophy: value.trophy }),
  };
}
function parseDaily(value: unknown, legacy = false): DailyResult | null {
  if (
    !record(value) ||
    !score(value.score) ||
    value.score > 100 ||
    !score(value.percentile) ||
    value.percentile > 100 ||
    typeof value.shareText !== 'string' ||
    value.shareText.length > 3000
  )
    return null;
  if (!legacy && !exact(value, ['score', 'memoryAge', 'percentile', 'rounds', 'shareText'])) return null;
  const age = legacy && score(value.memoryAge) ? String(value.memoryAge) : value.memoryAge;
  const rounds = value.rounds;
  if (
    typeof age !== 'string' ||
    age.length > 80 ||
    !Array.isArray(rounds) ||
    rounds.length !== 3 ||
    !rounds.every(score) ||
    rounds.some((n) => n > 100)
  )
    return null;
  return {
    score: value.score,
    memoryAge: age,
    percentile: value.percentile,
    rounds: [rounds[0], rounds[1], rounds[2]],
    shareText: value.shareText,
  };
}
// Tolerate a damaged sibling on ordinary reads. Imports instead reject the whole
// document before any write. Never treat an imported key as a storage key.
function parseMap<T>(
  raw: unknown,
  validKey: (s: string) => boolean,
  parse: (v: unknown, legacy: boolean) => T | null,
  legacy: boolean,
): Map<string, T> | null {
  if (!record(raw)) return null;
  const map = new Map<string, T>();
  for (const [key, entry] of Object.entries(raw)) {
    const item = validKey(key) ? parse(entry, legacy) : null;
    if (!item) {
      if (!legacy) return null;
      continue;
    }
    map.set(key, item);
  }
  return map;
}
function parseSave(value: unknown): PuzzleSave | null {
  if (
    !record(value) ||
    !date(value.date) ||
    !count(value.seed) ||
    value.seed > 0xffffffff ||
    !count(value.cursor) ||
    !Array.isArray(value.cells) ||
    value.cursor >= value.cells.length
  )
    return null;
  const { kind, cells, cursor, seed, direction, mode, difficulty, notes } = value;
  const hasOnly = (...optional: string[]) =>
    exact(value, [
      'kind',
      'date',
      'seed',
      'cells',
      'cursor',
      ...optional.filter((key) => Object.hasOwn(value, key)),
    ]);
  if (cells.length > 225 || !cells.every((c) => typeof c === 'string')) return null;
  const base: GridSnapshot = { date: value.date, seed, cursor, cells: [...cells] };
  if (mode !== undefined && mode !== 'daily' && mode !== 'unlimited') return null;
  if (kind === 'sudoku') {
    if (!hasOnly('mode', 'difficulty', 'notes') || ![16, 36, 81].includes(cells.length)) return null;
    if (
      difficulty !== undefined &&
      difficulty !== 'easy' &&
      difficulty !== 'medium' &&
      difficulty !== 'hard'
    )
      return null;
    const n = Math.sqrt(cells.length);
    const digits = '123456789'.slice(0, n);
    if (!cells.every((c) => c === '' || (c.length === 1 && digits.includes(c)))) return null;
    // Notes are sorted, unique candidates, never hidden under a clue or player digit.
    if (
      notes !== undefined &&
      (!Array.isArray(notes) ||
        notes.length !== cells.length ||
        !notes.every(
          (text, i) =>
            typeof text === 'string' &&
            text.length <= n &&
            (!text || !cells[i]) &&
            [...text].every((digit, j) => digits.includes(digit) && (!j || digit > text[j - 1])),
        ))
    )
      return null;
    return {
      ...base,
      kind,
      ...(mode && { mode }),
      ...(difficulty && { difficulty }),
      ...(notes && { notes: [...notes] }),
    };
  }
  if (!cells.every((c) => /^[A-Z]?$/.test(c))) return null;
  if (kind === 'code-cracker') {
    if (!hasOnly('mode') || !mode || ![81, 100, 121].includes(cells.length)) return null;
    return { ...base, kind, mode };
  }
  if (
    kind !== 'crossword' ||
    !hasOnly('direction', 'elapsedSeconds', 'savedAt', 'relaxed', 'autoCheck', 'hideTimer', 'paused')
  )
    return null;
  const { elapsedSeconds, savedAt, relaxed, autoCheck, hideTimer, paused } = value;
  if (elapsedSeconds !== undefined && (!count(elapsedSeconds) || elapsedSeconds > 315360000))
    return null;
  if (savedAt !== undefined && !count(savedAt)) return null;
  if (relaxed !== undefined && typeof relaxed !== 'boolean') return null;
  if (autoCheck !== undefined && typeof autoCheck !== 'boolean') return null;
  if (hideTimer !== undefined && typeof hideTimer !== 'boolean') return null;
  if (paused !== undefined && typeof paused !== 'boolean') return null;
  if (relaxed === false && autoCheck === true) return null;
  if (direction !== undefined && direction !== 'across' && direction !== 'down') return null;
  return {
    ...base,
    kind,
    ...(direction && { direction }),
    ...(elapsedSeconds !== undefined && { elapsedSeconds }),
    ...(savedAt !== undefined && { savedAt }),
    ...(relaxed !== undefined && { relaxed }),
    ...(autoCheck !== undefined && { autoCheck }),
    ...(hideTimer !== undefined && { hideTimer }),
    ...(paused !== undefined && { paused }),
  };
}
function saves() {
  return parseMap(read(keys.saves), id, parseSave, true) ?? new Map<string, PuzzleSave>();
}
export function getPuzzleSave(gameId: string): PuzzleSave | null {
  return saves().get(gameId) ?? null;
}
export function getAllPuzzleSaves(): Record<string, PuzzleSave> {
  return Object.fromEntries(saves());
}
export function savePuzzleState(gameId: string, save: PuzzleSave) {
  const checked = parseSave(save);
  if (!checked || !id(gameId)) return;
  const existing = saves();
  existing.set(gameId, checked);
  write(keys.saves, Object.fromEntries(existing));
}
export function clearPuzzleSave(gameId: string) {
  const existing = saves();
  if (existing.delete(gameId)) write(keys.saves, Object.fromEntries(existing));
}

function stats() {
  return parseMap(read(keys.stats), id, parseGame, true) ?? new Map<string, GameStats>();
}
function history() {
  const map = parseMap(read(keys.history), date, parseDaily, true) ?? new Map<string, DailyResult>();
  for (const day of [...map.keys()].sort().slice(0, -limits.history)) map.delete(day);
  return map;
}
export function getAllGameStats(): Record<string, GameStats> {
  return Object.fromEntries(stats());
}
export function getGameStats(gameId: string): GameStats | null {
  return stats().get(gameId) ?? null;
}
export function getDailyResult(dateStr: string): DailyResult | null {
  return history().get(dateStr) ?? null;
}
export function getEarlierDailyScores(dateStr: string): number[] {
  return [...history()].filter(([day]) => day < dateStr).map(([, v]) => v.score);
}
function emptyStreak(): StreakState {
  return { current: 0, longest: 0, lastCompletedDate: null, totalDaysActive: 0, activeDates: [] };
}
function parseStreak(raw: unknown): StreakState | null {
  if (
    !record(raw) ||
    !exact(raw, ['current', 'longest', 'lastCompletedDate', 'totalDaysActive', 'activeDates'])
  )
    return null;
  const { current, longest, lastCompletedDate, totalDaysActive, activeDates } = raw;
  if (
    !count(current) ||
    !count(longest) ||
    !count(totalDaysActive) ||
    current > longest ||
    longest > totalDaysActive ||
    !Array.isArray(activeDates) ||
    activeDates.length > limits.days ||
    activeDates.length > totalDaysActive
  )
    return null;
  if (!activeDates.every((day, i) => date(day) && (i === 0 || day > activeDates[i - 1]))) return null;
  if (lastCompletedDate === null) return totalDaysActive === 0 ? emptyStreak() : null;
  if (!date(lastCompletedDate) || activeDates.at(-1) !== lastCompletedDate || !totalDaysActive)
    return null;
  return { current, longest, lastCompletedDate, totalDaysActive, activeDates: [...activeDates] };
}
export function getStreakState(): StreakState {
  const raw = read(keys.streak);
  const state = parseStreak(raw);
  if (state) return state;
  // Legacy data had only a Daily counter and no calendar. Preserve known dates
  // and totals without inventing dates or shifting existing edition labels.
  if (
    record(raw) &&
    count(raw.totalDailies) &&
    count(raw.current) &&
    count(raw.longest) &&
    date(raw.lastCompletedDate)
  ) {
    const last = raw.lastCompletedDate;
    const days = [...new Set([...history().keys(), last])]
      .filter((day) => day <= last)
      .sort()
      .slice(-limits.days);
    const longest = Math.max(raw.current, raw.longest);
    return {
      current: raw.current,
      longest,
      lastCompletedDate: last,
      totalDaysActive: Math.max(raw.totalDailies, longest, days.length),
      activeDates: days,
    };
  }
  return emptyStreak();
}
export function nextStreakState(streak: StreakState, dateStr: string): StreakState {
  const last = streak.lastCompletedDate;
  if (!date(dateStr) || (last !== null && dateStr <= last)) return streak;
  const current = last !== null && calendarDaysBetween(last, dateStr) === 1 ? streak.current + 1 : 1;
  return {
    current,
    longest: Math.max(current, streak.longest),
    lastCompletedDate: dateStr,
    totalDaysActive: streak.totalDaysActive + 1,
    activeDates: [...streak.activeDates, dateStr].slice(-limits.days),
  };
}
export function displayStreak(streak: StreakState, today = getTodayDateString()) {
  const diff = streak.lastCompletedDate
    ? calendarDaysBetween(streak.lastCompletedDate, today)
    : Infinity;
  return diff >= 0 && diff <= 1 ? streak.current : 0;
}
export function recentActivity(now: Date = new Date()) {
  const active = new Set(getStreakState().activeDates);
  return Array.from({ length: 30 }, (_, i) => {
    const day = getTodayDateString(
      new Date(now.getFullYear(), now.getMonth(), now.getDate() + i - 29, 12),
    );
    return { day, active: active.has(day) };
  });
}
export function recordPracticeActivity(dateStr = getTodayDateString()): StreakState {
  const previous = getStreakState();
  if (!isBrowser()) return previous;
  const next = nextStreakState(previous, dateStr);
  if (next !== previous) {
    write(keys.streak, next);
    notify();
  }
  return next;
}
export function recordGameScore(
  gameId: string,
  value: number,
  dateStr = getTodayDateString(),
): GameStats {
  if (!id(gameId) || !score(value) || !date(dateStr))
    throw new RangeError('Invalid score, game ID or calendar date');
  const games = stats();
  const previous = games.get(gameId);
  const next: GameStats = {
    ...(gameId === 'weekly-challenge' && { trophy: 'weekly-challenge' }),
    bestScore: Math.max(previous?.bestScore ?? value, value),
    totalPlays: (previous?.totalPlays ?? 0) + 1,
    lastScore: value,
    lastPlayedDate: dateStr,
    recentScores: [...(previous?.recentScores ?? []), value].slice(-limits.scores),
  };
  games.set(gameId, next);
  write(keys.stats, Object.fromEntries(games));
  recordPracticeActivity(dateStr);
  return next;
}
export function saveDailyCompletion(
  dateStr: string,
  payload: DailyResult,
  activityDate = dateStr,
): StreakState {
  const result = parseDaily(payload);
  if (!result || !date(dateStr) || !date(activityDate) || !isBrowser()) return getStreakState();
  const days = history();
  days.set(dateStr, result);
  for (const day of [...days.keys()].sort().slice(0, -limits.history)) days.delete(day);
  write(keys.history, Object.fromEntries(days));
  const state = recordPracticeActivity(activityDate);
  notify();
  return state;
}
export function exportLocalProgressJson(): string {
  const backup: ProgressBackup = {
    version: 1,
    exportedAt: new Date().toISOString(),
    streak: getStreakState(),
    stats: getAllGameStats(),
    saves: getAllPuzzleSaves(),
    dailyHistory: Object.fromEntries(history()),
    prefs: { seniorMode: getSeniorMode(), muted: getMuted() },
  };
  return JSON.stringify(backup, null, 2);
}
export type ImportResult = { ok: true } | { ok: false; error: string };
function decodeBackup(json: string): ProgressBackup | null {
  if (typeof json !== 'string' || new TextEncoder().encode(json).length > MAX_BACKUP_BYTES) return null;
  const data: unknown = JSON.parse(json);
  if (
    !record(data) ||
    !exact(data, [
      'version',
      'exportedAt',
      'streak',
      'stats',
      'dailyHistory',
      'prefs',
      ...(Object.hasOwn(data, 'saves') ? ['saves'] : []),
    ]) ||
    data.version !== 1 ||
    typeof data.exportedAt !== 'string' ||
    !/^\d{4}-\d\d-\d\dT/.test(data.exportedAt) ||
    !date(data.exportedAt.slice(0, 10)) ||
    !Number.isFinite(Date.parse(data.exportedAt))
  )
    return null;
  const { prefs } = data;
  if (
    !record(prefs) ||
    !exact(prefs, ['seniorMode', 'muted']) ||
    typeof prefs.seniorMode !== 'boolean' ||
    typeof prefs.muted !== 'boolean'
  )
    return null;
  const streak = parseStreak(data.streak),
    games = parseMap(data.stats, id, parseGame, false),
    days = parseMap(data.dailyHistory, date, parseDaily, false);
  // A version-one backup made before resumable grids cannot contain a save map.
  const boards = parseMap(data.saves === undefined ? {} : data.saves, id, parseSave, false);
  if (!streak || !games || !days || days.size > limits.history || !boards || boards.size > 256)
    return null;
  return {
    version: 1,
    exportedAt: data.exportedAt,
    streak,
    stats: Object.fromEntries(games),
    saves: Object.fromEntries(boards),
    dailyHistory: Object.fromEntries(days),
    prefs: { seniorMode: prefs.seniorMode, muted: prefs.muted },
  };
}
/** Restore a complete snapshot. Do not combine play totals twice when a file is reused. */
export function importLocalProgressJson(rawJson: string): ImportResult {
  let data: ProgressBackup | null;
  try {
    data = decodeBackup(rawJson);
  } catch {
    data = null;
  }
  if (!data) return { ok: false, error: 'Invalid or unsupported progress backup.' };
  if (!isBrowser()) return { ok: false, error: 'Browser storage unavailable.' };
  const updates: [Key, unknown][] = [
    [keys.history, data.dailyHistory],
    [keys.saves, data.saves],
    [keys.stats, data.stats],
    [keys.streak, data.streak],
    [keys.senior, data.prefs.seniorMode],
    [keys.muted, data.prefs.muted],
  ];
  const written: [Key, string | null][] = [];
  try {
    const storage = window.localStorage;
    const values = updates.map(([key, value]) => ({
      key,
      json: JSON.stringify(value),
      before: storage.getItem(key),
    }));
    for (const { key, json, before } of values) {
      storage.setItem(key, json);
      written.push([key, before]);
    }
  } catch {
    for (const [key, before] of written.reverse()) {
      try {
        if (before === null) window.localStorage.removeItem(key);
        else window.localStorage.setItem(key, before);
      } catch {
        return { ok: false, error: 'Restore interrupted. Check browser storage.' };
      }
    }
    return { ok: false, error: 'Unable to restore to browser storage.' };
  }
  pending.delete(window);
  notify();
  return { ok: true };
}
export function clearAllLocalProgress(): void {
  if (!isBrowser()) return;
  try {
    const storage = window.localStorage;
    for (let i = storage.length - 1; i >= 0; i--) {
      const key = storage.key(i);
      if (key?.startsWith('pm_v1_')) storage.removeItem(key);
    }
  } catch {
    /* The browser may deny access. Only page-local state can then be cleared. */
  } finally {
    pending.delete(window);
    notify();
  }
}
