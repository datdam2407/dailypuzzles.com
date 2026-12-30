import type { GameMode } from './runtime';
import { createSeededRng, seededShuffle, seededInt } from './prng';
export const dualId = 'dual-n-back';
export const consonants = ['C', 'H', 'K', 'L', 'Q', 'R', 'S', 'T'] as const;
export const positions = [0, 1, 2, 3, 5, 6, 7, 8] as const;
export const nLevels = [1, 2, 3] as const;
export type NLevel = (typeof nLevels)[number];
export interface Trial {
  position: number;
  letter: (typeof consonants)[number];
}
export interface ResponsePair {
  position: boolean;
  letter: boolean;
}
export type Channel = keyof ResponsePair;
export const trialTiming = (relaxed: boolean) =>
  relaxed ? { interval: 3600, cue: 1000 } : { interval: 2600, cue: 600 };
export const defaultLevel = (relaxed: boolean): NLevel => (relaxed ? 1 : 2);
export const scoredTrials = 20;

/** Two six-target schedules, avoiding both disjoint and near-identical streams. */
export function generateBlock(mode: GameMode, date: string, n: NLevel): Trial[] {
  const rng = createSeededRng(mode, `${dualId}:${n}`, date);
  const steps = Array.from({ length: scoredTrials }, (_, i) => i + n);
  const positionHits = seededShuffle(steps, rng).slice(0, 6);
  const letters = seededShuffle(steps, rng);
  const letterHits = letters.slice(0, 6);
  const dual = letterHits.filter((i) => positionHits.includes(i));
  if (!dual.length) letterHits[0] = positionHits[0];
  if (dual.length > 3) {
    const replacements = letters.slice(6).filter((i) => !positionHits.includes(i));
    dual.slice(3).forEach((i, k) => (letterHits[letterHits.indexOf(i)] = replacements[k]));
  }
  function draw<T>(pool: readonly T[], previous?: T) {
    const candidates = pool.filter((item) => item !== previous);
    return candidates[seededInt(rng, 0, candidates.length - 1)];
  }
  const block: Trial[] = [];
  for (let i = 0; i < scoredTrials + n; i++) {
    const prior = block[i - n];
    block.push({
      position: positionHits.includes(i) ? prior.position : draw(positions, prior?.position),
      letter: letterHits.includes(i) ? prior.letter : draw(consonants, prior?.letter),
    });
  }
  return block;
}
export function matchesAt(block: readonly Trial[], i: number, n: NLevel): ResponsePair {
  return {
    position: i >= n && block[i].position === block[i - n].position,
    letter: i >= n && block[i].letter === block[i - n].letter,
  };
}
export function recommendLevel(n: NLevel, score: number): NLevel {
  if (score >= 80) return n === 1 ? 2 : 3;
  if (score < 50) return n === 3 ? 2 : 1;
  return n;
}
export function evaluateBlock(block: readonly Trial[], answers: readonly ResponsePair[], n: NLevel) {
  if (block.length !== scoredTrials + n)
    throw new RangeError('A block must contain N warm-up cues and 20 scored trials.');
  function evaluate(channel: Channel) {
    let hits = 0,
      misses = 0,
      falseAlarms = 0,
      correctRejections = 0;
    for (let i = n; i < block.length; i++) {
      const pressed = answers[i]?.[channel] ?? false;
      if (matchesAt(block, i, n)[channel]) {
        if (pressed) hits++;
        else misses++;
      } else if (pressed) falseAlarms++;
      else correctRejections++;
    }
    return {
      hits,
      misses,
      falseAlarms,
      correctRejections,
      accuracyPct: (100 * (hits + correctRejections)) / scoredTrials,
    };
  }
  const position = evaluate('position'),
    letter = evaluate('letter');
  const score = (position.accuracyPct + letter.accuracyPct) / 2;
  return { position, letter, score, recommended: recommendLevel(n, score) };
}
