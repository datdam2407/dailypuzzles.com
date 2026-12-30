import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';
import svelte from '@astrojs/svelte';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { loadEnv } from 'vite';
import { crosswordRedirects } from './src/config/crossword-links.ts';
import { createSiteConfig } from './src/config/site.ts';

const env = loadEnv(process.env.NODE_ENV || 'production', process.cwd(), 'PUBLIC_');
const config = createSiteConfig({
  ...env,
  PUBLIC_SITE_URL: process.env.PUBLIC_SITE_URL || env.PUBLIC_SITE_URL,
});
export default defineConfig({
  site: config.siteUrl,
  output: 'static',
  redirects: crosswordRedirects,
  trailingSlash: 'always',
  integrations: [
    svelte(),
    mdx(),
    sitemap({
      filter: (page) =>
        !page.includes('/progress/') && !Object.hasOwn(crosswordRedirects, new URL(page).pathname),
      i18n: { defaultLocale: config.defaultLocale, locales: { en: 'en', vi: 'vi' } },
    }),
  ],
  i18n: {
    defaultLocale: config.defaultLocale,
    locales: [...config.locales],
    routing: { prefixDefaultLocale: false },
  },
  vite: {
    plugins: [tailwindcss()],
    // Keep the browser dependency scanner away from Astro frontmatter exports.
    optimizeDeps: {
      entries: ['src/components/**/*.svelte', 'src/lib/game/**/*.ts', '!src/**/*.test.ts'],
    },
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  },
  devToolbar: { enabled: false },
});
