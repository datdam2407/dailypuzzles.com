/** Both the article hero and its hub card use the same cropped local asset. */
export function guideArt(slug: string) {
  switch (slug) {
    case 'major-system':
      return '/art/major-system.webp';
    case 'memory-palace':
      return '/art/memory-palace.webp';
    case 'how-to-improve-short-term-memory':
      return '/art/short-term.webp';
    default:
      return '/art/number-memory.webp';
  }
}
