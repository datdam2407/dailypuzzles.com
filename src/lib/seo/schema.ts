import type { Locale } from '../i18n/ui';

const context = 'https://schema.org';
interface Page {
  description: string;
  url: string;
  locale: Locale;
}

export function buildGameSchema({
  name,
  url,
  description,
  locale,
}: Page & { name: string; isFree: true }) {
  return {
    '@context': context,
    '@type': ['WebApplication', 'VideoGame'],
    name,
    url,
    description,
    applicationCategory: 'GameApplication',
    operatingSystem: 'Any',
    browserRequirements: 'Requires JavaScript. Requires HTML5.',
    inLanguage: locale,
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  };
}

export function buildBreadcrumbSchema(items: Array<{ name: string; url: string }>) {
  return {
    '@context': context,
    '@type': 'BreadcrumbList',
    itemListElement: items.map(({ name, url }, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name,
      item: url,
    })),
  };
}

export function buildFaqSchema(faqs: Array<{ question: string; answer: string }>) {
  return {
    '@context': context,
    '@type': 'FAQPage',
    mainEntity: faqs.map(({ question, answer }) => ({
      '@type': 'Question',
      name: question,
      acceptedAnswer: { '@type': 'Answer', text: answer },
    })),
  };
}

export function buildArticleSchema({
  headline,
  description,
  url,
  dateModified,
  locale,
  siteName,
}: Page & { headline: string; dateModified: string; siteName: string }) {
  const organization = { '@type': 'Organization', name: siteName, url: new URL('/', url).href };
  return {
    '@context': context,
    '@type': 'Article',
    headline,
    description,
    url,
    dateModified,
    inLanguage: locale,
    mainEntityOfPage: url,
    author: organization,
    publisher: organization,
  };
}

export function buildWebsiteSchema({
  name,
  url,
  locale,
}: {
  name: string;
  url: string;
  locale: Locale;
}) {
  return {
    '@context': context,
    '@type': 'WebSite',
    '@id': `${url}#website`,
    name,
    url,
    inLanguage: locale,
    isAccessibleForFree: true,
  };
}
