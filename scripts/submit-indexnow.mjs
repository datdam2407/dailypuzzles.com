import { isIP } from 'node:net';
import { readBuild, readSitemap } from './seo-audit.mjs';

const usage = `npm run indexnow -- --dry-run    Parse the built sitemap, without sending data
npm run indexnow                 Submit the production URLs after deployment
Set PUBLIC_SITE_URL and INDEXNOW_KEY to submit URLs to IndexNow.`;

function productionOrigin(value) {
  const site = URL.parse(value);
  const reserved =
    /(?:^|\.)(?:localhost|local|internal|test|invalid|example|example\.(?:com|org|net))$/i;
  if (
    !site ||
    site.protocol !== 'https:' ||
    site.href !== site.origin + '/' ||
    site.port ||
    !site.hostname.includes('.') ||
    site.hostname.endsWith('.') ||
    isIP(site.hostname) ||
    site.hostname.startsWith('[') ||
    reserved.test(site.hostname)
  ) {
    throw new Error('Set PUBLIC_SITE_URL to a real production HTTPS origin.');
  }
  return site.origin;
}

export async function submitIndexNow({
  dryRun = false,
  siteUrl = '',
  key = '',
  send = fetch,
  build = readBuild,
} = {}) {
  if (!dryRun && (!siteUrl || !key))
    throw new Error('Set PUBLIC_SITE_URL and INDEXNOW_KEY to submit URLs to IndexNow.');
  // Even without credentials, dry runs parse all shards and validate their URLs.
  const { origin, urls } = readSitemap(build());
  const expected = dryRun ? new URL(siteUrl || origin).origin : productionOrigin(siteUrl);
  if (expected !== origin)
    throw new Error('PUBLIC_SITE_URL differs from the built sitemap. Rebuild before submitting.');
  if (key && !/^[a-zA-Z0-9-]{8,128}$/.test(key))
    throw new Error('Use a dedicated IndexNow verification key of 8–128 letters, digits or hyphens.');
  const host = new URL(origin).host;
  const list = [...urls];
  if (dryRun) {
    console.log(`[DRY RUN] Would submit ${list.length} URLs to IndexNow for ${host}. No request sent.`);
    console.log(list.join('\n'));
    if (!siteUrl || !key)
      console.log('Set PUBLIC_SITE_URL and INDEXNOW_KEY to submit URLs to IndexNow.');
    return list.length;
  }
  for (let i = 0; i < list.length; i += 10000) {
    const urlList = list.slice(i, i + 10000);
    const payload = { host, key, keyLocation: `${origin}/${key}.txt`, urlList };
    const response = await send('https://api.indexnow.org/indexnow', {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify(payload),
    });
    if (!response.ok) throw new Error(`IndexNow returned HTTP ${response.status}.`);
    console.log(`IndexNow status: ${response.status} (${urlList.length} URLs submitted)`);
  }
  return list.length;
}
if (import.meta.main) {
  const args = process.argv.slice(2);
  if (args.includes('--help')) console.log(usage);
  else if (args.length > 1 || (args.length && !['--dry-run', '--submit'].includes(args[0]))) {
    console.error(usage);
    process.exitCode = 1;
  } else
    try {
      await submitIndexNow({
        dryRun: args.includes('--dry-run'),
        siteUrl: process.env.PUBLIC_SITE_URL,
        key: process.env.INDEXNOW_KEY,
      });
    } catch (error) {
      console.error(`IndexNow: ${error.message}`);
      process.exitCode = 1;
    }
}
