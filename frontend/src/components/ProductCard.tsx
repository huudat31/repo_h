'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, ImageOff, Scale, ShoppingBag, Star, Zap } from 'lucide-react';
import FavoriteButton from './buyer/FavoriteButton';
import { showToast } from './ui/ToastProvider';
import { addToCart, getCart } from '@/lib/cart-store';
import { formatPrice } from '@/lib/formatters';
import { addToCompare, getCompareList, removeFromCompare } from '@/lib/compare-store';
import { getStoredUser, isOperatorRole, SESSION_EVENT } from '@/lib/session';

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
  const [imageFailed, setImageFailed] = useState(false);
  const [isOperator, setIsOperator] = useState(false);
  const image = product.images?.[0];
  const isFlashSale = Boolean(product.flashPrice != null && product.flashPrice < product.price && product.isFlashSaleActive);
  const price = isFlashSale ? product.flashPrice! : product.price;
  const previousPrice = isFlashSale ? product.price : product.originalPrice;
  const discountPercent =
    previousPrice != null && previousPrice > price
      ? Math.max(1, Math.round(((previousPrice - price) / previousPrice) * 100))
      : 0;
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
    function syncRole() {
      setIsOperator(isOperatorRole(getStoredUser()?.role));
    }
    update();
    syncRole();
    window.addEventListener('compare_updated', update);
    window.addEventListener(SESSION_EVENT, syncRole);
    window.addEventListener('storage', syncRole);
    return () => {
      window.removeEventListener('compare_updated', update);
      window.removeEventListener(SESSION_EVENT, syncRole);
      window.removeEventListener('storage', syncRole);
    };
  }, [product.id]);

  function toggleCompare() {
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
    addToCart({
      id: product.id,
      name: product.name,
      slug: product.slug,
      price,
      image: image ?? '',
      specs: product.specs ?? undefined,
    });
    showToast(`Đã thêm “${product.name}” vào giỏ hàng.`, 'success');
  }

  return (
    <article className="group flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-store-border/90 bg-white transition-all duration-200 hover:-translate-y-0.5 hover:border-store-border-strong hover:shadow-[0_14px_30px_-12px_rgba(24,37,32,0.14)]">
      {/* Full-bleed image container with subtle floating badges & quick icons */}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#f3f4f1]">
        <Link
          href={`/products/${product.slug}`}
          tabIndex={-1}
          aria-hidden="true"
          className="block h-full w-full"
        >
          {image && !imageFailed ? (
            <img
              src={image}
              alt=""
              loading="lazy"
              onError={() => setImageFailed(true)}
              className="h-full w-full object-cover transition-transform duration-500 ease-out motion-safe:group-hover:scale-[1.05]"
            />
          ) : (
            <div className="grid h-full w-full place-items-center text-store-muted/45">
              <ImageOff className="h-7 w-7" />
            </div>
          )}
        </Link>

        {/* Top-left discount / status pills */}
        <div className="pointer-events-none absolute left-2.5 top-2.5 flex flex-wrap items-center gap-1.5">
          {discountPercent > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-store-sale px-2.5 py-0.5 text-[11px] font-bold tracking-tight text-white shadow-sm">
              {isFlashSale && <Zap className="h-3 w-3 fill-current" aria-hidden="true" />}
              -{discountPercent}%
            </span>
          )}
          {stock === 0 && (
            <span className="rounded-full bg-store-ink/85 px-2.5 py-0.5 text-[11px] font-medium text-white backdrop-blur-sm">
              Hết hàng
            </span>
          )}
        </div>

        {/* Top-right floating quick action pills (Favorite + Compare) */}
        <div className="absolute right-2.5 top-2.5 flex flex-col gap-1.5">
          {!isOperator && <FavoriteButton productId={product.id} compact />}
          <button
            type="button"
            title={comparing ? 'Bỏ so sánh' : 'So sánh sản phẩm'}
            aria-label={comparing ? 'Bỏ khỏi danh sách so sánh' : 'Thêm vào danh sách so sánh'}
            aria-pressed={comparing}
            onClick={toggleCompare}
            className={`grid h-8 w-8 shrink-0 place-items-center rounded-full border backdrop-blur-md transition-all duration-150 ${
              comparing
                ? 'border-store-primary/30 bg-store-primary text-white shadow-sm'
                : 'border-black/10 bg-white/90 text-store-ink/80 shadow-sm hover:scale-105 hover:bg-white hover:text-store-primary'
            }`}
          >
            <Scale className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Card body */}
      <div className="flex flex-1 flex-col p-3.5 sm:p-4">
        <div className="flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-store-muted">
          <span className="truncate">{product.brand?.name ?? product.category?.name ?? 'Chính hãng'}</span>
          {product.avgRating != null && product.reviewCount ? (
            <span className="inline-flex shrink-0 items-center gap-0.5 text-store-ink normal-case tracking-normal">
              <Star className="h-3 w-3 fill-[#D49B55] text-[#D49B55]" aria-hidden="true" />
              <span className="tabular-nums font-semibold">{product.avgRating}</span>
            </span>
          ) : null}
        </div>

        <h3 className="mt-1.5 min-h-[2.5rem] text-[13.5px] font-semibold leading-[1.35] text-store-ink sm:text-[14.5px]">
          <Link className="line-clamp-2 transition-colors hover:text-store-primary" href={`/products/${product.slug}`}>
            {product.name}
          </Link>
        </h3>

        <p className="mt-1 min-h-[1rem] line-clamp-1 text-xs text-store-muted">
          {specs.length > 0 ? Array.from(new Set(specs)).join(' · ') : product.category?.name ?? ''}
        </p>

        {/* Price + Single clean CTA row */}
        <div className="mt-auto pt-3.5">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <strong className="whitespace-nowrap text-[16px] font-bold tracking-tight tabular-nums text-store-ink sm:text-[17px]">
              {formatPrice(price)}
            </strong>
            {previousPrice != null && previousPrice > price && (
              <span className="whitespace-nowrap text-xs tabular-nums text-store-muted/80 line-through">
                {formatPrice(previousPrice)}
              </span>
            )}
          </div>
          {stock != null && stock > 0 && stock <= 5 && (
            <p className="mt-0.5 text-[11.5px] font-medium text-amber-700">Chỉ còn {stock} sản phẩm</p>
          )}

          <div className="mt-3">
            {isOperator ? (
              <Link
                href={`/products/${product.slug}`}
                className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-store-border-strong bg-white text-xs font-semibold text-store-ink transition-all duration-150 hover:border-store-ink hover:bg-store-ink hover:text-white"
              >
                <span>Xem chi tiết</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            ) : stock === 0 ? (
              <Link
                href={`/products/${product.slug}`}
                className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-store-border bg-store-surface text-xs font-semibold text-store-muted transition-colors hover:border-store-border-strong hover:text-store-ink"
              >
                Xem chi tiết
              </Link>
            ) : product.hasVariants === false ? (
              <button
                type="button"
                onClick={quickAdd}
                className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-store-primary/20 bg-store-secondary/65 text-xs font-semibold text-store-primary transition-all duration-150 hover:border-store-primary hover:bg-store-primary hover:text-white"
              >
                <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
                Thêm vào giỏ
              </button>
            ) : (
              <Link
                href={`/products/${product.slug}`}
                className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-store-border-strong bg-white text-xs font-semibold text-store-ink transition-all duration-150 hover:border-store-ink hover:bg-store-ink hover:text-white"
              >
                <span>{product.hasVariants ? 'Chọn phiên bản' : 'Xem chi tiết'}</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
