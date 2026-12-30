import type { APIRoute } from 'astro';
import { siteConfig } from '@/config/site';
import svg from '@/assets/og-default.svg?raw';
const name = siteConfig.brandName
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;');
export const GET: APIRoute = () =>
  new Response(
    svg.replaceAll('{brand}', () => name),
    { headers: { 'Content-Type': 'image/svg+xml' } },
  );
