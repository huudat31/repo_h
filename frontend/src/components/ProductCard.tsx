'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ImageOff, Scale, Star } from 'lucide-react';
import { addToCart, getCart } from '@/lib/cart-store';
import { formatPrice } from '@/lib/formatters';
import { addToCompare, getCompareList, removeFromCompare } from '@/lib/compare-store';
import FavoriteButton from './buyer/FavoriteButton';

export interface ProductCardProps {
  product: {
    id: string;
    name: string;
    slug: string;
    price: number;
    originalPrice?: number | null;
    flashPrice?: number | null;
    flashSaleEndsAt?: string | null;
    isFlashSaleActive?: boolean;
    flashAvailable?: number | null;
    images: string[];
    categoryId?: string;
    category?: { name: string; id?: string; slug?: string } | null;
    brand?: { name: string; slug: string } | null;
    specs?: Record<string, unknown> | null;
    avgRating?: number | null;
    reviewCount?: number;
    stock?: number;
    availableStock?: number;
    hasVariants?: boolean;
  };
}

export default function ProductCard({ product }: ProductCardProps) {
  const [comparing, setComparing] = useState(false);
  const [compareError, setCompareError] = useState('');
  const [cartMessage, setCartMessage] = useState('');
  const [imageFailed, setImageFailed] = useState(false);
  const image = product.images?.[0];
  const discounted = Boolean(product.flashPrice != null && product.flashPrice < product.price && product.isFlashSaleActive);
  const price = discounted ? product.flashPrice! : product.price;
  const previousPrice = discounted ? product.price : product.originalPrice;
  const stock = product.availableStock ?? product.stock;
  const specs = [
    product.specs?.dung_tich,
    product.specs?.cong_suat,
    product.specs?.cong_suat_w,
  ].filter((spec): spec is string | number => typeof spec === 'string' || typeof spec === 'number');

  useEffect(() => {
    function update() {
      setComparing(getCompareList().some((item) => item.id === product.id));
    }
    update();
    window.addEventListener('compare_updated', update);
    return () => window.removeEventListener('compare_updated', update);
  }, [product.id]);

  function toggleCompare() {
    setCompareError('');
    if (comparing) {
      removeFromCompare(product.id);
      return;
    }
    const result = addToCompare({
      id: product.id,
      name: product.name,
      slug: product.slug,
      price,
      image: image ?? '',
      brandName: product.brand?.name,
      categoryId: product.categoryId ?? product.category?.id,
      specs: product.specs ?? undefined,
    });
    if (!result.success) setCompareError(result.message ?? '');
  }

  function quickAdd() {
    const quantity = getCart().find((item) => item.id === product.id)?.quantity ?? 0;
    if (quantity >= Math.min(stock ?? 100, 100)) {
      setCartMessage('Giỏ đã đạt số lượng có thể đặt.');
      return;
    }
    addToCart({ id: product.id, name: product.name, slug: product.slug, price, image: image ?? '', specs: product.specs ?? undefined });
    setCartMessage('Đã thêm vào giỏ.');
  }

  return (
    <article className="flex h-full min-w-0 flex-col overflow-hidden store-panel transition hover:border-blue-300 hover:shadow-sm">
      <Link className="grid aspect-[5/4] place-items-center overflow-hidden bg-slate-100" href={`/products/${product.slug}`} tabIndex={-1} aria-hidden="true" aria-label={product.name}>
        {image && !imageFailed ? <img src={image} alt="" loading="lazy" onError={() => setImageFailed(true)} className="h-full w-full object-contain mix-blend-multiply" /> : <ImageOff className="h-6 w-6 text-slate-400" />}
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-3 sm:p-4">
        <p className="flex flex-wrap items-center gap-x-2 text-xs font-medium text-slate-600">
          {product.brand?.name}{product.avgRating != null && product.reviewCount ? <span className="inline-flex items-center gap-1"><Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" aria-hidden="true" /> {product.avgRating} ({product.reviewCount})</span> : null}
        </p>
        <h3 className="text-sm font-semibold leading-5 text-slate-900"><Link className="line-clamp-2 hover:text-blue-800" href={`/products/${product.slug}`}>{product.name}</Link></h3>
        {specs.length > 0 && <p className="line-clamp-1 text-xs text-slate-600">{Array.from(new Set(specs)).join(' · ')}</p>}
        <div className="mt-auto flex flex-wrap items-baseline gap-x-2 pt-1">
          <strong className="whitespace-nowrap text-base tabular-nums text-store-sale">{formatPrice(price)}</strong>
          {previousPrice != null && previousPrice > price && <span className="whitespace-nowrap text-xs text-slate-500 line-through">{formatPrice(previousPrice)}</span>}
          {previousPrice != null && previousPrice > price && <span className="text-xs font-medium text-store-sale">Tiết kiệm {formatPrice(previousPrice - price)}</span>}
        </div>
        {stock === 0 && <p className="text-xs font-medium text-slate-600">Tạm hết hàng</p>}
        {stock !== 0 && (
          product.hasVariants === false ? (
            <button type="button" onClick={quickAdd} className="mt-1 inline-flex min-h-10 items-center justify-center rounded-lg bg-blue-50 px-2 py-2 text-xs font-semibold text-blue-800 hover:bg-blue-100">Thêm vào giỏ</button>
          ) : (
            <Link href={`/products/${product.slug}`} className="mt-1 inline-flex min-h-10 items-center justify-center rounded-lg bg-blue-50 px-2 py-2 text-xs font-semibold text-blue-800 hover:bg-blue-100">
              {product.hasVariants ? 'Chọn phiên bản' : 'Xem chi tiết'}
            </Link>
          )
        )}
        {cartMessage && <p role="status" className="text-xs text-slate-700">{cartMessage}</p>}
        <div className="flex justify-between gap-1 pt-2">
          <button type="button" aria-label={comparing ? 'Bỏ khỏi danh sách so sánh' : 'Thêm vào danh sách so sánh'} aria-pressed={comparing} onClick={toggleCompare} className={`inline-flex min-h-11 items-center gap-1 rounded-lg border px-2 text-xs font-semibold ${comparing ? 'border-blue-300 bg-blue-50 text-blue-800' : 'border-slate-200 text-slate-700 hover:border-blue-300 hover:text-blue-800'}`}>
            <Scale className="h-4 w-4" aria-hidden="true" /> <span>So sánh</span>
          </button>
          <FavoriteButton productId={product.id} />
        </div>
        {compareError && <p role="status" className="text-xs text-red-700">{compareError}</p>}
      </div>
    </article>
  );
}
