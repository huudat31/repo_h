import Link from 'next/link';
import { ArrowRight, Box, Heart, PackageSearch, Scale, ShieldCheck } from 'lucide-react';
import ProductCard, { type ProductCardProps } from '@/components/ProductCard';
import { StoreState } from '@/components/StoreState';
import { fetchApi } from '@/lib/api';
import { formatPrice } from '@/lib/formatters';

type Category = { id: string; slug: string; name: string };
const features = [
  { title: 'Chọn đúng thiết bị', caption: 'Đối chiếu thông số và giá.', icon: Scale, href: '/compare' },
  { title: 'Tra cứu bảo hành', caption: 'Tra theo mã máy hoặc số điện thoại.', icon: ShieldCheck, href: '/tra-cuu-bao-hanh' },
  { title: 'Theo dõi đơn hàng', caption: 'Kiểm tra tiến độ giao hàng.', icon: PackageSearch, href: '/tra-cuu-don-hang' },
  { title: 'Lưu sản phẩm yêu thích', caption: 'Xem lại các thiết bị bạn quan tâm.', icon: Heart, href: '/yeu-thich' },
];

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [catalog, facets] = await Promise.allSettled([
    fetchApi<{ data: ProductCardProps['product'][] }>('/products?limit=8'),
    fetchApi<{ categories: Category[] }>('/products/facets'),
  ]);
  const products = catalog.status === 'fulfilled' ? catalog.value.data : [];
  const categories = facets.status === 'fulfilled' ? facets.value.categories : [];
  const feature = products.find((product) => product.images?.length);

  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-6 sm:space-y-14 sm:py-9">
      <section className="grid overflow-hidden rounded-2xl border border-store-border bg-white md:grid-cols-[1.05fr_1fr]">
        <div className="flex flex-col items-start justify-center gap-5 px-6 py-10 sm:px-10 lg:px-14 lg:py-16">
          <h1 className="max-w-xl text-4xl font-semibold leading-[1.08] tracking-tight text-store-ink sm:text-5xl lg:text-6xl">Thiết bị gia dụng cho căn nhà của bạn</h1>
          <p className="max-w-md text-sm leading-relaxed text-store-muted sm:text-base">Tìm thiết bị theo công suất, dung tích và mức giá phù hợp với nhu cầu sử dụng.</p>
          <div className="flex flex-wrap gap-2">
            <Link href="/products" className="store-button-primary">Khám phá sản phẩm <ArrowRight size={17} aria-hidden="true" /></Link>
            <Link href="/showroom" className="store-button-secondary">Xem showroom 3D</Link>
          </div>
        </div>
        {feature ? (
          <Link href={`/products/${feature.slug}`} className="group relative flex min-h-64 flex-col justify-end overflow-hidden bg-blue-50 p-5 sm:min-h-80 sm:p-7">
            <img src={feature.images[0]} alt="" fetchPriority="high" className="absolute inset-0 h-full w-full object-contain p-5 transition duration-500 motion-safe:group-hover:scale-[1.03] sm:p-8" />
            <div className="relative max-w-sm rounded-lg border border-white bg-white/95 p-3">
              <p className="line-clamp-2 text-sm font-semibold text-store-ink">{feature.name}</p>
              <p className="mt-1 text-sm font-semibold text-store-sale">{formatPrice(feature.isFlashSaleActive && feature.flashPrice != null ? feature.flashPrice : feature.price)}</p>
            </div>
          </Link>
        ) : (
          <div aria-hidden="true" className="hidden min-h-72 bg-gradient-to-br from-blue-50 via-white to-blue-100 md:grid md:place-items-center">
            <Box size={94} strokeWidth={1} className="text-blue-300" />
          </div>
        )}
      </section>

      <section aria-labelledby="categories-heading" className="space-y-3">
        <h2 id="categories-heading" className="text-xl font-semibold tracking-tight text-store-ink sm:text-2xl">Mua theo danh mục</h2>
        {categories.length ? (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {categories.map((category) => (
              <li key={category.id}>
                <Link href={`/products?categoryId=${encodeURIComponent(category.id)}`} className="store-panel flex h-full min-h-14 items-center justify-between gap-2 break-words p-3 text-sm font-semibold text-store-ink hover:border-blue-400 hover:text-store-primary sm:p-4">
                  {category.name} <ArrowRight size={15} className="shrink-0" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        ) : <StoreState title={facets.status === 'rejected' ? 'Chưa tải được danh mục' : 'Chưa có danh mục'} error={facets.status === 'rejected'} />}
      </section>

      <section className="space-y-4" aria-labelledby="products-heading">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="products-heading" className="text-xl font-semibold tracking-tight text-store-ink sm:text-2xl">Sản phẩm nổi bật</h2>
          <Link href="/products" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-store-primary hover:underline">Xem tất cả <ArrowRight size={16} aria-hidden="true" /></Link>
        </div>
        {products.length ? (
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
            {products.map((product) => <ProductCard key={product.id} product={product} />)}
          </div>
        ) : (
          <StoreState title={catalog.status === 'rejected' ? 'Chưa kết nối được danh mục sản phẩm' : 'Chưa có sản phẩm nổi bật'} error={catalog.status === 'rejected'}>
            {catalog.status === 'rejected' && <a href="/" className="store-button-secondary">Tải lại</a>}
          </StoreState>
        )}
      </section>
      <nav aria-label="Tiện ích TechStore" className="store-panel grid gap-x-4 divide-y divide-store-border px-3 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4">
        {features.map(({ title, caption, icon: Icon, href }) => (
          <Link key={href} href={href} className="flex items-center gap-3 p-4 text-sm text-store-ink hover:text-store-primary">
            <Icon size={21} className="shrink-0 text-store-primary" aria-hidden="true" />
            <span><span className="block font-semibold">{title}</span><span className="block text-xs text-store-muted">{caption}</span></span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
