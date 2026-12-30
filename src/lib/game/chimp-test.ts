import { createSeededRng, seededShuffle } from './prng';
import type { GameMode } from './runtime';
export const chimpId = 'chimp-test';
export const EXTRA_PREVIEW_MS = 1500;
export const layouts = {
  desktop: { columns: 8, rows: 5, cells: 40, cap: 40 },
  mobile: { columns: 5, rows: 6, cells: 30, cap: 25 },
} as const;
export type BoardSize = keyof typeof layouts;
export interface ChimpRun {
  size: BoardSize;
  positions: readonly number[];
  level: number;
  cleared: number;
  strikes: number;
  next: number;
  hits: number;
  misses: number;
  phase: 'study' | 'masked' | 'retry' | 'cleared' | 'done';
}
export function chimpLayouts(mode: GameMode, date: string, size: BoardSize) {
  const { cells } = layouts[size];
  const rng = createSeededRng(mode, `${chimpId}:${cells}`, date);
  const pool = Array.from({ length: cells }, (_, i) => i);
  return (n: number, previous: readonly number[] = []) => {
    const positions = seededShuffle(pool, rng).slice(0, n);
    if (positions.every((cell, i) => previous[i] === cell))
      [positions[0], positions[1]] = [positions[1], positions[0]];
    return positions;
  };
}
export function startChimp(size: BoardSize, deal: ReturnType<typeof chimpLayouts>): ChimpRun {
  return {
    size,
    positions: deal(4),
    level: 4,
    cleared: 0,
    strikes: 3,
    next: 1,
    hits: 0,
    misses: 0,
    phase: 'study',
  };
}
export function chooseChimp(run: ChimpRun, cell: number): ChimpRun {
  if (run.phase !== 'study' && run.phase !== 'masked') return run;
  const number = run.positions.indexOf(cell) + 1;
  if (number < run.next) return run;
  if (number !== run.next) {
    const strikes = run.strikes - 1;
    return { ...run, strikes, misses: run.misses + 1, phase: strikes ? 'retry' : 'done' };
  }
  const correct = { ...run, hits: run.hits + 1, next: run.next + 1 };
  if (number === run.level)
    return {
      ...correct,
      cleared: run.level,
      phase: run.level === layouts[run.size].cap ? 'done' : 'cleared',
    };
  return { ...correct, phase: 'masked' };
}
export function advanceChimp(run: ChimpRun, deal: ReturnType<typeof chimpLayouts>): ChimpRun {
  if (run.phase !== 'retry' && run.phase !== 'cleared') return run;
  const level = run.phase === 'cleared' ? run.level + 1 : run.level;
  return { ...run, level, positions: deal(level, run.positions), next: 1, phase: 'study' };
}
export function chimpPercentile(n: number) {
  return n <= 5
    ? 15
    : n === 6
      ? 28
      : n === 7
        ? 42
        : n === 8
          ? 58
          : n === 9
            ? 72
            : n === 10
              ? 84
              : n <= 12
                ? 92
                : 98;
}
