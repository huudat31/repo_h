import Link from 'next/link';
import { ArrowRight, PackageSearch } from 'lucide-react';
import { buttonClass } from '@/components/AddressFields';
import ProductCard, { type ProductCardProps } from '@/components/ProductCard';
import { fetchApi } from '@/lib/api';
import { formatPrice } from '@/lib/formatters';

const household = new Set(['gia-dung', 'dien-lanh', 'smart-home']);
type Category = { id: string; slug: string; name: string };

export default async function HomePage() {
  const result = await Promise.allSettled([
    fetchApi<{ data: ProductCardProps['product'][] }>('/products?limit=32'),
    fetchApi<{ categories: Category[] }>('/products/facets'),
  ]);
  const catalog = result[0].status === 'fulfilled' ? result[0].value.data : [];
  const categories = result[1].status === 'fulfilled'
    ? result[1].value.categories.filter((category) => household.has(category.slug))
    : [];
  const appliances = catalog.filter((product) => household.has(product.category?.slug ?? ''));
  const products = appliances.length ? appliances : catalog;
  const feature = products.find((item) => item.slug.includes('noi-chien') && item.images?.length) ?? products.find((item) => item.images?.length);

  return (
    <div className="mx-auto max-w-7xl space-y-9 px-4 py-5 sm:space-y-12 sm:py-8">
      <section className={`grid overflow-hidden rounded-2xl bg-slate-900 text-white ${feature ? 'md:grid-cols-[1fr_1fr]' : ''}`}>
        <div className="flex flex-col justify-center gap-4 px-6 py-9 sm:px-10 sm:py-12 lg:px-14 lg:py-16">
          <h1 className="max-w-2xl text-4xl font-semibold leading-tight tracking-tight sm:text-5xl lg:text-6xl">Thiết bị gia dụng cho căn nhà của bạn</h1>
          <p className="max-w-md text-sm leading-relaxed text-slate-300 sm:text-base">Tìm thiết bị theo công suất, dung tích và mức giá phù hợp với nhu cầu sử dụng.</p>
          <Link href="/products" className="inline-flex w-fit items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 shadow-sm hover:bg-blue-100">
            Khám phá sản phẩm <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
        {feature && (
          <Link href={`/products/${feature.slug}`} className="group relative min-h-52 overflow-hidden bg-slate-700 sm:min-h-64">
            <img src={feature.images[0]} alt="" className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]" />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-transparent to-transparent" />
            <div className="absolute inset-x-0 bottom-0 px-5 py-4 sm:px-7 sm:py-5">
              <h2 className="line-clamp-2 text-lg font-semibold sm:text-xl">{feature.name}</h2>
              <p className="mt-1 text-sm text-slate-100">Từ {formatPrice(Math.min(feature.price, feature.flashPrice ?? feature.price))}</p>
            </div>
          </Link>
        )}
      </section>

      {categories.length > 0 && (
        <section className="space-y-3" aria-labelledby="categories-heading">
          <h2 id="categories-heading" className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">Mua theo danh mục</h2>
          <ul className="grid gap-3 sm:grid-cols-3">
            {categories.map((category) => (
              <li key={category.id}>
                <Link href={`/products?categoryId=${encodeURIComponent(category.id)}`} className="flex h-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-4 text-sm font-semibold text-slate-800 hover:border-blue-400 hover:text-blue-800">
                  {category.name} <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="space-y-4" aria-labelledby="products-heading">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="products-heading" className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">Sản phẩm nổi bật</h2>
          <Link href="/products" className="inline-flex items-center gap-1 text-sm font-semibold text-blue-800 hover:underline">Xem tất cả <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
        </div>
        {products.length ? (
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
            {products.slice(0, 8).map((product) => <ProductCard key={product.id} product={product} />)}
          </div>
        ) : (
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-6">
            <PackageSearch className="h-7 w-7 text-blue-700" aria-hidden="true" />
            <p className="text-sm text-slate-700">{result[0].status === 'rejected' ? 'Chưa kết nối được danh mục sản phẩm.' : 'Chưa có sản phẩm nổi bật.'}</p>
            <Link href="/products" className={buttonClass}>Mở danh mục</Link>
          </div>
        )}
      </section>
    </div>
  );
}
