import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { hubs } from '../i18n/hubs';
import { pageMeta } from './page';

const site = new URL('https://puzzlelab.example.com');

describe('hub metadata', () => {
  it.each(['en', 'vi'] as const)(
    'validates all %s hubs and normalizes their locale and slash',
    (locale) => {
      for (const [key, hub] of Object.entries(hubs[locale])) {
        const base = key === 'home' ? '/' : `/${key}`;
        const page = pageMeta({ ...hub, locale, canonicalPath: base }, site);
        expect(page.canonical).toBe(page.alternates[locale]);
        expect(page.canonical.endsWith('/')).toBe(true);
        expect(page.alternates['x-default']).toBe(page.alternates.en);
        expect(page.alternates.vi).toBe(page.alternates.en.replace(site.origin, site.origin + '/vi'));
      }
    },
  );
  it('supports noindex, optional schemas and a relative social image', () => {
    const data = pageMeta(
      {
        ...hubs.en.home,
        locale: 'en',
        canonicalPath: '/vi/daily',
        ogImage: '/custom.jpg',
        noindex: true,
      },
      site,
    );
    expect(data).toMatchObject({
      noindex: true,
      schemas: [],
      canonicalPath: '/daily/',
      ogImage: site.origin + '/custom.jpg',
    });
  });
  it('rejects out-of-bounds metadata and non-path canonicals', () => {
    const base = { ...hubs.en.home, locale: 'en', canonicalPath: '/' } as const;
    for (const change of [
      { title: 'short' },
      { description: 'short' },
      { canonicalPath: '//other.example/' },
    ]) {
      expect(() => pageMeta({ ...base, ...change }, site)).toThrow();
    }
  });
});

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((index) => {
    const value = parseInt(hex.slice(index, index + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return r * 0.2126 + g * 0.7152 + b * 0.0722;
}
function ratio(light: string, dark: string) {
  return (luminance(light) + 0.05) / (luminance(dark) + 0.05);
}
const css = readFileSync(new URL('../../styles/global.css', import.meta.url), 'utf8');
function tokens(selector: string): Record<string, string> {
  const rule = css.split(selector)[1].split('}')[0];
  return Object.fromEntries(
    [...rule.matchAll(/--([\w-]+):\s*(#[\da-f]{6});/gi)].map(([, key, value]) => [key, value]),
  );
}
const standard = tokens(':root {');
const senior = tokens("html[data-senior-mode='true'] {");
it('meets the default text targets on the canvas', () => {
  for (const [ink, minimum] of [
    ['ink-primary', 15],
    ['ink-secondary', 9],
    ['ink-muted', 7],
  ] as const) {
    expect(ratio(standard['bg-canvas'], standard[ink])).toBeGreaterThan(minimum);
  }
});
it('maintains 7:1 for senior text and accents across the surface tokens', () => {
  for (const surface of ['bg-canvas', 'bg-surface', 'bg-subtle', 'accent-soft', 'panel']) {
    for (const ink of ['ink-primary', 'ink-secondary', 'ink-muted', 'accent', 'accent-hover']) {
      expect(ratio(senior[surface], senior[ink]), `${ink} on ${surface}`).toBeGreaterThanOrEqual(7);
    }
  }
  expect(ratio(senior['bg-surface'], senior.accent)).toBeGreaterThan(10);
});
