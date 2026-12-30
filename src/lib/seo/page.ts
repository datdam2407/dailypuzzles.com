import { brandedTitle } from '../../config/site';
import { z } from 'astro/zod';
import { getAlternateUrls, getLocalizedPath } from '../i18n/ui';

export const seoProps = z.object({
  title: z.string().min(40).max(65),
  description: z.string().min(120).max(160),
  canonicalPath: z.string().regex(/^\/(?:[a-z0-9-]+\/)*[a-z0-9-]*$/),
  locale: z.enum(['en', 'vi']),
  ogImage: z.string().optional(),
  noindex: z.boolean().optional(),
  schemas: z.array(z.record(z.string(), z.unknown())).optional(),
});
export type SEOProps = z.infer<typeof seoProps>;
export function pageMeta(props: SEOProps, site: URL) {
  const data = seoProps.parse({ ...props, title: brandedTitle(props.title) });
  const canonicalPath = getLocalizedPath(data.canonicalPath, data.locale);
  const alternates = getAlternateUrls(canonicalPath, site.origin);
  const ogImage = new URL(data.ogImage ?? '/art/og.png', site);
  if (!['https:', 'http:'].includes(ogImage.protocol)) throw new Error('Invalid Open Graph image URL');
  return {
    ...data,
    canonicalPath,
    alternates,
    canonical: alternates[data.locale],
    ogImage: ogImage.href,
    schemas: data.schemas ?? [],
  };
}
