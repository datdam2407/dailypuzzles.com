import { siteConfig } from '../../config/site';
import { createSeededRng, getDailyEditionNumber, seededInt, seededShuffle } from './prng';
import type { GameMode, Locale } from './runtime';

const games = ['number-memory', 'sequence-memory', 'visual-memory', 'word-pairs'] as const;
type Exercise = (typeof games)[number];
export type GameId = Exercise;
export type Scores = [number, number, number];
export function parseGameId(slug: string): GameId {
  const game = games.find((id) => id === slug);
  if (game) return game;
  throw new Error(`No game registered for ${slug}`);
}
const words = [
  ['Moon', 'Trăng'],
  ['Leaf', 'Lá'],
  ['Book', 'Sách'],
  ['Sun', 'Nắng'],
  ['Key', 'Chìa khóa'],
  ['Bell', 'Chuông'],
  ['Boat', 'Thuyền'],
  ['Cloud', 'Mây'],
  ['Star', 'Sao'],
  ['Tree', 'Cây'],
  ['Salt', 'Muối'],
  ['Rain', 'Mưa'],
  ['Cat', 'Mèo'],
  ['Rose', 'Hoa hồng'],
  ['Cake', 'Bánh'],
  ['River', 'Sông'],
  ['Bird', 'Chim'],
  ['Pear', 'Lê'],
];
export const tiles = [1, 2, 3, 4, 5, 6, 7, 8, 9];
export interface Round {
  kind: Exercise;
  answer: number[];
  pairs: { cue: string; target: string }[];
}

export function makeRounds(id: GameId, mode: GameMode, date: string, locale: Locale): Round[] {
  const rng = createSeededRng(mode, id, date);
  const kinds: readonly Exercise[] = [id, id, id];
  return kinds.map((kind, i) => {
    const round: Round = { kind, answer: [], pairs: [] };
    switch (kind) {
      case 'number-memory':
        round.answer = Array.from({ length: 5 + i }, () => seededInt(rng, 0, 9));
        break;
      case 'sequence-memory':
        round.answer = Array.from({ length: 3 + i }, () => seededInt(rng, 1, 9));
        break;
      case 'visual-memory':
        round.answer = seededShuffle(tiles, rng).slice(0, 3 + i);
        break;
      case 'word-pairs': {
        const deck = seededShuffle(words, rng).map((pair) => pair[locale === 'en' ? 0 : 1]);
        round.pairs = Array.from({ length: 3 + i }, (_, j) => ({
          cue: deck[j * 2],
          target: deck[j * 2 + 1],
        }));
        round.answer = [seededInt(rng, 0, round.pairs.length - 1)];
        break;
      }
    }
    return round;
  });
}

export function scoreRound(round: Round, guess: readonly number[]) {
  const { answer, kind } = round;
  if (guess.length !== answer.length) return 0;
  const hits =
    kind === 'visual-memory'
      ? answer.filter((tile) => guess.includes(tile)).length
      : answer.filter((tile, i) => tile === guess[i]).length;
  return Math.round((100 * hits) / answer.length);
}

export function summarize(scores: Scores, name: string, url: string, edition?: string) {
  const score = Math.round(scores.reduce((sum, next) => sum + next, 0) / scores.length);
  const grid = scores.map((s) => (s === 100 ? '🟩' : s > 0 ? '🟨' : '⬜')).join('');
  const label = edition ? ` #${getDailyEditionNumber(edition)}` : '';
  return {
    score,
    grid,
    shareText: `${siteConfig.brandName} · ${name}${label}\n${grid} ${score}%\n${url}`,
  };
}

/** Midrank among earlier attempts on this device; zero denotes unavailable when empty. */
export function personalPercentile(score: number, earlier: number[]): number {
  if (!earlier.length) return 0;
  const rank = earlier.reduce((sum, n) => sum + (score > n ? 1 : score === n ? 0.5 : 0), 0);
  return Math.round((100 * rank) / earlier.length);
}
