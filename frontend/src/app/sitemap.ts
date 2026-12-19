import type { MetadataRoute } from 'next';
import { fetchApi } from '@/lib/api';
import { publicSiteUrl } from '@/lib/site-url';

type CatalogPage = {
  data: { slug: string; updatedAt?: string }[];
  pagination?: { total?: number; page?: number; limit?: number; totalPages?: number };
};

export const dynamic = 'force-dynamic';

const MAX_SITEMAP_PAGES = 50;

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
    const seen = new Set<string>();
    for (let page = 1; page <= MAX_SITEMAP_PAGES; page++) {
      const catalog = await fetchApi<CatalogPage>(`/products?limit=100&page=${page}`, {
        cache: 'force-cache',
        next: { revalidate: 300 },
      });
      if (!catalog.data?.length) break;
      for (const product of catalog.data) {
        if (!product.slug || seen.has(product.slug)) continue;
        seen.add(product.slug);
        entries.push({
          url: new URL('/products/' + encodeURIComponent(product.slug), site).href,
          ...(product.updatedAt ? { lastModified: new Date(product.updatedAt) } : {}),
        });
      }
      const totalPages = catalog.pagination?.totalPages ?? (catalog.data.length < 100 ? page : page + 1);
      if (page >= totalPages) break;
    }
  } catch {
    // Public navigation remains discoverable during an API outage.
  }

  return entries;
}
