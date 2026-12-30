import { createSeededRng, seededInt } from './prng';
import type { GameMode } from './runtime';
export const sequenceId = 'sequence-memory';
export const sequenceTiles = [
  {
    id: 1,
    color: '#4338ca',
    symbol: 'Circle',
    vi: 'Hình tròn',
    hz: 261.63,
    path: 'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
  },
  { id: 2, color: '#047857', symbol: 'Triangle', vi: 'Tam giác', hz: 293.66, path: 'M12 2 23 21H1Z' },
  {
    id: 3,
    color: '#b45309',
    symbol: 'Diamond',
    vi: 'Hình thoi',
    hz: 329.63,
    path: 'M12 1 22 12 12 23 2 12Z',
  },
  { id: 4, color: '#be123c', symbol: 'Square', vi: 'Hình vuông', hz: 392, path: 'M3 3H21V21H3Z' },
  {
    id: 5,
    color: '#0369a1',
    symbol: 'Star',
    vi: 'Ngôi sao',
    hz: 440,
    path: 'M12 1 15.2 8 23 9 17.2 14.3 18.9 22 12 18 5.1 22 6.8 14.3 1 9 8.8 8Z',
  },
  {
    id: 6,
    color: '#6d28d9',
    symbol: 'Plus',
    vi: 'Dấu cộng',
    hz: 523.25,
    path: 'M9 2H15V9H22V15H15V22H9V15H2V9H9Z',
  },
  {
    id: 7,
    color: '#0f766e',
    symbol: 'Hexagon',
    vi: 'Lục giác',
    hz: 587.33,
    path: 'M12 1 22 6.5V17.5L12 23 2 17.5V6.5Z',
  },
  {
    id: 8,
    color: '#c2410c',
    symbol: 'Ring',
    vi: 'Vòng khuyên',
    hz: 659.25,
    path: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M17.5 12a5.5 5.5 0 1 1-11 0 5.5 5.5 0 1 1 11 0',
  },
  {
    id: 9,
    color: '#334155',
    symbol: 'Heart',
    vi: 'Trái tim',
    hz: 783.99,
    path: 'M12 22 3 13C-4 4 6-2 12 6 18-2 28 4 21 13Z',
  },
] as const;
export function sequenceTiming(relaxed: boolean) {
  return relaxed ? { on: 720, gap: 330 } : { on: 480, gap: 220 };
}
export function sequenceStream(mode: GameMode, date: string) {
  const rng = createSeededRng(mode, sequenceId, date);
  return (previous: readonly number[]) => [...previous, seededInt(rng, 1, 9)];
}
export function checkStep(pattern: readonly number[], position: number, pressed: number) {
  if (pressed !== pattern[position]) return 'miss';
  return position === pattern.length - 1 ? 'cleared' : 'continue';
}
export function sequencePercentile(level: number) {
  return level <= 4
    ? 12
    : level <= 6
      ? 28
      : level <= 8
        ? 48
        : level <= 10
          ? 68
          : level <= 13
            ? 84
            : level <= 16
              ? 94
              : 98;
}
