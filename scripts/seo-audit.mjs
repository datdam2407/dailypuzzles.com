import { crosswordRedirects, previousCrossword } from '../src/config/crossword-links.ts';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { load } from 'cheerio';

// Audit precisely the directory uploaded to Pages, never a stale adapter cache.
export function readBuild(output = 'dist') {
  const root = resolve(output);
  if (!existsSync(root)) throw new Error('Missing dist/. Run npm run build first.');
  const files = new Set(
    readdirSync(root, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => relative(root, join(entry.parentPath, entry.name)).split(sep).join('/')),
  );
  return { files, read: (file) => readFileSync(join(root, file), 'utf8') };
}

// Follow only local sitemap index entries. IndexNow uses this same validated URL list.
export function readSitemap({ files, read }) {
  const entry = 'sitemap-index.xml';
  for (const name of [entry, 'sitemap-0.xml']) {
    if (!files.has(name)) throw new Error(`Missing ${name}`);
  }
  const visited = new Set();
  const urls = new Set();
  let origin;

  function visit(file) {
    if (!files.has(file) || !file.endsWith('.xml')) throw new Error(`Missing sitemap: ${file}`);
    if (visited.has(file)) throw new Error(`Repeated sitemap: ${file}`);
    visited.add(file);
    const $ = load(read(file), { xml: true });
    const root = $.root().children();
    const index = root.is('sitemapindex');
    if (index !== (file === entry)) throw new Error(`Unexpected sitemap root in ${file}`);
    const excluded = (value) =>
      /\/(?:api|result)(?:\/|$)/i.test(decodeURIComponent(new URL(value).pathname));
    for (const alt of $('[href]').toArray()) {
      if (excluded($(alt).attr('href'))) throw new Error(`Excluded alternate in ${file}`);
    }
    const rows = root.children(index ? 'sitemap' : 'url');
    if (root.length !== 1 || (!index && !root.is('urlset')) || !rows.length) {
      throw new Error(`Invalid or empty sitemap: ${file}`);
    }
    for (const row of rows) {
      const loc = $(row).children('loc');
      const value = loc.text().trim();
      const url = URL.parse(value);
      if (
        loc.length !== 1 ||
        !url ||
        !['http:', 'https:'].includes(url.protocol) ||
        url.username ||
        url.password ||
        url.href !== url.origin + url.pathname
      ) {
        throw new Error(`Invalid <loc> in ${file}`);
      }
      if (excluded(url.href)) throw new Error(`Excluded URL in ${file}: ${url.pathname}`);
      origin ??= url.origin;
      if (origin !== url.origin) throw new Error(`Mixed origins in ${file}`);
      if (index) {
        visit(url.pathname.slice(1));
      } else {
        if (!url.pathname.endsWith('/')) {
          throw new Error(`Non-page URL in ${file}: ${url.pathname}`);
        }
        if (urls.has(url.href)) throw new Error(`Duplicate sitemap URL: ${url.pathname}`);
        urls.add(url.href);
      }
    }
  }
  visit(entry);
  if (!visited.has('sitemap-0.xml')) throw new Error('sitemap-0.xml is not in the sitemap index');
  for (const file of files) {
    if (/^sitemap-\d+\.xml$/i.test(file) && !visited.has(file))
      throw new Error(`Unreferenced sitemap: ${file}`);
  }
  return { origin, urls };
}

const clean = (value) => (value ?? '').normalize('NFC').replace(/\s+/gu, ' ').trim();

function staticWords($, selector = 'main') {
  const main = $(selector).clone();
  // Count text nodes, never serialized Svelte props, controls, or hidden content.
  main
    .find(
      'script, style, noscript, template, svg, canvas, astro-island, [hidden], [aria-hidden="true"], .hidden, .sr-only',
    )
    .remove();
  main
    .find('[style]')
    .filter((_, el) => /(?:display\s*:\s*none|visibility\s*:\s*hidden)/i.test($(el).attr('style')))
    .remove();
  main.find('p, div, br, h1, h2, h3, h4, h5, h6, li, td, th, summary, section, article').after(' ');
  return clean(main.text()).match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}'’-]*/gu)?.length ?? 0;
}

function hasGameType(node) {
  if (Array.isArray(node)) return node.some(hasGameType);
  if (!node || typeof node !== 'object') return false;
  const types = node['@type'];
  return (
    (Array.isArray(types) && types.includes('WebApplication') && types.includes('VideoGame')) ||
    hasGameType(node['@graph'])
  );
}

export function inspect(route, html) {
  const $ = load(html);
  const errors = new Set();
  const titles = $('title').not('svg title');
  const descriptions = $('meta[name="description" i]');
  const titleLength = [...clean(titles.text())].length;
  const descriptionLength = [...clean(descriptions.attr('content'))].length;
  if (titles.length !== 1 || !$('head > title').length || titleLength < 38 || titleLength > 68)
    errors.add('Expected one title (38–68)');
  if (
    descriptions.length !== 1 ||
    !$('head meta[name="description" i]').length ||
    descriptionLength < 115 ||
    descriptionLength > 165
  )
    errors.add('Expected one description (115–165)');
  if ($('iframe').length || /<iframe(?:\s|[/>])/i.test(html)) errors.add('Forbidden iframe');

  const questions = $('article section[aria-labelledby="faq-title"] > details').toArray();
  const game = /^\/(?:vi\/)?(?:daily|(?:games|tests|puzzles|crosswords|kids|memory)\/.+)\/$/.test(route);
  const words = staticWords($, $('main').length ? 'main' : 'body');
  if (game && words < 350) errors.add('Less than 350 static words');
  const schemas = $('script[type="application/ld+json" i]');
  if (!schemas.length) errors.add('Missing JSON-LD');
  let gameSchema = false;
  let faq, breadcrumbs, article;
  let jsonValid = schemas.length > 0;
  const guide = /^\/(?:vi\/)?guides\/[^/]+\/$/.test(route);
  const featured =
    /^\/(?:vi\/)?(?:tests\/(?:number-memory|sequence-memory|chimp-test)|games\/(?:dual-n-back|matching-for-seniors))\/$/.test(
      route,
    );
  const puzzle =
    /^\/(?:vi\/)?puzzles\/(?:word-search|trivia-quiz|wheel-words|code-cracker|sudoku|killer-sudoku|jigsaw-sudoku|crypto-quiz)\/$/.test(
      route,
    );
  const crossword = /^\/(?:vi\/)?crosswords\/[^/]+\/$/.test(route);
  if (crossword) {
    if ($('#play astro-island[component-url*="CrosswordGame."][client="load"]').length !== 1)
      errors.add('Expected a single shared crossword player');
    if (questions.length < 4 || questions.length > 5) errors.add('Expected 4–5 static crossword FAQs');
    if ($('#play').hasClass('no-print')) errors.add('Printable crossword hidden by wrapper');
  }
  if (featured || puzzle || crossword) {
    const articleWords = staticWords($, 'main article');
    const minWords = puzzle || crossword ? 400 : 450;
    if (articleWords < minWords || articleWords > 600)
      errors.add(`Expected ${minWords}–600 words in the article; got ${articleWords}`);
    if ($('#play astro-island').length !== 1) errors.add('Expected one playable island');
    if (featured && questions.length !== 4) errors.add('Expected four static FAQs');
    if (puzzle && (questions.length < 4 || questions.length > 6)) errors.add('Expected 4–6 static FAQs');
  }
  if (puzzle || crossword) {
    if (titleLength < 40 || titleLength > 65 || descriptionLength < 120 || descriptionLength > 160)
      errors.add('Puzzle metadata outside 40–65 / 120–160');
    if ($('#play astro-island[client="load"]').length !== 1)
      errors.add('Expected one client:load puzzle');
  }
  if (route === '/kids/' || route === '/vi/kids/') {
    const prefix = route.startsWith('/vi/') ? '/vi' : '';
    const links = new Set(
      $('main a[href]')
        .toArray()
        .map((el) => $(el).attr('href')),
    );
    for (const path of [
      'word-search/?preset=kids',
      'sudoku/?preset=6x6',
      'jigsaw-sudoku/?preset=6x6',
      'trivia-quiz/',
    ]) {
      if (!links.has(`${prefix}/puzzles/${path}`)) errors.add(`Missing kid-friendly link: ${path}`);
    }
  }
  if (guide) {
    const practice = $('article astro-island[client="visible"]');
    if (practice.length !== 1) errors.add('Expected one client:visible mini-lab');
    if (!route.endsWith('/guides/chunking/')) {
      const articleWords = staticWords($, '.guide-text');
      if (articleWords < 550 || articleWords > 750)
        errors.add(`Guide length: ${articleWords} (expected 550–750)`);
      if (clean($('.answer p').text()).split(/\s+/u).length !== 80)
        errors.add('Expected 80 words in the answer box');
      if (questions.length !== 4) errors.add('Expected four guide FAQs');
      const spokes = new Set(
        $('article a[href]')
          .toArray()
          .map((a) => $(a).attr('href'))
          .filter((path) => /^\/(?:vi\/)?(?:games|tests)\/[^/]+\/$/.test(path)),
      );
      if (spokes.size < 2) errors.add('Expected two different inline game links');
    }
  }
  for (const el of schemas) {
    try {
      const schema = JSON.parse($(el).text());
      if (!schema || typeof schema !== 'object') throw new Error('Expected JSON-LD object or array');
      if (hasGameType(schema)) gameSchema = true;
      if (schema?.['@type'] === 'Article') article = schema;
      if (schema?.['@type'] === 'FAQPage') faq = schema;
      if (schema?.['@type'] === 'BreadcrumbList') breadcrumbs = schema;
    } catch {
      jsonValid = false;
      errors.add('Invalid JSON-LD');
    }
  }
  if (game && !gameSchema) errors.add('Missing joint WebApplication + VideoGame type');

  if (guide && !article) errors.add('Missing Article JSON-LD');
  if (game || guide) {
    if (
      !faq ||
      faq.mainEntity?.length !== questions.length ||
      questions.some((el, i) => {
        const item = faq.mainEntity[i];
        return (
          clean($(el).find('summary').text()) !== clean(item?.name) ||
          clean($(el).find('p').text()) !== clean(item?.acceptedAnswer?.text)
        );
      })
    )
      errors.add('Missing FAQPage or different visible FAQ text');
    const crumbs = $('.crumbs li').toArray();
    if (
      !breadcrumbs ||
      breadcrumbs.itemListElement?.length !== crumbs.length ||
      crumbs.some((el, i) => clean($(el).text()) !== clean(breadcrumbs.itemListElement[i]?.name))
    )
      errors.add('Missing or inconsistent BreadcrumbList');
  }
  const hrefs = (selector) =>
    $(selector)
      .toArray()
      .map((el) => $(el).attr('href') ?? '');
  const alternates = {};
  for (const lang of ['en', 'vi', 'x-default']) {
    const matches = hrefs(`head link[rel~="alternate" i][hreflang="${lang}" i]`);
    if (matches.length === 1) alternates[lang] = matches[0];
  }
  const robots = $('meta[name="robots" i], meta[name="googlebot" i], meta[name="bingbot" i]');
  const noindex = robots.toArray().some((el) => /\b(?:noindex|none)\b/i.test($(el).attr('content')));
  const anchors = new Set(
    $('[id], a[name]')
      .toArray()
      .flatMap((el) => [$(el).attr('id'), $(el).attr('name')]),
  );
  return {
    route,
    jsonValid:
      jsonValid && ![...errors].some((e) => /JSON-LD|FAQPage|BreadcrumbList|WebApplication/.test(e)),
    errors,
    titleLength,
    descriptionLength,
    words,
    noindex,
    anchors,
    alternates,
    canonicals: hrefs('head link[rel~="canonical" i]'),
    links: hrefs('a[href], area[href]'),
    allHrefs: hrefs('[href]'),
    base: $('base[href]').attr('href'),
  };
}

function checkLinks(page, site, pages, files) {
  const { route, errors } = page;
  const base = URL.parse(page.base ?? '', site.origin + route);
  if (!base) errors.add('Invalid base URL');
  for (const href of page.allHrefs) {
    const url = URL.parse(href, base ?? site.origin + route);
    if (!url || url.hostname !== site.hostname) continue;
    try {
      if (/utm_/i.test(decodeURIComponent(url.href))) errors.add(`Internal UTM: ${url.pathname}`);
    } catch {
      errors.add(`Invalid encoded URL: ${url.pathname}`);
    }
  }
  for (const href of page.links) {
    const url = URL.parse(href, base ?? site.origin + route);
    if (!url || !href.trim() || url.protocol === 'javascript:') {
      errors.add(`Invalid link: ${href}`);
      continue;
    }
    if (url.hostname !== site.hostname) continue;
    const target = pages.get(url.pathname);
    if (!target) {
      if (!files.has(url.pathname.slice(1))) errors.add(`Broken link: ${url.pathname}`);
      continue;
    }
    try {
      const id = decodeURIComponent(url.hash.slice(1).split(':~:')[0]);
      if (id && id !== 'top' && !target.anchors.has(id))
        errors.add(`Broken anchor: ${url.pathname}${url.hash}`);
    } catch {
      errors.add(`Invalid fragment: ${url.pathname}${url.hash}`);
    }
  }
}

// Astro emits static 301-equivalent HTML for former slugs. Require the exact
// declared destination, a zero-delay refresh, a fallback link and no indexing.
export function validRedirect(html, from, origin) {
  if (!Object.hasOwn(crosswordRedirects, from)) return false;
  const $ = load(html),
    target = crosswordRedirects[from];
  const refresh = $('head meta[http-equiv="refresh" i]');
  const url = refresh.attr('content')?.match(/^0;\s*url=(.+)$/i)?.[1];
  return (
    !$('iframe,script,base,form').length &&
    refresh.length === 1 &&
    !!url &&
    URL.parse(url, origin + from)?.href === origin + target &&
    $('head title').length === 1 &&
    $('head meta[name="robots"][content="noindex"]').length === 1 &&
    $('head link[rel="canonical"]').length === 1 &&
    $('head link[rel="canonical"]').attr('href') === origin + target &&
    $('a[href]').length === 1 &&
    URL.parse($('a[href]').attr('href'), origin + from)?.href === origin + target
  );
}
export function audit(build = readBuild()) {
  const pages = new Map();
  const redirects = new Map();
  for (const file of [...build.files].sort()) {
    if (!/\.html$/i.test(file)) continue;
    const route = `/${file}`.replace(/\/(?:index\.html)$/, '/').replace(/\.html$/, '/');
    if (pages.has(route)) throw new Error(`Duplicate route: ${route}`);
    if (Object.hasOwn(crosswordRedirects, route)) redirects.set(route, build.read(file));
    else pages.set(route, inspect(route, build.read(file)));
  }
  if (!pages.size) throw new Error('No HTML pages found. Run npm run build first.');

  const sitemapErrors = new Set();
  let sitemap;
  try {
    sitemap = readSitemap(build);
  } catch (error) {
    sitemapErrors.add(error.message);
  }
  const site = new URL(process.env.PUBLIC_SITE_URL || sitemap?.origin || pages.get('/')?.canonicals[0]);
  for (const href of sitemap?.urls ?? []) {
    const url = new URL(href);
    if (url.origin !== site.origin || !pages.has(url.pathname))
      sitemapErrors.add(`Not a built page: ${href}`);
  }

  console.log('| Route | Title Len | Desc Len | Words | JSON-LD | hreflang | Status |');
  console.log('| --- | ---: | ---: | ---: | --- | --- | --- |');
  const issues = (errors) => [...errors].join('; ').replaceAll('|', '\\|').replace(/\s+/g, ' ') || '—';
  const navigationErrors = new Set();
  for (const [source, html] of redirects) {
    const target = crosswordRedirects[source];
    if (
      !validRedirect(html, source, site.origin) ||
      !pages.has(target) ||
      pages.get(target)?.noindex ||
      sitemap?.urls.has(site.origin + source)
    )
      navigationErrors.add(`Invalid redirect: ${source}`);
  }
  for (const prefix of ['/', '/vi/']) {
    const hub = pages.get(prefix + 'crosswords/');
    if (!hub) continue;
    const home = pages.get(prefix),
      catalog = pages.get(prefix + 'puzzles/');
    for (const [style, old] of Object.entries(previousCrossword)) {
      const path = `${prefix}crosswords/${style}/`;
      if (!pages.has(path) || ![home, catalog, hub].every((page) => page?.links.includes(path)))
        navigationErrors.add(`Missing crossword link: ${path}`);
      if (!redirects.has(`${prefix}crosswords/${old}/`))
        navigationErrors.add(`Missing archive redirect: ${old}`);
    }
    for (const slug of [
      'word-search',
      'trivia-quiz',
      'wheel-words',
      'code-cracker',
      'sudoku',
      'killer-sudoku',
      'jigsaw-sudoku',
      'crypto-quiz',
    ]) {
      const path = `${prefix}puzzles/${slug}/`;
      if (!home?.links.includes(path) || !catalog?.links.includes(path))
        navigationErrors.add(`Missing puzzle link: ${path}`);
    }
    if (!home?.links.includes(prefix + 'kids/')) navigationErrors.add(`Missing Kids link: ${prefix}`);
  }
  let failed = 0;
  for (const page of pages.values()) {
    const { route, errors, titleLength, descriptionLength, words } = page;
    const canonical = site.origin + route;
    if (page.canonicals.length !== 1 || page.canonicals[0] !== canonical)
      errors.add('Incorrect self-canonical');
    let languageStatus = 'SKIP';
    if (!page.noindex) {
      const en = route.replace(/^\/vi\//, '/');
      const vi = `/vi${en}`;
      const opposite = pages.get(route === en ? vi : en);
      const expected = { en, vi, 'x-default': en };
      let reciprocal = !!opposite && !opposite.noindex;
      for (const [lang, path] of Object.entries(expected)) {
        if (page.alternates[lang] !== site.origin + path) errors.add(`Incorrect hreflang ${lang}`);
        if (opposite?.alternates[lang] !== site.origin + path) reciprocal = false;
      }
      if (!reciprocal) errors.add('Missing reciprocal hreflang');
      languageStatus = [...errors].some((e) => e.includes('hreflang')) ? 'FAIL' : 'PASS';
    }
    if (sitemap && sitemap.urls.has(canonical) === page.noindex) {
      errors.add(page.noindex ? 'noindex page in sitemap' : 'Missing from sitemap');
      sitemapErrors.add(route);
    }
    checkLinks(page, site, pages, build.files);
    if (errors.size) {
      failed++;
      console.error(`${route}: ${issues(errors)}`);
    }
    console.log(
      `| ${route} | ${titleLength} | ${descriptionLength} | ${words} | ${page.jsonValid ? 'PASS' : 'FAIL'} | ${languageStatus} | ${errors.size ? 'FAIL' : 'PASS'} |`,
    );
  }
  console.log(`| Sitemap | — | — | — | — | — | ${sitemapErrors.size ? 'FAIL' : 'PASS'} |`);
  if (sitemapErrors.size) console.error(`Sitemap: ${issues(sitemapErrors)}`);
  console.log(`\n${pages.size - failed}/${pages.size} routes passed.`);
  if (navigationErrors.size) console.error(`Navigation: ${issues(navigationErrors)}`);
  else if (redirects.size)
    console.log(`${redirects.size} legacy redirects and all puzzle directory links passed.`);
  return failed === 0 && sitemapErrors.size === 0 && navigationErrors.size === 0;
}

if (import.meta.main) {
  try {
    if (!audit()) process.exitCode = 1;
  } catch (error) {
    console.error(`SEO audit failed: ${error.message}`);
    process.exitCode = 1;
  }
}
