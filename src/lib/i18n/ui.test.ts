import { expect, it } from 'vitest';
import { getAlternateUrls, getLocalizedPath, COMMON_UI } from './ui';

it.each([
  ['/', '/vi/'],
  ['/daily/', '/vi/daily/'],
  ['/games/dual-n-back/', '/vi/games/dual-n-back/'],
  ['/visual/', '/vi/visual/'],
  ['/violin/', '/vi/violin/'],
])('localizes %s in both directions without duplicating prefixes', (en, vi) => {
  for (const path of [en, vi, vi.slice(0, -1), `${en}/`]) {
    expect(getLocalizedPath(path, 'vi')).toBe(vi);
    expect(getLocalizedPath(path, 'en')).toBe(en);
  }
});
it('preserves local navigation state but does not index it', () => {
  const path = '/daily?ref=share#score';
  expect(getLocalizedPath(path, 'vi')).toBe('/vi/daily/?ref=share#score');
  const origin = 'https://puzzlelab.example.com';
  expect(getAlternateUrls(path, `${origin}/`)).toEqual({
    en: `${origin}/daily/`,
    vi: `${origin}/vi/daily/`,
    'x-default': `${origin}/daily/`,
  });
});
it('includes translations for each control', () => {
  expect(Object.keys(COMMON_UI.vi.controls)).toEqual(Object.keys(COMMON_UI.en.controls));
});
