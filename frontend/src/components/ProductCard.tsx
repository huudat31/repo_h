'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ImageOff, Scale, ShoppingBag, Star } from 'lucide-react';
import FavoriteButton from './buyer/FavoriteButton';
import { showToast } from './ui/ToastProvider';
import { addToCart, getCart } from '@/lib/cart-store';
import { formatPrice } from '@/lib/formatters';
import { addToCompare, getCompareList, removeFromCompare } from '@/lib/compare-store';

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
      showToast('Đã bỏ sản phẩm khỏi danh sách so sánh.', 'info');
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
    if (!result.success) {
      setCompareError(result.message ?? '');
      if (result.message) showToast(result.message, 'error');
    } else {
      showToast('Đã thêm vào danh sách so sánh.', 'info');
    }
  }

  function quickAdd() {
    const quantity = getCart().find((item) => item.id === product.id)?.quantity ?? 0;
    if (quantity >= Math.min(stock ?? 100, 100)) {
      showToast('Giỏ hàng đã đạt số lượng tối đa có thể đặt.', 'error');
      return;
    }
    addToCart({ id: product.id, name: product.name, slug: product.slug, price, image: image ?? '', specs: product.specs ?? undefined });
    showToast(`Đã thêm “${product.name}” vào giỏ hàng.`, 'success');
  }

  return (
    <article className="group flex h-full min-w-0 flex-col overflow-hidden store-panel transition-colors duration-150 hover:border-store-primary/40">
      <Link
        className="relative grid aspect-[5/4] place-items-center overflow-hidden bg-store-subtle p-3"
        href={`/products/${product.slug}`}
        tabIndex={-1}
        aria-hidden="true"
        aria-label={product.name}
      >
        {image && !imageFailed ? (
          <img
            src={image}
            alt=""
            loading="lazy"
            onError={() => setImageFailed(true)}
            className="h-full w-full object-contain mix-blend-multiply transition-transform duration-200 motion-safe:group-hover:scale-[1.03]"
          />
        ) : (
          <ImageOff className="h-6 w-6 text-store-muted/50" />
        )}
        {discounted && (
          <span className="absolute left-2.5 top-2.5 rounded-md bg-store-sale px-2 py-0.5 text-[11px] font-semibold text-white">
            Ưu đãi
          </span>
        )}
        {stock === 0 && (
          <span className="absolute right-2.5 top-2.5 rounded-md bg-store-ink/80 px-2 py-0.5 text-[11px] font-medium text-white">
            Tạm hết
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col gap-2 p-3.5 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs font-medium text-store-muted">
          <span>{product.brand?.name ?? product.category?.name ?? 'Chính hãng'}</span>
          {product.avgRating != null && product.reviewCount ? (
            <span className="inline-flex items-center gap-1 text-store-ink">
              <Star className="h-3.5 w-3.5 fill-[#D49B55] text-[#D49B55]" aria-hidden="true" />
              <span className="tabular-nums">{product.avgRating}</span>
              <span className="text-store-muted">({product.reviewCount})</span>
            </span>
          ) : null}
        </div>

        <h3 className="text-sm font-semibold leading-snug text-store-ink">
          <Link className="line-clamp-2 transition-colors hover:text-store-primary" href={`/products/${product.slug}`}>
            {product.name}
          </Link>
        </h3>

        {specs.length > 0 && (
          <p className="line-clamp-1 text-xs text-store-muted">{Array.from(new Set(specs)).join(' · ')}</p>
        )}

        <div className="mt-auto space-y-0.5 pt-2">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <strong className="whitespace-nowrap text-base font-bold tabular-nums text-store-ink">{formatPrice(price)}</strong>
            {previousPrice != null && previousPrice > price && (
              <span className="whitespace-nowrap text-xs tabular-nums text-store-muted line-through">{formatPrice(previousPrice)}</span>
            )}
          </div>
          {previousPrice != null && previousPrice > price && (
            <p className="text-xs font-medium tabular-nums text-store-sale">Tiết kiệm {formatPrice(previousPrice - price)}</p>
          )}
          {stock != null && stock > 0 && stock <= 5 && (
            <p className="text-xs font-medium text-store-warning">Còn {stock} sản phẩm</p>
          )}
        </div>

        <div className="space-y-2 pt-2">
          {stock === 0 ? (
            <Link href={`/products/${product.slug}`} className="store-button-secondary min-h-10 w-full py-2 text-xs">
              Xem chi tiết
            </Link>
          ) : product.hasVariants === false ? (
            <button
              type="button"
              onClick={quickAdd}
              className="store-button-soft min-h-10 w-full py-2 text-xs"
            >
              <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" /> Thêm vào giỏ
            </button>
          ) : (
            <Link href={`/products/${product.slug}`} className="store-button-soft min-h-10 w-full py-2 text-xs">
              {product.hasVariants ? 'Chọn phiên bản' : 'Xem chi tiết'}
            </Link>
          )}

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              aria-label={comparing ? 'Bỏ khỏi danh sách so sánh' : 'Thêm vào danh sách so sánh'}
              aria-pressed={comparing}
              onClick={toggleCompare}
              className={`inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors duration-150 ${
                comparing
                  ? 'border-store-primary/40 bg-store-secondary text-store-primary'
                  : 'border-store-border bg-white text-store-muted hover:border-store-primary/35 hover:text-store-primary'
              }`}
            >
              <Scale className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{comparing ? 'Đang so sánh' : 'So sánh'}</span>
            </button>
            <FavoriteButton productId={product.id} />
          </div>
          {compareError && <p role="status" className="text-xs text-store-error">{compareError}</p>}
        </div>
      </div>
    </article>
  );
}
