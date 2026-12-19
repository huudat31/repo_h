import Link from 'next/link';
import { X } from 'lucide-react';
import ProductCard, { type ProductCardProps } from '@/components/ProductCard';
import { StoreState } from '@/components/StoreState';
import Breadcrumb from '@/components/ui/Breadcrumb';
import { ApiError, fetchApi } from '@/lib/api';
import { formatPrice } from '@/lib/formatters';
import ProductFilters, { ProductSort, type Facets } from './ProductFilters';

export const metadata = {
  title: 'Danh mục sản phẩm',
  alternates: { canonical: '/products' },
};

type ProductList = {
  data: ProductCardProps['product'][];
  pagination: { page: number; total: number; totalPages: number };
};

const filterNames = [
  'search',
  'brandSlug',
  'categoryId',
  'minPrice',
  'maxPrice',
  'minPower',
  'maxPower',
  'minRating',
  'hasInverter',
  'onSale',
  'sort',
  'page',
] as const;

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const query = new URLSearchParams();
  for (const key of filterNames) {
    const value = searchParams[key];
    if (typeof value === 'string' && value.trim()) query.set(key, value.trim());
  }
  const params = Object.fromEntries(query);
  const [productsResult, facetsResult] = await Promise.allSettled([
    fetchApi<ProductList>(`/products?${query}`),
    fetchApi<Facets>('/products/facets'),
  ]);
  const data = productsResult.status === 'fulfilled' ? productsResult.value : undefined;
  const facets = facetsResult.status === 'fulfilled' ? facetsResult.value : undefined;
  const hasFilters = filterNames.some((key) => key !== 'page' && key !== 'sort' && query.has(key));
  const invalidFilters =
    productsResult.status === 'rejected' &&
    productsResult.reason instanceof ApiError &&
    productsResult.reason.status === 400;
  const unavailable = productsResult.status === 'rejected' && !invalidFilters;

  const topCategories = (facets?.categories ?? []).filter((c) => !c.parentId).slice(0, 10);

  function pageHref(page: number) {
    const next = new URLSearchParams(query);
    next.set('page', String(page));
    return `/products?${next}`;
  }

  function categoryHref(categoryId: string | null) {
    const next = new URLSearchParams(query);
    next.delete('page');
    if (categoryId) next.set('categoryId', categoryId);
    else next.delete('categoryId');
    return next.size ? `/products?${next}` : '/products';
  }

  function removeFilterHref(...keys: string[]) {
    const next = new URLSearchParams(query);
    next.delete('page');
    for (const k of keys) next.delete(k);
    return next.size ? `/products?${next}` : '/products';
  }

  const activeChips: { label: string; href: string }[] = [];
  if (params.search) activeChips.push({ label: `Từ khóa: “${params.search}”`, href: removeFilterHref('search') });
  if (params.categoryId) {
    const catName = facets?.categories.find((c) => c.id === params.categoryId)?.name ?? 'Danh mục đã chọn';
    activeChips.push({ label: catName, href: removeFilterHref('categoryId') });
  }
  if (params.brandSlug) {
    const brandName = facets?.brands.find((b) => b.slug === params.brandSlug)?.name ?? params.brandSlug;
    activeChips.push({ label: `Hãng: ${brandName}`, href: removeFilterHref('brandSlug') });
  }
  if (params.minPrice || params.maxPrice) {
    const minLabel = params.minPrice ? formatPrice(Number(params.minPrice)) : '0 ₫';
    const maxLabel = params.maxPrice ? formatPrice(Number(params.maxPrice)) : 'Trở lên';
    activeChips.push({ label: `Giá: ${minLabel} – ${maxLabel}`, href: removeFilterHref('minPrice', 'maxPrice') });
  }
  if (params.minPower || params.maxPower) {
    activeChips.push({
      label: `Công suất: ${params.minPower || '0'}–${params.maxPower || '∞'} W`,
      href: removeFilterHref('minPower', 'maxPower'),
    });
  }
  if (params.minRating) activeChips.push({ label: `Từ ${params.minRating} sao`, href: removeFilterHref('minRating') });
  if (params.hasInverter === 'true') activeChips.push({ label: 'Có Inverter', href: removeFilterHref('hasInverter') });
  if (params.onSale === 'true') activeChips.push({ label: 'Đang ưu đãi', href: removeFilterHref('onSale') });

  const selectedCategoryName = params.categoryId
    ? facets?.categories.find((c) => c.id === params.categoryId)?.name
    : undefined;

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6 sm:py-8">
      {/* Header + Quick Category Strip */}
      <div className="mb-6 space-y-4">
        <div className="space-y-1.5">
          <Breadcrumb items={[{ label: 'Trang chủ', href: '/' }, { label: 'Sản phẩm' }]} />
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-store-ink sm:text-3xl">
              {selectedCategoryName ?? (params.onSale === 'true' ? 'Ưu đãi & Flash Sale' : 'Tất cả sản phẩm')}
            </h1>
            {params.search && (
              <p className="text-sm text-store-muted">
                Kết quả tìm kiếm cho <strong className="text-store-ink">“{params.search}”</strong>
              </p>
            )}
          </div>
        </div>

        {/* Horizontal 1-click category pill bar */}
        {topCategories.length > 0 && (
          <nav aria-label="Danh mục nhanh" className="flex items-center gap-2 overflow-x-auto pb-1">
            <Link
              href={categoryHref(null)}
              className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                !params.categoryId
                  ? 'border-store-ink bg-store-ink text-white shadow-sm'
                  : 'border-store-border bg-white text-store-ink hover:border-store-border-strong hover:bg-store-subtle'
              }`}
            >
              Tất cả
            </Link>
            {topCategories.map((cat) => {
              const active = params.categoryId === cat.id;
              return (
                <Link
                  key={cat.id}
                  href={categoryHref(cat.id)}
                  className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'border-store-ink bg-store-ink text-white shadow-sm'
                      : 'border-store-border bg-white text-store-muted hover:border-store-border-strong hover:bg-store-subtle hover:text-store-ink'
                  }`}
                >
                  {cat.name}
                </Link>
              );
            })}
          </nav>
        )}
      </div>

      {facetsResult.status === 'rejected' && data && (
        <p role="status" className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900">
          Chưa tải được danh mục và thương hiệu.
        </p>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[15.5rem_minmax(0,1fr)]">
        <ProductFilters initial={params} facets={facets} />

        <section className="space-y-4" aria-label="Kết quả sản phẩm">
          <h2 className="sr-only">Danh sách sản phẩm</h2>

          {/* Compact Result Count + Segmented Sort Bar */}
          {data && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-store-border/90 bg-white px-4 py-2.5">
              <p className="text-xs font-medium text-store-muted sm:text-sm">
                Hiển thị <strong className="tabular-nums text-store-ink">{data.data.length}</strong> /{' '}
                <strong className="tabular-nums text-store-ink">{data.pagination.total}</strong> sản phẩm
              </p>
              <ProductSort initial={params} />
            </div>
          )}

          {/* Active filter chips */}
          {activeChips.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5" aria-label="Bộ lọc đang áp dụng">
              {activeChips.map((chip) => (
                <Link
                  key={chip.label}
                  href={chip.href}
                  aria-label={`Bỏ bộ lọc ${chip.label}`}
                  className="inline-flex h-8 items-center gap-1.5 rounded-full border border-store-primary/25 bg-store-secondary/80 px-3 text-xs font-medium text-store-primary transition-colors hover:bg-store-primary hover:text-white"
                >
                  <span>{chip.label}</span>
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              ))}
              <Link
                href="/products"
                className="px-2 py-1 text-xs font-semibold text-store-muted hover:text-store-primary hover:underline"
              >
                Xóa tất cả
              </Link>
            </div>
          )}

          {!data ? (
            <StoreState
              title={invalidFilters ? 'Bộ lọc chưa hợp lệ' : 'Chưa thể tải danh sách sản phẩm'}
              description={
                invalidFilters
                  ? 'Kiểm tra khoảng giá, công suất hoặc xóa bộ lọc để tiếp tục.'
                  : 'Kết nối tới danh mục tạm thời gián đoạn. Bạn có thể thử lại.'
              }
              error
            >
              <a href={unavailable && query.size ? `/products?${query}` : '/products'} className="store-button-primary">
                {invalidFilters ? 'Xóa bộ lọc' : 'Tải lại'}
              </a>
            </StoreState>
          ) : !data.data.length ? (
            <StoreState
              title={hasFilters ? 'Không tìm thấy sản phẩm phù hợp' : 'Chưa có sản phẩm'}
              description={hasFilters ? 'Hãy thử điều chỉnh khoảng giá, thương hiệu hoặc xóa bộ lọc.' : undefined}
            >
              {hasFilters && <Link href="/products" className="store-button-secondary">Xóa bộ lọc</Link>}
            </StoreState>
          ) : (
            <div className="grid grid-cols-2 gap-3.5 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
              {data.data.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}

          {data && data.pagination.totalPages > 1 && (
            <nav aria-label="Trang kết quả" className="flex flex-wrap items-center justify-center gap-3 pt-4 text-sm">
              {data.pagination.page > 1 && (
                <Link href={pageHref(data.pagination.page - 1)} className="store-button-secondary">
                  Trang trước
                </Link>
              )}
              <p className="px-2 font-medium tabular-nums text-store-muted">
                Trang <strong className="text-store-ink">{data.pagination.page}</strong> / {data.pagination.totalPages}
              </p>
              {data.pagination.page < data.pagination.totalPages && (
                <Link href={pageHref(data.pagination.page + 1)} className="store-button-secondary">
                  Trang sau
                </Link>
              )}
            </nav>
          )}
        </section>
      </div>
    </div>
  );
}
