import { pack as quick } from './crossword-packs/quick';
import { pack as cryptic } from './crossword-packs/cryptic';
import { pack as americanEN } from './crossword-packs/american-en';
import { pack as americanVI } from './crossword-packs/american-vi';
import { pack as universal } from './crossword-packs/universal';
import { pack as nostalgia } from './crossword-packs/nostalgia';
import { pack as coffee } from './crossword-packs/coffee-break';
import { pack as weekly } from './crossword-packs/weekly-challenge';
import { bounds, isFullyCheckedGrid, type CrosswordStyle, type CrosswordPuzzle } from './crossword';

// Used during prerendering only. A player receives just the two local editions, not the whole library.
export const crosswordPacks: Record<CrosswordStyle, readonly CrosswordPuzzle[]> = {
  quick,
  cryptic,
  american: [...americanEN, ...americanVI],
  universal,
  nostalgia,
  'coffee-break': coffee,
  'weekly-challenge': weekly,
};
export function getCrosswordPack(slug: string, locale: CrosswordPuzzle['locale']) {
  if (!Object.hasOwn(crosswordPacks, slug)) throw new Error(`Unknown crossword: ${slug}`);
  const style = slug as CrosswordStyle;
  const [min, max] = bounds[style];
  const pack = crosswordPacks[style].filter((p) => p.locale === locale);
  if (pack.length < 2 || pack.length > 3 || new Set(pack.map((p) => p.id)).size !== pack.length)
    throw new Error(`Missing or duplicate editions: ${slug}/${locale}`);
  for (const p of pack) {
    if (
      p.style !== style ||
      [p.width, p.height].some((n) => n < min || n > max) ||
      (style === 'american' && !isFullyCheckedGrid(p.grid))
    )
      throw new Error(`Invalid style or dimensions for ${p.id}`);
  }
  return pack;
}
