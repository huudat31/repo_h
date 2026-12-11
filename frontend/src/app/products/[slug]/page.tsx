import { cache } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import ProductCard, { type ProductCardProps } from '@/components/ProductCard';
import Product360Viewer from '@/components/product-detail/Product360Viewer';
import ReviewsSection, { type ReviewItem } from '@/components/product-detail/ReviewsSection';
import { ApiError, fetchApi } from '@/lib/api';
import DetailActions, { type DetailProduct } from './DetailActions';

type Product = DetailProduct & {
  media360Urls?: string[];
  model3dUrl?: string | null;
  videoUrl?: string | null;
  reviews?: ReviewItem[];
  crossSells?: ProductCardProps['product'][];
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
      <div className="mx-auto max-w-xl space-y-3 px-4 py-12">
        <h1 className="text-2xl font-bold">Chưa tải được sản phẩm</h1>
        <p role="alert" className="text-sm text-slate-700">Vui lòng thử lại sau ít phút.</p>
        <a href={`/products/${encodeURIComponent(params.slug)}`} className="font-medium text-blue-700 underline">Tải lại</a>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-6 md:py-8">
      <nav aria-label="Đường dẫn" className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-600">
        <Link href="/" className="hover:underline">Trang chủ</Link><span aria-hidden="true">/</span>
        <Link href="/products" className="hover:underline">Sản phẩm</Link>
        {product.categoryId && product.category && <><span aria-hidden="true">/</span><Link href={`/products?categoryId=${encodeURIComponent(product.categoryId)}`} className="hover:underline">{product.category.name}</Link></>}
      </nav>
      <div className="grid items-start gap-7 lg:grid-cols-2 lg:gap-10">
        <Product360Viewer images={product.images ?? []} media360Urls={product.media360Urls ?? []} videoUrl={product.videoUrl} model3dUrl={product.model3dUrl} productName={product.name} />
        <DetailActions product={product} />
      </div>
      <ReviewsSection productId={product.id} productSlug={product.slug} reviews={product.reviews ?? []} />
      {Boolean(product.crossSells?.length) && (
        <section className="space-y-4">
          <h2 className="text-xl font-bold">Phụ kiện phù hợp</h2>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {product.crossSells?.map((item) => <ProductCard key={item.id} product={item} />)}
          </div>
        </section>
      )}
    </div>
  );
}
