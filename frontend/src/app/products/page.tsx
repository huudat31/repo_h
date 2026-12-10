import Link from 'next/link';
import { Filter, PackageSearch } from 'lucide-react';
import { buttonClass, fieldClass } from '@/components/AddressFields';
import ProductCard, { type ProductCardProps } from '@/components/ProductCard';
import { fetchApi } from '@/lib/api';

export const metadata = { title: 'Thiết bị gia dụng – TechStore' };

type Facets = {
  brands: { name: string; slug: string }[];
  categories: { id: string; name: string }[];
};
type ProductList = {
  data: ProductCardProps['product'][];
  pagination: { page: number; total: number; totalPages: number };
};

const filterNames = ['search', 'brandSlug', 'categoryId', 'minPrice', 'maxPrice', 'minPower', 'maxPower', 'minRating', 'hasInverter', 'page'] as const;

export default async function ProductsPage({ searchParams }: { searchParams: Record<string, string | string[] | undefined> }) {
  const query = new URLSearchParams();
  for (const key of filterNames) {
    const value = searchParams[key];
    if (typeof value === 'string' && value.trim()) query.set(key, value.trim());
  }
  const [productsResult, facetsResult] = await Promise.allSettled([
    fetchApi<ProductList>(`/products?${query.toString()}`),
    fetchApi<Facets>('/products/facets'),
  ]);
  const data = productsResult.status === 'fulfilled' ? productsResult.value : undefined;
  const facets = facetsResult.status === 'fulfilled' ? facetsResult.value : undefined;
  const hasFilters = filterNames.some((key) => key !== 'page' && query.has(key));

  function pageHref(page: number) {
    const params = new URLSearchParams(query);
    params.set('page', String(page));
    return `/products?${params.toString()}`;
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-7 sm:py-10">
      <header className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">Sản phẩm</h1>
        {query.has('search') && <p className="mt-1 text-sm text-slate-600">Kết quả tìm kiếm cho “{query.get('search')}”</p>}
      </header>
      <div className="grid items-start gap-5 lg:grid-cols-[15rem_minmax(0,1fr)]">
        <details className="group rounded-xl border border-slate-200 bg-white" open>
          <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 font-semibold">
            <span className="flex items-center gap-2"><Filter className="h-4 w-4 text-blue-700" /> Bộ lọc</span>
            <span className="text-xs text-slate-500"><span className="group-open:hidden">Mở</span><span className="hidden group-open:inline">Thu gọn</span></span>
          </summary>
          <form method="get" action="/products" className="space-y-4 border-t border-slate-200 p-4 text-sm">
            {query.has('search') && <input type="hidden" name="search" value={query.get('search') ?? ''} />}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
              <label className="space-y-1 font-medium">
                Danh mục
                <select name="categoryId" defaultValue={query.get('categoryId') ?? ''} className={fieldClass}>
                  <option value="">Tất cả danh mục</option>
                  {facets?.categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                </select>
              </label>
              <label className="space-y-1 font-medium">
                Thương hiệu
                <select name="brandSlug" defaultValue={query.get('brandSlug') ?? ''} className={fieldClass}>
                  <option value="">Tất cả thương hiệu</option>
                  {facets?.brands.map((brand) => <option key={brand.slug} value={brand.slug}>{brand.name}</option>)}
                </select>
              </label>
              <fieldset className="space-y-1">
                <legend className="font-medium">Khoảng giá (₫)</legend>
                <div className="grid grid-cols-2 gap-2">
                  <input aria-label="Giá từ" type="number" name="minPrice" min={0} defaultValue={query.get('minPrice') ?? ''} placeholder="Từ" className={fieldClass} />
                  <input aria-label="Giá đến" type="number" name="maxPrice" min={0} defaultValue={query.get('maxPrice') ?? ''} placeholder="Đến" className={fieldClass} />
                </div>
              </fieldset>
              <fieldset className="space-y-1">
                <legend className="font-medium">Công suất (W)</legend>
                <div className="grid grid-cols-2 gap-2">
                  <input aria-label="Công suất từ" type="number" name="minPower" min={0} defaultValue={query.get('minPower') ?? ''} placeholder="Từ" className={fieldClass} />
                  <input aria-label="Công suất đến" type="number" name="maxPower" min={0} defaultValue={query.get('maxPower') ?? ''} placeholder="Đến" className={fieldClass} />
                </div>
              </fieldset>
              <label className="space-y-1 font-medium">
                Đánh giá
                <select name="minRating" defaultValue={query.get('minRating') ?? ''} className={fieldClass}>
                  <option value="">Tất cả</option>
                  <option value="3">Từ 3 sao</option>
                  <option value="4">Từ 4 sao</option>
                  <option value="5">5 sao</option>
                </select>
              </label>
              <label className="flex items-center gap-2 font-medium"><input type="checkbox" name="hasInverter" value="true" defaultChecked={query.get('hasInverter') === 'true'} /> Có Inverter</label>
            </div>
            {facetsResult.status === 'rejected' && <p role="status" className="text-xs text-slate-600">Chưa tải được danh mục và thương hiệu.</p>}
            <div className="flex items-center gap-3">
              <button className={buttonClass} type="submit">Áp dụng</button>
              {hasFilters && <Link href="/products" className="font-medium text-blue-700 hover:underline">Đặt lại</Link>}
            </div>
          </form>
        </details>
        <section className="space-y-4" aria-label="Kết quả sản phẩm">
          {data && <p className="text-sm text-slate-600">{data.pagination.total} sản phẩm</p>}
          {!data ? (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-6">
              <p role="alert" className="text-sm text-slate-700">Chưa thể tải danh sách sản phẩm. Vui lòng thử lại.</p>
              <a href={`/products?${query.toString()}`} className={buttonClass}>Tải lại</a>
            </div>
          ) : !data.data.length ? (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-6">
              <PackageSearch className="h-7 w-7 text-blue-700" aria-hidden="true" />
              <p className="font-semibold">{hasFilters ? 'Không tìm thấy sản phẩm phù hợp.' : 'Chưa có sản phẩm.'}</p>
              {hasFilters && <Link href="/products" className="text-sm font-medium text-blue-700 hover:underline">Xóa bộ lọc</Link>}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
              {data.data.map((product) => <ProductCard key={product.id} product={product} />)}
            </div>
          )}
          {data && data.pagination.totalPages > 1 && (
            <nav aria-label="Trang kết quả" className="flex flex-wrap items-center justify-center gap-3 py-4 text-sm">
              {data.pagination.page > 1 && <Link href={pageHref(data.pagination.page - 1)} className="rounded-lg border bg-white px-3 py-2 font-medium text-blue-700">Trang trước</Link>}
              <p>Trang {data.pagination.page} / {data.pagination.totalPages}</p>
              {data.pagination.page < data.pagination.totalPages && <Link href={pageHref(data.pagination.page + 1)} className="rounded-lg border bg-white px-3 py-2 font-medium text-blue-700">Trang sau</Link>}
            </nav>
          )}
        </section>
      </div>
    </div>
  );
}
