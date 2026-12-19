import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Box, Heart, PackageSearch, Scale, ShieldCheck, Tag } from 'lucide-react';
import ProductCard, { type ProductCardProps } from '@/components/ProductCard';
import { StoreState } from '@/components/StoreState';
import { fetchApi } from '@/lib/api';
import { formatPrice } from '@/lib/formatters';

type Category = {
  id: string;
  slug: string;
  name: string;
  description?: string | null;
  imageUrl?: string | null;
  parentId?: string | null;
  _count?: { products: number };
};

const storeTools = [
  { title: 'So sánh thiết bị', caption: 'Đối chiếu công suất, dung tích và giá bán.', icon: Scale, href: '/compare' },
  { title: 'Tra cứu bảo hành', caption: 'Kiểm tra thời hạn theo mã serial hoặc số điện thoại.', icon: ShieldCheck, href: '/tra-cuu-bao-hanh' },
  { title: 'Theo dõi đơn hàng', caption: 'Xem trạng thái xử lý và giao nhận trực tiếp.', icon: PackageSearch, href: '/tra-cuu-don-hang' },
  { title: 'Danh sách yêu thích', caption: 'Lưu lại thiết bị phù hợp để cân nhắc sau.', icon: Heart, href: '/yeu-thich' },
];

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  alternates: { canonical: '/' },
};

export default async function HomePage() {
  const [newestRes, bestSellingRes, onSaleRes, categoriesRes] = await Promise.allSettled([
    fetchApi<{ data: ProductCardProps['product'][] }>('/products?sort=newest&limit=8'),
    fetchApi<{ data: ProductCardProps['product'][] }>('/products?sort=best_selling&limit=4'),
    fetchApi<{ data: ProductCardProps['product'][] }>('/products?onSale=true&limit=4'),
    fetchApi<Category[]>('/categories'),
  ]);

  const newestProducts = newestRes.status === 'fulfilled' ? newestRes.value.data : [];
  const bestSellers = bestSellingRes.status === 'fulfilled' ? bestSellingRes.value.data : [];
  const saleProducts = onSaleRes.status === 'fulfilled' ? onSaleRes.value.data : [];
  const allCategories = categoriesRes.status === 'fulfilled' ? categoriesRes.value : [];

  // Show top-level categories with published products, prioritizing visual household categories
  const topCategories = allCategories
    .filter((c) => !c.parentId && (c._count?.products ?? 1) > 0)
    .sort((a, b) => Number(Boolean(b.imageUrl)) - Number(Boolean(a.imageUrl)) || (b._count?.products ?? 0) - (a._count?.products ?? 0) || a.name.localeCompare(b.name, 'vi'));
  const displayCategories = (topCategories.length ? topCategories : allCategories).slice(0, 8);

  const preferredHeroSlugs = new Set([
    'noi-chao-nau-an',
    'do-dung-nha-bep',
    'noi-dien-bep-nau',
    'dien-gia-dung',
    'gia-dung',
    'smart-home',
    'dien-lanh',
  ]);
  const pool = [...saleProducts, ...bestSellers, ...newestProducts];
  const feature =
    pool.find((product) => product.images?.length && product.category?.slug && preferredHeroSlugs.has(product.category.slug))
    ?? pool.find((product) => product.images?.length);

  return (
    <div className="mx-auto max-w-[1400px] space-y-12 px-4 py-6 sm:space-y-16 sm:px-6 sm:py-10">
      {/* Hero Section */}
      <section className="grid overflow-hidden rounded-3xl border border-store-border/90 bg-white shadow-[0_8px_30px_-14px_rgba(24,37,32,0.08)] md:grid-cols-[1.08fr_1fr]">
        <div className="flex flex-col items-start justify-center gap-5 px-6 py-10 sm:px-10 lg:px-14 lg:py-16">
          <p className="store-kicker">Không gian sống hiện đại</p>
          <h1 className="max-w-xl text-3xl font-bold leading-[1.15] tracking-tight text-store-ink sm:text-4xl lg:text-5xl">
            Thiết bị gia dụng cho căn nhà của bạn
          </h1>
          <p className="max-w-md text-sm leading-relaxed text-store-muted sm:text-base">
            Chọn đúng thiết bị nhà bếp, điện gia dụng, phòng tắm và nội thất theo chất liệu, dung tích và ngân sách với thông số minh bạch, tồn kho thực tế và bảo hành điện tử.
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Link href="/products" className="store-button-primary">
              Khám phá sản phẩm <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link href="/products?onSale=true" className="store-button-soft">
              <Tag className="h-4 w-4" aria-hidden="true" /> Ưu đãi nổi bật
            </Link>
            <Link href="/showroom" className="store-button-secondary">
              Xem Showroom 3D
            </Link>
          </div>
        </div>

        {feature ? (
          <Link
            href={`/products/${feature.slug}`}
            className="group relative flex min-h-80 flex-col justify-end overflow-hidden border-t border-store-border bg-[#f1f3ef] p-5 md:min-h-[26rem] md:border-l md:border-t-0 sm:p-7"
          >
            <img
              src={feature.images[0]}
              alt={feature.name}
              fetchPriority="high"
              className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 ease-out motion-safe:group-hover:scale-[1.04]"
            />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-black/45 via-black/15 to-transparent" aria-hidden="true" />
            <div className="relative flex items-end justify-between gap-3 rounded-2xl border border-white/60 bg-white/95 p-4 shadow-lg backdrop-blur-md">
              <div className="min-w-0">
                {feature.brand?.name && (
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-store-primary">{feature.brand.name}</p>
                )}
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

      {/* Categories Grid */}
      <section aria-labelledby="categories-heading" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="store-kicker">Phân loại thiết bị</p>
            <h2 id="categories-heading" className="mt-1 text-2xl font-bold tracking-tight text-store-ink">
              Mua sắm theo danh mục
            </h2>
          </div>
          <Link href="/products" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-store-primary hover:underline underline-offset-4">
            Tất cả danh mục <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {displayCategories.length ? (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {displayCategories.map((category) => (
              <li key={category.id}>
                <Link
                  href={`/products?categoryId=${encodeURIComponent(category.id)}`}
                  className="group store-panel flex h-full items-center gap-3.5 p-3.5 transition-colors duration-150 hover:border-store-primary/45 hover:bg-store-secondary/45"
                >
                  {category.imageUrl ? (
                    <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-store-border bg-store-bg p-1">
                      <img
                        src={category.imageUrl}
                        alt=""
                        loading="lazy"
                        className="h-full w-full rounded object-cover transition-transform duration-200 motion-safe:group-hover:scale-105"
                      />
                    </div>
                  ) : (
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-lg bg-store-secondary text-store-primary">
                      <Box className="h-5 w-5" aria-hidden="true" />
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <span className="block break-words text-sm font-semibold leading-snug text-store-ink group-hover:text-store-primary">
                      {category.name}
                    </span>
                    {typeof category._count?.products === 'number' && (
                      <span className="mt-0.5 block text-xs tabular-nums text-store-muted">
                        {category._count.products} sản phẩm
                      </span>
                    )}
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-store-muted transition-transform group-hover:translate-x-0.5 group-hover:text-store-primary" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <StoreState
            title={categoriesRes.status === 'rejected' ? 'Chưa tải được danh mục' : 'Chưa có danh mục'}
            description={categoriesRes.status === 'rejected' ? 'Kết nối đến hệ thống danh mục đang tạm gián đoạn.' : undefined}
            error={categoriesRes.status === 'rejected'}
          />
        )}
      </section>

      {/* Best Sellers (Real DB Order Volume) */}
      {bestSellers.length > 0 && (
        <section className="space-y-5" aria-labelledby="bestsellers-heading">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="store-kicker">Được chọn nhiều</p>
              <h2 id="bestsellers-heading" className="mt-1 text-2xl font-bold tracking-tight text-store-ink">
                Sản phẩm bán chạy
              </h2>
            </div>
            <Link href="/products?sort=best_selling" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-store-primary hover:underline underline-offset-4">
              Xem tất cả <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
            {bestSellers.map((product) => <ProductCard key={product.id} product={product} />)}
          </div>
        </section>
      )}

      {/* Active Promotions / Discounts (Real Flash Sales & Discounted Catalog) */}
      {saleProducts.length > 0 && (
        <section className="space-y-5" aria-labelledby="promotions-heading">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="store-kicker">Khuyến mãi &amp; Flash Sale</p>
              <h2 id="promotions-heading" className="mt-1 text-2xl font-bold tracking-tight text-store-ink">
                Ưu đãi nổi bật
              </h2>
            </div>
            <Link href="/products?onSale=true" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-store-primary hover:underline underline-offset-4">
              Xem tất cả ưu đãi <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
            {saleProducts.map((product) => <ProductCard key={product.id} product={product} />)}
          </div>
        </section>
      )}

      {/* New Arrivals */}
      <section className="space-y-5" aria-labelledby="products-heading">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="store-kicker">Cập nhật mới nhất</p>
            <h2 id="products-heading" className="mt-1 text-2xl font-bold tracking-tight text-store-ink">
              Sản phẩm mới
            </h2>
          </div>
          <Link href="/products" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-store-primary hover:underline underline-offset-4">
            Xem tất cả <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {newestProducts.length ? (
          <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
            {newestProducts.map((product) => <ProductCard key={product.id} product={product} />)}
          </div>
        ) : (
          <StoreState
            title={newestRes.status === 'rejected' ? 'Chưa kết nối được danh mục sản phẩm' : 'Chưa có sản phẩm nổi bật'}
            description={newestRes.status === 'rejected' ? 'Vui lòng tải lại trang hoặc kiểm tra lại sau ít phút.' : undefined}
            error={newestRes.status === 'rejected'}
          >
            {newestRes.status === 'rejected' && <a href="/" className="store-button-secondary">Tải lại</a>}
          </StoreState>
        )}
      </section>

      {/* Store Services & Utilities Strip */}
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
