/** Public values that are resolved at build time. */
interface PublicEnvironment {
  PUBLIC_SITE_NAME?: string;
  PUBLIC_SITE_URL?: string;
  PUBLIC_CONTACT_EMAIL?: string;
}
declare global {
  interface ImportMetaEnv extends PublicEnvironment {}
}
export function createSiteConfig(env: PublicEnvironment) {
  const siteUrl = (env.PUBLIC_SITE_URL || 'http://localhost:4321').trim().replace(/\/+$/, '');
  const origin = new URL(siteUrl);
  if (!['https:', 'http:'].includes(origin.protocol) || origin.origin !== siteUrl)
    throw new Error('PUBLIC_SITE_URL must be an HTTP(S) origin without a path, credentials or query.');
  return {
    brandName: env.PUBLIC_SITE_NAME?.trim() || 'PuzzleLab Demo',
    siteUrl,
    contactEmail: env.PUBLIC_CONTACT_EMAIL?.trim() || 'contact@example.com',
    defaultLocale: 'en' as const,
    locales: ['en', 'vi'] as const,
    lastPolicyUpdate: '2026-12-28',
  };
}
export const siteConfig = createSiteConfig(import.meta.env ?? {});
export function brandedTitle(title: string) {
  if (!title.includes('{brand}')) return title;
  const expanded = title.replace('{brand}', () => siteConfig.brandName);
  if (expanded.length <= 65 && expanded.length >= 40) return expanded;
  const plain = title.replace(/^(?:\{brand\}: )|(?: \| \{brand\})$/g, '');
  return plain.length >= 40 ? plain : `${plain} | ${siteConfig.brandName.slice(0, 62 - plain.length)}`;
}
