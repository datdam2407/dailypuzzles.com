import { getCollection, type CollectionEntry } from 'astro:content';
import { getLocalizedPath, SITE_CONFIG, type Locale } from '../i18n/ui';
export type Puzzle = CollectionEntry<'puzzles'>;
export type Game = Puzzle;
export type Guide = CollectionEntry<'guides'>;
export type PuzzleFolder = 'games' | 'tests' | 'kids' | 'crosswords' | 'puzzles';
export type Hub = 'home' | PuzzleFolder | 'guides' | 'memory';

// Preserve canonical links to existing tests and games while using one collection.
export function puzzleFolder(data: Puzzle['data']): PuzzleFolder | 'daily' {
  if (data.hub !== 'memory') return data.hub;
  return ['number-memory', 'chimp-test', 'sequence-memory'].includes(data.slug) ? 'tests' : 'games';
}

export function entryPath({ data }: Game | Guide) {
  const hub = 'hub' in data ? puzzleFolder(data) : 'guides';
  return getLocalizedPath(hub === 'daily' ? '/daily/' : `/${hub}/${data.slug}/`, data.locale);
}

function assertAlternates(entries: (Game | Guide)[]) {
  const all = new Set(entries.map(entryPath));
  if (all.size !== entries.length) throw new Error('Two entries generate the same canonical URL');
  for (const entry of entries) {
    for (const lang of SITE_CONFIG.locales) {
      const expected = getLocalizedPath(entryPath(entry), lang);
      if (!all.has(expected)) throw new Error(`Missing alternate: ${expected}`);
    }
  }
}

export async function gamePaths(hub: PuzzleFolder, locale: Locale) {
  const entries = await getCollection('puzzles', ({ data }) => puzzleFolder(data) === hub);
  assertAlternates(entries);
  return entries
    .filter((entry) => entry.data.locale === locale)
    .map((entry) => ({ params: { slug: entry.data.slug }, props: { entry } }));
}

export async function guidePaths(locale: Locale) {
  const entries = await getCollection('guides');
  assertAlternates(entries);
  return entries
    .filter((entry) => entry.data.locale === locale)
    .map((entry) => ({ params: { slug: entry.data.slug }, props: { entry } }));
}

export async function catalog(locale: Locale) {
  const [games, guides] = await Promise.all([
    getCollection('puzzles', ({ data }) => data.locale === locale),
    getCollection('guides', ({ data }) => data.locale === locale),
  ]);
  games.sort((a, b) => a.data.order - b.data.order || a.data.slug.localeCompare(b.data.slug));
  const series = ['major-system', 'memory-palace', 'how-to-improve-short-term-memory'];
  const position = (item: Guide) =>
    series.includes(item.data.slug) ? series.indexOf(item.data.slug) : series.length;
  guides.sort((a, b) => position(a) - position(b) || b.data.updatedAt.localeCompare(a.data.updatedAt));
  return { games, guides };
}

export function selectGames(games: Game[], slugs: readonly string[]) {
  return slugs.map((slug) => {
    const game = games.find((item) => item.data.slug === slug);
    if (!game) throw new Error(`Unresolved game: ${slug}`);
    return game;
  });
}
