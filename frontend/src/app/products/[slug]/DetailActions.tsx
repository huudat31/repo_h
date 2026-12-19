'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowUpRight, Eye, Minus, Plus, Scale, ShieldCheck, ShoppingBag } from 'lucide-react';
import FavoriteButton from '@/components/buyer/FavoriteButton';
import ProductSpecsTable from '@/components/ProductSpecsTable';
import type { ProductCardProps } from '@/components/ProductCard';
import StatusBadge from '@/components/ui/StatusBadge';
import { showToast } from '@/components/ui/ToastProvider';
import { addToCart, getCart, MAX_CART_QUANTITY } from '@/lib/cart-store';
import { addToCompare, getCompareList, removeFromCompare } from '@/lib/compare-store';
import { formatPrice } from '@/lib/formatters';
import { getStoredUser, isOperatorRole, operatorHomeFor, SESSION_EVENT, type SessionUser } from '@/lib/session';

export type DetailProduct = ProductCardProps['product'] & {
  sku: string;
  stock: number;
  shortDescription?: string | null;
  description?: string | null;
  warrantyMonths?: number | null;
  variants?: {
    id: string;
    name: string;
    sku: string;
    price: number;
    stock: number;
    flashPrice?: number | null;
    isFlashSaleActive?: boolean;
    flashAvailable?: number | null;
    specs?: Record<string, unknown> | null;
  }[];
};

export default function DetailActions({ product }: { product: DetailProduct }) {
  const router = useRouter();
  const variants = product.variants ?? [];
  const [variantId, setVariantId] = useState(() => variants.find((variant) => variant.stock > 0)?.id ?? variants[0]?.id);
  const [quantity, setQuantity] = useState(1);
  const [message, setMessage] = useState('');
  const [comparing, setComparing] = useState(false);
  const [operatorRole, setOperatorRole] = useState<SessionUser['role'] | null>(null);
  const variant = variants.find((item) => item.id === variantId);
  const basePrice = variant?.price ?? product.price;
  const selected = variant ?? product;
  const salePrice = selected.flashPrice;
  const onSale = Boolean(
    selected.isFlashSaleActive && salePrice != null && salePrice < basePrice && (selected.flashAvailable == null || quantity <= selected.flashAvailable),
  );
  const price = onSale ? salePrice! : basePrice;
  const comparePrice = onSale ? basePrice : variant ? null : product.originalPrice;
  const stock = variant?.stock ?? product.stock;
  const specs = { ...product.specs, ...variant?.specs };
  const isOperator = Boolean(operatorRole);
  const operatorHome = operatorHomeFor(operatorRole);

  useEffect(() => {
    const syncCompare = () => setComparing(getCompareList().some((item) => item.id === product.id));
    const syncRole = () => {
      const role = getStoredUser()?.role;
      setOperatorRole(isOperatorRole(role) ? role : null);
    };
    syncCompare();
    syncRole();
    window.addEventListener('compare_updated', syncCompare);
    window.addEventListener(SESSION_EVENT, syncRole);
    window.addEventListener('storage', syncRole);
    return () => {
      window.removeEventListener('compare_updated', syncCompare);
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
      image: product.images?.[0] ?? '',
      brandName: product.brand?.name,
      categoryId: product.categoryId ?? product.category?.id,
      specs,
    });
    if (!result.success) {
      if (result.message) showToast(result.message, 'error');
    } else {
      showToast('Đã thêm vào danh sách so sánh.', 'info');
    }
  }

  function add(checkout: boolean) {
    const id = variant?.id ?? product.id;
    const inCart = getCart().find((item) => item.id === id)?.quantity ?? 0;
    if (stock <= 0 || quantity + inCart > Math.min(stock, MAX_CART_QUANTITY)) {
      const limitMsg = `Giỏ hàng hiện có ${inCart}. Tối đa ${Math.min(stock, MAX_CART_QUANTITY)} sản phẩm cho mỗi đơn.`;
      setMessage(limitMsg);
      showToast(limitMsg, 'error');
      return;
    }
    addToCart({
      id,
      productId: product.id,
      variantId: variant?.id,
      name: variant ? `${product.name} · ${variant.name}` : product.name,
      slug: product.slug,
      price,
      image: product.images?.[0] || '',
      specs,
    }, quantity);
    if (checkout) {
      router.push('/checkout');
    } else {
      setMessage('Đã thêm vào giỏ hàng.');
      showToast('Đã thêm sản phẩm vào giỏ hàng.', 'success');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          {product.brand && <p className="store-kicker">{product.brand.name}</p>}
          <h1 className="mt-1.5 text-2xl font-bold leading-snug tracking-tight text-store-ink sm:text-3xl">{product.name}</h1>
          <p className="mt-2 text-xs text-store-muted">
            Mã sản phẩm: <span className="font-mono font-medium text-store-ink">{variant?.sku ?? product.sku}</span>
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            title={comparing ? 'Bỏ khỏi so sánh' : 'So sánh sản phẩm'}
            aria-label={comparing ? 'Bỏ khỏi danh sách so sánh' : 'Thêm vào danh sách so sánh'}
            aria-pressed={comparing}
            onClick={toggleCompare}
            className={`inline-flex h-11 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors duration-150 ${
              comparing
                ? 'border-store-primary bg-store-primary text-white'
                : 'border-store-border bg-white text-store-ink hover:border-store-primary/40 hover:bg-store-secondary/60 hover:text-store-primary'
            }`}
          >
            <Scale className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">{comparing ? 'Đang so sánh' : 'So sánh'}</span>
          </button>
          {!isOperator && <FavoriteButton productId={product.id} />}
        </div>
      </div>

      {(product.shortDescription || product.description) && (
        <p className="text-sm leading-relaxed text-store-muted">{product.shortDescription || product.description}</p>
      )}

      <div className="store-panel space-y-2.5 p-5">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <strong className="text-2xl font-bold tabular-nums text-store-ink sm:text-3xl">{formatPrice(price)}</strong>
          {comparePrice != null && comparePrice > price && (
            <span className="text-sm tabular-nums text-store-muted line-through">{formatPrice(comparePrice)}</span>
          )}
          {onSale && <StatusBadge tone="danger">Flash sale</StatusBadge>}
        </div>
        {comparePrice != null && comparePrice > price && (
          <p className="text-xs font-semibold tabular-nums text-store-sale">Tiết kiệm {formatPrice(comparePrice - price)}</p>
        )}
        <div role="status" className="pt-0.5">
          {stock > 0 ? (
            <StatusBadge tone={stock <= 5 ? 'warning' : 'success'}>
              {stock <= 5 ? `Sắp hết · còn ${stock} sản phẩm` : `Còn hàng · ${stock} sản phẩm`}
            </StatusBadge>
          ) : (
            <StatusBadge tone="neutral">Tạm hết hàng</StatusBadge>
          )}
        </div>
      </div>

      {variants.length > 0 && (
        <fieldset className="space-y-2.5">
          <legend className="text-sm font-semibold text-store-ink">Chọn phiên bản</legend>
          <div className="flex flex-wrap gap-2.5">
            {variants.map((option) => {
              const active = variantId === option.id;
              return (
                <label
                  key={option.id}
                  className={`flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border px-3.5 py-2 text-sm transition-colors duration-150 ${
                    active
                      ? 'border-store-primary bg-store-secondary font-semibold text-store-primary'
                      : 'border-store-border-strong bg-white text-store-ink hover:border-store-primary/40'
                  }`}
                >
                  <input
                    className="accent-store-primary"
                    type="radio"
                    name="variant"
                    checked={active}
                    onChange={() => {
                      setVariantId(option.id);
                      setQuantity(1);
                      setMessage('');
                    }}
                  />
                  <span>
                    {option.name}
                    {option.stock === 0 && <span className="block text-xs font-normal text-store-muted">Tạm hết hàng</span>}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
      )}

      {isOperator && operatorHome ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-3.5 text-sm text-slate-800">
          <div className="flex items-start gap-2.5">
            <Eye className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" aria-hidden="true" />
            <p className="leading-relaxed">
              <strong>Chế độ xem trước ({operatorRole === 'ADMIN' ? 'Quản trị viên' : 'Nhân viên'})</strong>
              <span className="block text-xs text-slate-600">
                Nút thêm giỏ hàng và đặt mua chỉ hiển thị với khách hàng.
              </span>
            </p>
          </div>
          <Link
            href={operatorHome}
            className="inline-flex h-9 items-center gap-1 rounded-lg bg-indigo-600 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-indigo-700"
          >
            {operatorRole === 'ADMIN' ? 'Về trang quản trị' : 'Về trang vận hành'}
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-4">
            <label htmlFor="product-quantity" className="text-sm font-medium text-store-ink">Số lượng</label>
            <div className="inline-flex items-center overflow-hidden rounded-lg border border-store-border-strong bg-white">
              <button
                type="button"
                className="grid h-11 w-11 place-items-center text-store-ink transition-colors hover:bg-store-subtle disabled:opacity-45"
                aria-label="Giảm số lượng"
                disabled={quantity <= 1 || stock === 0}
                onClick={() => setQuantity(quantity - 1)}
              >
                <Minus className="h-4 w-4" aria-hidden="true" />
              </button>
              <output id="product-quantity" className="min-w-10 text-center text-sm font-semibold tabular-nums text-store-ink">
                {quantity}
              </output>
              <button
                type="button"
                className="grid h-11 w-11 place-items-center text-store-ink transition-colors hover:bg-store-subtle disabled:opacity-45"
                aria-label="Tăng số lượng"
                disabled={quantity >= Math.min(stock, MAX_CART_QUANTITY)}
                onClick={() => setQuantity(quantity + 1)}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <button type="button" className="store-button-primary" disabled={stock <= 0} onClick={() => add(false)}>
              <ShoppingBag className="h-4 w-4" aria-hidden="true" /> Thêm vào giỏ
            </button>
            <button type="button" className="store-button-secondary" disabled={stock <= 0} onClick={() => add(true)}>
              Mua ngay
            </button>
          </div>
        </>
      )}

      {message && (
        <p role="status" className="rounded-lg border border-store-primary/20 bg-store-secondary/60 px-3.5 py-2.5 text-sm font-medium text-store-ink">
          {message}
        </p>
      )}

      <div className="store-panel-subtle flex items-center gap-3 px-4 py-3 text-sm text-store-ink">
        <ShieldCheck className="h-5 w-5 shrink-0 text-store-primary" aria-hidden="true" />
        <p>
          <strong>Bảo hành điện tử</strong> ·{' '}
          <span className="text-store-muted">
            {product.warrantyMonths != null ? `${product.warrantyMonths} tháng chính hãng` : 'Theo thông tin đơn hàng'}
          </span>
        </p>
      </div>

      {product.description && product.shortDescription && product.description !== product.shortDescription && (
        <div className="space-y-1.5 border-t border-store-border pt-5">
          <h2 className="text-base font-semibold text-store-ink">Mô tả sản phẩm</h2>
          <p className="text-sm leading-relaxed text-store-muted">{product.description}</p>
        </div>
      )}

      {typeof specs.huong_dan_su_dung === 'string' && specs.huong_dan_su_dung.trim() && (
        <div className="store-panel-subtle space-y-1.5 p-4">
          <h2 className="text-sm font-semibold text-store-ink">Hướng dẫn sử dụng &amp; bảo quản</h2>
          <p className="text-sm leading-relaxed text-store-muted">{specs.huong_dan_su_dung}</p>
        </div>
      )}

      <ProductSpecsTable specs={specs} />
    </div>
  );
}
