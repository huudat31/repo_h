import type { MetadataRoute } from 'next';
import { publicSiteUrl } from '@/lib/site-url';

export const dynamic = 'force-dynamic';

export default function robots(): MetadataRoute.Robots {
  const site = publicSiteUrl();
  if (!site || process.env.VERCEL_ENV === 'preview') return { rules: { userAgent: '*', disallow: '/' } };
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/api/', '/admin', '/portal', '/checkout', '/cart', '/tai-khoan'],
    },
    sitemap: new URL('/sitemap.xml', site).href,
  };
}
