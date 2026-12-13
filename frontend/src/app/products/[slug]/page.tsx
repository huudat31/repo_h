import { cache } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import ProductCard, { type ProductCardProps } from '@/components/ProductCard';
import Product360Viewer from '@/components/product-detail/Product360Viewer';
import ReviewsSection, { type ReviewItem } from '@/components/product-detail/ReviewsSection';
import { StoreState } from '@/components/StoreState';
import Breadcrumb from '@/components/ui/Breadcrumb';
import { ApiError, fetchApi } from '@/lib/api';
import DetailActions, { type DetailProduct } from './DetailActions';

type Product = DetailProduct & {
  media360Urls?: string[];
  model3dUrl?: string | null;
  videoUrl?: string | null;
  reviews?: ReviewItem[];
  crossSells?: ProductCardProps['product'][];
  relatedProducts?: ProductCardProps['product'][];
};

const getProduct = cache((slug: string) => fetchApi<Product>(`/products/slug/${encodeURIComponent(slug)}`));

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  try {
    const product = await getProduct(params.slug);
    return {
      title: product.name,
      description: product.shortDescription || product.description || undefined,
      openGraph: { title: product.name, images: product.images?.[0] ? [{ url: product.images[0] }] : [] },
    };
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    return { title: 'Chi tiết sản phẩm', robots: { index: false, follow: true } };
  }
}

export default async function ProductDetailPage({ params }: { params: { slug: string } }) {
  let product: Product;
  try {
    product = await getProduct(params.slug);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    return (
      <div className="mx-auto max-w-xl px-4 py-12 sm:px-6">
        <StoreState title="Chưa tải được sản phẩm" description="Kết nối tới dữ liệu sản phẩm đang tạm gián đoạn. Vui lòng thử lại sau ít phút." error>
          <a href={`/products/${encodeURIComponent(params.slug)}`} className="store-button-primary">Tải lại</a>
        </StoreState>
      </div>
    );
  }

  const breadcrumbItems = [
    { label: 'Trang chủ', href: '/' },
    { label: 'Sản phẩm', href: '/products' },
    ...(product.categoryId && product.category
      ? [{ label: product.category.name, href: `/products?categoryId=${encodeURIComponent(product.categoryId)}` }]
      : []),
    { label: product.name },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-6 sm:px-6 md:py-10">
      <Breadcrumb items={breadcrumbItems} />

      <div className="grid items-start gap-8 lg:grid-cols-[1.05fr_1fr] lg:gap-12">
        <div className="lg:sticky lg:top-32">
          <Product360Viewer
            images={product.images ?? []}
            media360Urls={product.media360Urls ?? []}
            videoUrl={product.videoUrl}
            model3dUrl={product.model3dUrl}
            productName={product.name}
          />
        </div>
        <DetailActions product={product} />
      </div>

      <ReviewsSection productId={product.id} productSlug={product.slug} reviews={product.reviews ?? []} />

      {Boolean(product.crossSells?.length) && (
        <section className="space-y-4">
          <div>
            <p className="store-kicker">Gợi ý mua kèm</p>
            <h2 className="mt-1 text-xl font-bold tracking-tight text-store-ink sm:text-2xl">Phụ kiện phù hợp</h2>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
            {product.crossSells?.map((item) => <ProductCard key={item.id} product={item} />)}
          </div>
        </section>
      )}

      {Boolean(product.relatedProducts?.length) && (
        <section className="space-y-4">
          <div>
            <p className="store-kicker">Cùng danh mục</p>
            <h2 className="mt-1 text-xl font-bold tracking-tight text-store-ink sm:text-2xl">Sản phẩm liên quan</h2>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
            {product.relatedProducts?.map((item) => <ProductCard key={item.id} product={item} />)}
          </div>
        </section>
      )}
    </div>
  );
}
