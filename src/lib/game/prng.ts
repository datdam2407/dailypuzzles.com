export function fnv1aHash(str: string): number {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A daily edition is indexed by the calendar visible on the player's device. */
export function getTodayDateString(date: Date = new Date()): string {
  if (!Number.isFinite(date.getTime())) throw new RangeError('Invalid local date');
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${String(date.getFullYear()).padStart(4, '0')}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** ISO date-only strings are ordinal calendar labels, never local elapsed milliseconds.
 * This subtraction counts a daylight-saving day as one even at 23 or 25 hours. */
export function calendarDaysBetween(from: string, to: string): number {
  return (Date.parse(to) - Date.parse(from)) / 86_400_000;
}
export function localMidnightDelay(now: Date = new Date()): number {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return next.getTime() - now.getTime();
}
export function getDailyEditionNumber(dateStr: string, epochStr = '2026-12-01'): number {
  return Math.max(1, calendarDaysBetween(epochStr, dateStr) + 1);
}

export function getDailySeed(dateStr: string, gameId: string): number {
  return fnv1aHash(`${dateStr}::${gameId}::puzzlelab-v1`);
}

export function createSeededRng(
  mode: 'daily' | 'unlimited',
  gameId: string,
  dateStr = getTodayDateString(),
): () => number {
  const seed =
    mode === 'daily'
      ? getDailySeed(dateStr, gameId)
      : (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
  return mulberry32(seed);
}

export function seededShuffle<T>(items: readonly T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function seededInt(rng: () => number, min: number, maxInclusive: number): number {
  return Math.floor(rng() * (maxInclusive - min + 1)) + min;
}
