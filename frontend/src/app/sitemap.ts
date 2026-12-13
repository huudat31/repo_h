import type { MetadataRoute } from 'next';
import { fetchApi } from '@/lib/api';
import { publicSiteUrl } from '@/lib/site-url';

type CatalogPage = {
  data: { slug: string; updatedAt?: string }[];
};

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = publicSiteUrl();
  if (!site) return [];

  const entries: MetadataRoute.Sitemap = [
    '/',
    '/products',
    '/showroom',
    '/gioi-thieu',
    '/chinh-sach/giao-hang',
    '/chinh-sach/doi-tra',
    '/chinh-sach/bao-hanh',
    '/chinh-sach/bao-mat',
  ].map((path) => ({
    url: new URL(path, site).href,
  }));

  try {
    const catalog = await fetchApi<CatalogPage>('/products?limit=100', {
      cache: 'force-cache',
      next: { revalidate: 300 },
    });
    for (const product of catalog.data) {
      if (product.slug) entries.push({ url: new URL('/products/' + encodeURIComponent(product.slug), site).href });
    }
  } catch {
    // Public navigation remains discoverable during an API outage.
  }

  return entries;
}
