import { afterEach, beforeEach, it, expect, vi } from 'vitest';
import { audit, readSitemap, inspect, validRedirect } from './seo-audit.mjs';
import { submitIndexNow } from './submit-indexnow.mjs';
const origin = 'https://memory.test';
function page(path = '/') {
  return `<html><head><title>${'x'.repeat(38)}</title><meta name="description" content="${'y'.repeat(115)}"><link rel="canonical" href="${origin}${path}"><link rel="alternate" hreflang="en" href="${origin}/"><link rel="alternate" hreflang="vi" href="${origin}/vi/"><link rel="alternate" hreflang="x-default" href="${origin}/"><script type="application/ld+json">{"@type":"WebSite"}</script></head><body><main>Sample page</main></body></html>`;
}
function sample(overrides = {}) {
  const content = {
    'index.html': page(),
    'vi/index.html': page('/vi/'),
    'sitemap-index.xml': `<sitemapindex><sitemap><loc>${origin}/sitemap-0.xml</loc></sitemap></sitemapindex>`,
    'sitemap-0.xml': `<urlset><url><loc>${origin}/</loc></url><url><loc>${origin}/vi/</loc></url></urlset>`,
    ...overrides,
  };
  return { files: new Set(Object.keys(content)), read: (file) => content[file] };
}
beforeEach(() => {
  vi.stubEnv('PUBLIC_SITE_URL', '');
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});
it('accepts inclusive SEO limits and a noindex exception outside the sitemap', () => {
  const visible = page()
    .replace('x'.repeat(38), 'x'.repeat(68))
    .replace('y'.repeat(115), 'y'.repeat(165));
  const privatePage = page('/private/')
    .replace(/<link rel="alternate"[^>]+>/g, '')
    .replace('<head>', '<head><meta name="robots" content="noindex,follow">');
  expect(audit(sample({ 'index.html': visible, 'private/index.html': privatePage }))).toBe(true);
});
it.each([
  ['duplicate title', '<title>another</title>'],
  ['duplicate description', '<meta name="description" content="other">'],
  ['iframe', '<IFRAME></IFRAME>'],
  ['UTM', '<link rel="next" href="/vi/?UTM_source=nav">'],
  ['malformed JSON-LD', '<script type="application/ld+json">not-json</script>'],
])('fails on %s', (_, snippet) => {
  expect(audit(sample({ 'index.html': page().replace('</head>', snippet + '</head>') }))).toBe(false);
});
it('rejects broken canonicals, out-of-range lengths and wrong return languages', () => {
  for (const html of [
    page().replace('x'.repeat(38), 'x'.repeat(37)),
    page().replace('y'.repeat(115), 'y'.repeat(166)),
    page().replace('rel="canonical"', 'rel="next"'),
    page().replace('hreflang="vi"', 'hreflang="fr"'),
  ]) {
    expect(audit(sample({ 'index.html': html }))).toBe(false);
  }
});
it('does not count hidden or scripted material as game text', () => {
  const fake = 'word '.repeat(360);
  const result = inspect(
    '/daily/',
    page().replace(
      'Sample page',
      `<svg><text>${fake}</text></svg><span hidden>${fake}</span><script>${fake}</script><style>${fake}</style>`,
    ),
  );
  expect(result.words).toBe(0);
  expect(result.errors.has('Less than 350 static words')).toBe(true);
  expect(result.errors.has('Missing joint WebApplication + VideoGame type')).toBe(true);
});
it.each(['/api/test/', '/vi/result/score/'])('refuses non-page URLs such as %s in any shard', (path) => {
  expect(() =>
    readSitemap(sample({ 'sitemap-0.xml': `<urlset><url><loc>${origin}${path}</loc></url></urlset>` })),
  ).toThrow(/Excluded/);
});
it('reads the sitemap without keys in a dry run and sends nothing', async () => {
  const send = vi.fn();
  expect(await submitIndexNow({ dryRun: true, build: sample, send })).toBe(2);
  expect(send).not.toHaveBeenCalled();
  await expect(submitIndexNow({ build: sample, send })).rejects.toThrow(/INDEXNOW_KEY/);
  expect(send).not.toHaveBeenCalled();
});
it('constructs a same-origin IndexNow request and fails on service errors, with a mocked transport', async () => {
  const siteUrl = 'https://memlab-demo.org';
  const build = () => {
    const tree = sample();
    return { ...tree, read: (file) => tree.read(file).replaceAll(origin, siteUrl) };
  };
  const send = vi.fn(async () => new Response(null, { status: 202 }));
  const key = 'example-test-only';
  expect(await submitIndexNow({ send, build, siteUrl, key })).toBe(2);
  const [endpoint, options] = send.mock.calls[0];
  expect(endpoint).toBe('https://api.indexnow.org/indexnow');
  expect(JSON.parse(options.body)).toEqual({
    host: 'memlab-demo.org',
    key,
    keyLocation: `${siteUrl}/${key}.txt`,
    urlList: [`${siteUrl}/`, `${siteUrl}/vi/`],
  });
  send.mockResolvedValueOnce(new Response(null, { status: 422 }));
  await expect(submitIndexNow({ send, build, siteUrl, key })).rejects.toThrow(/422/);
});

it.each([399, 400, 600, 601])('counts only editorial words on localized puzzle pages (%i)', (count) => {
  const body = `<article>${'word '.repeat(count)}<astro-island>not article copy</astro-island></article>`;
  const result = inspect('/vi/puzzles/word-search/', page().replace('Sample page', body));
  expect(result.errors.has(`Expected 400–600 words in the article; got ${count}`)).toBe(
    count < 400 || count > 600,
  );
  expect(result.errors.has('Expected one client:load puzzle')).toBe(true);
});
it('requires localized Kids links with explicit gentle presets', () => {
  const links = [
    'word-search/?preset=kids',
    'sudoku/?preset=6x6',
    'jigsaw-sudoku/?preset=6x6',
    'trivia-quiz/',
  ]
    .map((path) => `<a href="/vi/puzzles/${path}">Play</a>`)
    .join('');
  const html = page().replace('Sample page', links);
  const missing = 'Missing kid-friendly link: sudoku/?preset=6x6';
  expect(inspect('/vi/kids/', html).errors.has(missing)).toBe(false);
  expect(inspect('/vi/kids/', html.replace('sudoku/?preset=6x6', 'sudoku/')).errors.has(missing)).toBe(
    true,
  );
});

it('checks static redirects without treating old slugs as playable pages', () => {
  const path = '/vi/crosswords/mini-crossword/';
  const dest = '/vi/crosswords/coffee-break/';
  const html = `<title>Redirect</title><meta http-equiv="refresh" content="0;url=${dest}"><meta name="robots" content="noindex"><link rel="canonical" href="${origin}${dest}"><a href="${dest}">Continue</a>`;
  expect(validRedirect(html, path, origin)).toBe(true);
  for (const invalid of [
    html.replace('noindex', 'index'),
    html.replace('0;url', '3;url'),
    html.replace(dest, '/other/'),
    html.replace(origin, 'https://other.test'),
    html + '<script></script>',
  ])
    expect(validRedirect(invalid, path, origin)).toBe(false);
  expect(validRedirect(html, dest, origin)).toBe(false);
});
