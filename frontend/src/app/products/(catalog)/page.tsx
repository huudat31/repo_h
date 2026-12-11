import Link from 'next/link';
import ProductCard, { type ProductCardProps } from '@/components/ProductCard';
import { StoreState } from '@/components/StoreState';
import { ApiError, fetchApi } from '@/lib/api';
import ProductFilters, { ProductSort, type Facets } from './ProductFilters';

export const metadata = { title: 'Danh mục sản phẩm' };

type ProductList = {
  data: ProductCardProps['product'][];
  pagination: { page: number; total: number; totalPages: number };
};

const filterNames = ['search', 'brandSlug', 'categoryId', 'minPrice', 'maxPrice', 'minPower', 'maxPower', 'minRating', 'hasInverter', 'sort', 'page'] as const;

export default async function ProductsPage({ searchParams }: { searchParams: Record<string, string | string[] | undefined> }) {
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
  const invalidFilters = productsResult.status === 'rejected' && productsResult.reason instanceof ApiError && productsResult.reason.status === 400;
  const unavailable = productsResult.status === 'rejected' && !invalidFilters;

  function pageHref(page: number) {
    const next = new URLSearchParams(query);
    next.set('page', String(page));
    return `/products?${next}`;
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-7 sm:py-10">
      <div className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight text-store-ink">Sản phẩm</h1>
        {params.search && <p className="mt-1 text-sm text-store-muted">Kết quả tìm kiếm cho “{params.search}”</p>}
      </div>
      {facetsResult.status === 'rejected' && data && (
        <p role="status" className="mb-4 text-sm text-store-muted">Chưa tải được danh mục và thương hiệu.</p>
      )}
      <div className="grid items-start gap-4 lg:grid-cols-[15rem_minmax(0,1fr)]">
        <ProductFilters initial={params} facets={facets} />
        <section className="space-y-4" aria-label="Kết quả sản phẩm">
          {data && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-store-muted">{data.pagination.total} sản phẩm</p>
              <ProductSort initial={params} />
            </div>
          )}
          {!data ? (
            <StoreState
              title={invalidFilters ? 'Bộ lọc chưa hợp lệ' : 'Chưa thể tải danh sách sản phẩm'}
              description={invalidFilters ? 'Kiểm tra khoảng giá, công suất hoặc xóa bộ lọc để tiếp tục.' : 'Kết nối tới danh mục tạm thời gián đoạn. Bạn có thể thử lại.'}
              error
            >
              <a href={unavailable && query.size ? `/products?${query}` : '/products'} className="store-button-primary">{invalidFilters ? 'Xóa bộ lọc' : 'Tải lại'}</a>
            </StoreState>
          ) : !data.data.length ? (
            <StoreState title={hasFilters ? 'Không tìm thấy sản phẩm phù hợp' : 'Chưa có sản phẩm'}>
              {hasFilters && <Link href="/products" className="store-button-secondary">Xóa bộ lọc</Link>}
            </StoreState>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
              {data.data.map((product) => <ProductCard key={product.id} product={product} />)}
            </div>
          )}
          {data && data.pagination.totalPages > 1 && (
            <nav aria-label="Trang kết quả" className="flex flex-wrap items-center justify-center gap-3 py-4 text-sm">
              {data.pagination.page > 1 && <Link href={pageHref(data.pagination.page - 1)} className="store-button-secondary">Trang trước</Link>}
              <p>Trang {data.pagination.page} / {data.pagination.totalPages}</p>
              {data.pagination.page < data.pagination.totalPages && <Link href={pageHref(data.pagination.page + 1)} className="store-button-secondary">Trang sau</Link>}
            </nav>
          )}
        </section>
      </div>
    </div>
  );
}
