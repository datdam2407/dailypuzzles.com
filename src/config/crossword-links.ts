import type { CrosswordStyle } from '../lib/game/crossword';

// Public URL migration and pre-pack save keys must point to the same destination.
export const previousCrossword: Record<CrosswordStyle, string> = {
  quick: 'quick-crossword',
  cryptic: 'cryptic-crossword',
  american: 'classic-crossword',
  universal: 'themed-crossword',
  nostalgia: 'anagram-crossword',
  'coffee-break': 'mini-crossword',
  'weekly-challenge': 'fill-in-crossword',
};
export const crosswordRedirects = Object.fromEntries(
  Object.entries(previousCrossword).flatMap(([style, old]) =>
    ['/crosswords/', '/vi/crosswords/'].map((base) => [`${base}${old}/`, `${base}${style}/`]),
  ),
);
