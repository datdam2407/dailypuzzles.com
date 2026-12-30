import { expect, it } from 'vitest';
import {
  buildWebsiteSchema,
  buildGameSchema,
  buildArticleSchema,
  buildFaqSchema,
  buildBreadcrumbSchema,
} from './schema';
const page = {
  url: 'https://puzzlelab.example.com/vi/daily/',
  locale: 'vi',
  description: 'Mô tả',
} as const;
it('provides dual app/game schema and the free offer', () => {
  expect(buildGameSchema({ ...page, name: 'Test', isFree: true })).toMatchObject({
    '@type': ['WebApplication', 'VideoGame'],
    inLanguage: 'vi',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  });
});
it('uses 1-based breadcrumbs, unmodified answers and a localized article', () => {
  expect(buildBreadcrumbSchema([{ name: 'Hôm nay', url: page.url }]).itemListElement[0].position).toBe(
    1,
  );
  expect(
    buildFaqSchema([{ question: 'Hỏi?', answer: 'Rất tốt.' }]).mainEntity[0].acceptedAnswer.text,
  ).toBe('Rất tốt.');
  expect(
    buildArticleSchema({ ...page, siteName: 'PuzzleLab', headline: 'Học', dateModified: '2026-12-27' })
      .publisher.name,
  ).toBe('PuzzleLab');
});

it('identifies the free localized site without a search endpoint', () => {
  const site = buildWebsiteSchema({
    name: 'PuzzleLab Demo',
    url: 'http://localhost:4321/vi/',
    locale: 'vi',
  });
  expect(site).toMatchObject({
    '@type': 'WebSite',
    inLanguage: 'vi',
    name: 'PuzzleLab Demo',
    url: 'http://localhost:4321/vi/',
    isAccessibleForFree: true,
  });
});
