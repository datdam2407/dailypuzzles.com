import { createSeededRng, seededInt, seededShuffle } from './prng';
import type { GameMode, Locale } from './runtime';
import { WHEEL_PACKS, type WheelPack } from './wheel-packs';

export const WHEEL_ID = 'wheel-words';
export const MIN_LETTERS = 3;

export interface WheelEntry {
  word: string;
  key: string;
  clue: string;
  fullWheel: boolean;
}

export interface WheelRound {
  locale: Locale;
  center: string;
  outer: readonly string[];
  entries: readonly WheelEntry[];
  found: readonly WheelEntry[];
}

/** Only Vietnamese folds tone marks, vowel marks, đ and space between syllables. */
export function wheelKey(input: string, locale: Locale): string {
  const text = input.trim().toLowerCase();
  return locale === 'vi'
    ? text.normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd').replace(/\s+/gu, '')
    : text;
}

export function makeWheel(pack: WheelPack, locale: Locale, rng: () => number): WheelRound {
  const letters = [pack.center, ...pack.outer];
  return {
    locale,
    center: pack.center,
    outer: seededShuffle([...pack.outer], rng),
    entries: pack.entries.map(([word, clue]) => {
      const key = wheelKey(word, locale);
      return { word, clue, key, fullWheel: letters.every((letter) => key.includes(letter)) };
    }),
    found: [],
  };
}

export function startWheel(
  locale: Locale,
  mode: GameMode,
  date: string,
  lastCenter?: string,
): WheelRound {
  const rng = createSeededRng(mode, `${WHEEL_ID}:${locale}`, date);
  // Each pack in a language has a unique center. Never repeat it on a practice replay.
  const packs = WHEEL_PACKS[locale].filter(({ center }) => mode === 'daily' || center !== lastCenter);
  return makeWheel(packs[seededInt(rng, 0, packs.length - 1)], locale, rng);
}

export function shuffleWheel(round: WheelRound, rng: () => number = Math.random): WheelRound {
  const outer = seededShuffle(round.outer, rng);
  // A random shuffle can return its input. Always give the player a new view.
  if (outer.every((letter, index) => letter === round.outer[index])) outer.push(...outer.splice(0, 1));
  return { ...round, outer };
}

type GuessResult =
  | { kind: 'short' | 'outside' | 'center' | 'unknown' | 'duplicate' | 'complete' }
  | { kind: 'found'; entry: WheelEntry; round: WheelRound };

export function checkWheelWord(round: WheelRound, input: string): GuessResult {
  if (round.found.length === round.entries.length) return { kind: 'complete' };
  const key = wheelKey(input, round.locale);
  if (key.length < MIN_LETTERS) return { kind: 'short' };
  if ([...key].some((letter) => letter !== round.center && !round.outer.includes(letter))) {
    return { kind: 'outside' };
  }
  if (!key.includes(round.center)) return { kind: 'center' };
  const entry = round.entries.find((target) => target.key === key);
  if (!entry) return { kind: 'unknown' };
  if (round.found.includes(entry)) return { kind: 'duplicate' };
  return { kind: 'found', entry, round: { ...round, found: [...round.found, entry] } };
}

/** Cycle through remaining answers, even if the last hinted word was just solved. */
export function wheelHint(round: WheelRound, previous?: WheelEntry): WheelEntry | undefined {
  const { entries, found } = round;
  const start = previous ? entries.indexOf(previous) + 1 : 0;
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[(i + start) % entries.length];
    if (!found.includes(entry)) return entry;
  }
}

export function wheelGroups({ entries, found }: WheelRound) {
  const lengths = new Set(entries.map(({ key }) => key.length));
  return [...lengths]
    .sort((a, b) => a - b)
    .map((length) => ({
      length,
      total: entries.filter(({ key }) => key.length === length).length,
      words: found.filter(({ key }) => key.length === length),
    }));
}

export function wheelScore({ found, entries }: WheelRound) {
  return {
    score: found.length,
    total: entries.length,
    accuracyPct: Math.round((100 * found.length) / entries.length),
    complete: found.length === entries.length,
  };
}
