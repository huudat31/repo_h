import Link from 'next/link';
import { ArrowRight, Box, Heart, PackageSearch, Scale, ShieldCheck } from 'lucide-react';
import ProductCard, { type ProductCardProps } from '@/components/ProductCard';
import { StoreState } from '@/components/StoreState';
import { fetchApi } from '@/lib/api';
import { formatPrice } from '@/lib/formatters';

type Category = { id: string; slug: string; name: string };

const storeTools = [
  { title: 'So sánh thiết bị', caption: 'Đối chiếu công suất, dung tích và giá bán.', icon: Scale, href: '/compare' },
  { title: 'Tra cứu bảo hành', caption: 'Kiểm tra thời hạn theo mã serial hoặc số điện thoại.', icon: ShieldCheck, href: '/tra-cuu-bao-hanh' },
  { title: 'Theo dõi đơn hàng', caption: 'Xem trạng thái xử lý và giao nhận trực tiếp.', icon: PackageSearch, href: '/tra-cuu-don-hang' },
  { title: 'Danh sách yêu thích', caption: 'Lưu lại thiết bị phù hợp để cân nhắc sau.', icon: Heart, href: '/yeu-thich' },
];

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [catalog, facets] = await Promise.allSettled([
    fetchApi<{ data: ProductCardProps['product'][] }>('/products?limit=8'),
    fetchApi<{ categories: Category[] }>('/products/facets'),
  ]);
  const products = catalog.status === 'fulfilled' ? catalog.value.data : [];
  const categories = facets.status === 'fulfilled' ? facets.value.categories : [];

  const householdSlugs = new Set(['gia-dung', 'dien-lanh', 'smart-home']);
  const feature =
    products.find((product) => product.images?.length && product.category?.slug && householdSlugs.has(product.category.slug))
    ?? products.find((product) => product.images?.length);

  return (
    <div className="mx-auto max-w-7xl space-y-12 px-4 py-6 sm:space-y-16 sm:px-6 sm:py-10">
      <section className="grid overflow-hidden rounded-2xl border border-store-border bg-white md:grid-cols-[1.08fr_1fr]">
        <div className="flex flex-col items-start justify-center gap-5 px-6 py-10 sm:px-10 lg:px-14 lg:py-16">
          <p className="store-kicker">Không gian sống hiện đại</p>
          <h1 className="max-w-xl text-3xl font-bold leading-[1.15] tracking-tight text-store-ink sm:text-4xl lg:text-5xl">
            Thiết bị gia dụng cho căn nhà của bạn
          </h1>
          <p className="max-w-md text-sm leading-relaxed text-store-muted sm:text-base">
            Chọn đúng thiết bị theo công suất, dung tích và ngân sách với thông số minh bạch, đối chiếu trực quan và bảo hành điện tử.
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Link href="/products" className="store-button-primary">
              Khám phá sản phẩm <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link href="/showroom" className="store-button-secondary">
              Xem Showroom 3D
            </Link>
          </div>
        </div>

        {feature ? (
          <Link
            href={`/products/${feature.slug}`}
            className="group relative flex min-h-72 flex-col justify-end overflow-hidden border-t border-store-border bg-store-secondary/65 p-5 md:min-h-[24rem] md:border-l md:border-t-0 sm:p-7"
          >
            <img
              src={feature.images[0]}
              alt={feature.name}
              fetchPriority="high"
              className="absolute inset-0 h-full w-full object-contain p-8 pb-24 mix-blend-multiply transition-transform duration-300 motion-safe:group-hover:scale-[1.03] sm:p-10 sm:pb-24"
            />
            <div className="relative flex items-end justify-between gap-3 rounded-xl border border-store-border bg-white/95 p-3.5 backdrop-blur-sm">
              <div className="min-w-0">
                {feature.brand?.name && <p className="text-[11px] font-semibold uppercase tracking-wider text-store-primary">{feature.brand.name}</p>}
                <p className="mt-0.5 line-clamp-2 text-sm font-semibold text-store-ink">{feature.name}</p>
                <p className="mt-1 text-sm font-bold tabular-nums text-store-sale">
                  {formatPrice(feature.isFlashSaleActive && feature.flashPrice != null ? feature.flashPrice : feature.price)}
                </p>
              </div>
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-store-secondary text-store-primary transition-colors group-hover:bg-store-primary group-hover:text-white">
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
          </Link>
        ) : (
          <div aria-hidden="true" className="hidden min-h-80 border-l border-store-border bg-store-secondary/60 md:grid md:place-items-center">
            <Box size={84} strokeWidth={1.2} className="text-store-primary/35" />
          </div>
        )}
      </section>

      <section aria-labelledby="categories-heading" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="store-kicker">Phân loại thiết bị</p>
            <h2 id="categories-heading" className="mt-1 text-2xl font-bold tracking-tight text-store-ink">
              Mua theo danh mục
            </h2>
          </div>
          <Link href="/products" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-store-primary hover:underline underline-offset-4">
            Tất cả danh mục <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {categories.length ? (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {categories.map((category) => (
              <li key={category.id}>
                <Link
                  href={`/products?categoryId=${encodeURIComponent(category.id)}`}
                  className="group store-panel flex h-full min-h-16 items-center justify-between gap-3 p-4 text-sm font-semibold text-store-ink transition-colors duration-150 hover:border-store-primary/45 hover:bg-store-secondary/45 hover:text-store-primary"
                >
                  <span className="break-words leading-snug">{category.name}</span>
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-store-subtle text-store-muted transition-colors group-hover:bg-store-primary group-hover:text-white">
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <StoreState
            title={facets.status === 'rejected' ? 'Chưa tải được danh mục' : 'Chưa có danh mục'}
            description={facets.status === 'rejected' ? 'Kết nối đến hệ thống danh mục đang tạm gián đoạn.' : undefined}
            error={facets.status === 'rejected'}
          />
        )}
      </section>

      <section className="space-y-5" aria-labelledby="products-heading">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="store-kicker">Danh mục chọn lọc</p>
            <h2 id="products-heading" className="mt-1 text-2xl font-bold tracking-tight text-store-ink">
              Sản phẩm nổi bật
            </h2>
          </div>
          <Link href="/products" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-store-primary hover:underline underline-offset-4">
            Xem tất cả <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {products.length ? (
          <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
            {products.map((product) => <ProductCard key={product.id} product={product} />)}
          </div>
        ) : (
          <StoreState
            title={catalog.status === 'rejected' ? 'Chưa kết nối được danh mục sản phẩm' : 'Chưa có sản phẩm nổi bật'}
            description={catalog.status === 'rejected' ? 'Vui lòng tải lại trang hoặc kiểm tra lại sau ít phút.' : undefined}
            error={catalog.status === 'rejected'}
          >
            {catalog.status === 'rejected' && <a href="/" className="store-button-secondary">Tải lại</a>}
          </StoreState>
        )}
      </section>

      <nav
        aria-label="Tiện ích TechStore"
        className="store-panel grid divide-y divide-store-border sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x"
      >
        {storeTools.map(({ title, caption, icon: Icon, href }) => (
          <Link
            key={href}
            href={href}
            className="group flex items-start gap-3.5 p-5 transition-colors duration-150 hover:bg-store-secondary/40"
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-store-secondary text-store-primary transition-colors group-hover:bg-store-primary group-hover:text-white">
              <Icon className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="space-y-0.5">
              <span className="block text-sm font-semibold text-store-ink group-hover:text-store-primary">{title}</span>
              <span className="block text-xs leading-relaxed text-store-muted">{caption}</span>
            </span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
