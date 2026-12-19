'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { StoreSkeleton } from '@/components/StoreState';
import OperatorPreviewNotice from '@/components/OperatorPreviewNotice';
import Breadcrumb from '@/components/ui/Breadcrumb';
import { showToast } from '@/components/ui/ToastProvider';
import type { DetailProduct } from '@/app/products/[slug]/DetailActions';
import { ApiError, fetchApi } from '@/lib/api';
import { getCart, MAX_CART_QUANTITY, removeFromCart, updateQuantity, type CartItem } from '@/lib/cart-store';
import { formatPrice } from '@/lib/formatters';
import { getStoredUser, isOperatorRole, SESSION_EVENT, type SessionUser } from '@/lib/session';

type CatalogItem = { product: DetailProduct } | { unavailable: true } | { retry: true };

function currentLine(item: CartItem, record?: CatalogItem) {
  if (!record || !('product' in record)) {
    return { price: item.price, stock: null, missing: !!record && 'unavailable' in record };
  }
  const product = record.product;
  const variant = product.variants?.find((option) => item.variantId === option.id);
  if (product.id !== (item.productId ?? item.id) || (item.variantId ? !variant : product.variants?.length)) {
    return { price: item.price, stock: null, missing: true };
  }
  const chosen = variant ?? product;
  const saleCoversQuantity = chosen.flashAvailable == null || item.quantity <= chosen.flashAvailable;
  return {
    price: chosen.isFlashSaleActive && saleCoversQuantity && chosen.flashPrice != null ? chosen.flashPrice : chosen.price,
    stock: chosen.stock,
    missing: false,
  };
}

export default function CartPage() {
  const [cart, setCart] = useState<CartItem[] | null>(null);
  const [catalog, setCatalog] = useState<{ key: string; records: Record<string, CatalogItem> }>();
  const [revision, setRevision] = useState(0);
  const [operatorRole, setOperatorRole] = useState<SessionUser['role'] | null>(null);
  const listingKey = JSON.stringify(Array.from(new Set((cart ?? []).map(({ slug }) => slug))).sort());

  useEffect(() => {
    const sync = () => {
      setCart(getCart());
      const role = getStoredUser()?.role;
      setOperatorRole(isOperatorRole(role) ? role : null);
    };
    sync();
    window.addEventListener('cart_updated', sync);
    window.addEventListener(SESSION_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('cart_updated', sync);
      window.removeEventListener(SESSION_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  useEffect(() => {
    const slugs: string[] = JSON.parse(listingKey);
    if (!slugs.length) return;
    const controller = new AbortController();
    Promise.all(slugs.map(async (slug): Promise<[string, CatalogItem]> => {
      try {
        return [slug, { product: await fetchApi<DetailProduct>(`/products/slug/${encodeURIComponent(slug)}`, { signal: controller.signal }) }];
      } catch (error) {
        return [slug, error instanceof ApiError && error.status === 404 ? { unavailable: true } : { retry: true }];
      }
    })).then((entries) => {
      if (!controller.signal.aborted) setCatalog({ key: listingKey, records: Object.fromEntries(entries) });
    });
    return () => controller.abort();
  }, [listingKey, revision]);

  if (operatorRole) {
    return (
      <OperatorPreviewNotice
        role={operatorRole}
        pageTitle="Giỏ hàng chỉ dành cho khách hàng"
        description="Tài khoản quản trị và nhân viên chỉ xem trước danh mục sản phẩm, không sử dụng giỏ hàng hay đặt đơn. Đăng xuất hoặc mở tab ẩn danh để trải nghiệm luồng mua hàng."
      />
    );
  }

  if (!cart) return <StoreSkeleton label="Đang tải giỏ hàng…" />;

  if (!cart.length) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 sm:px-6 sm:py-24">
        <div className="store-panel flex flex-col items-center space-y-4 p-8 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-store-secondary text-store-primary">
            <ShoppingBag className="h-7 w-7" aria-hidden="true" />
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-store-ink">Giỏ hàng của bạn đang trống</h1>
          <p className="text-sm text-store-muted">Hãy chọn thiết bị phù hợp từ danh mục để bắt đầu đặt hàng.</p>
          <Link href="/products" className="store-button-primary">
            Khám phá sản phẩm <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    );
  }

  const records = catalog?.key === listingKey ? catalog.records : undefined;
  const lines = cart.map((item) => ({ ...item, ...currentLine(item, records?.[item.slug]) }));
  const waiting = !records;
  const failed = !!records && Object.values(records).some((record) => 'retry' in record);
  const invalid = lines.some((item) => item.missing || (item.stock != null && item.quantity > item.stock));
  const total = lines.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const units = lines.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="mx-auto max-w-[1400px] space-y-6 px-4 py-6 sm:px-6 sm:py-10">
      <div className="space-y-2">
        <Breadcrumb items={[{ label: 'Trang chủ', href: '/' }, { label: 'Giỏ hàng' }]} />
        <h1 className="text-2xl font-bold tracking-tight text-store-ink sm:text-3xl">Giỏ hàng</h1>
      </div>

      {waiting && (
        <p className="text-sm text-store-muted" role="status">Đang kiểm tra giá và tồn kho mới nhất…</p>
      )}
      {failed && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900" role="status">
          Chưa xác minh được giá và tồn kho của một số sản phẩm.{' '}
          <button type="button" className="font-semibold text-store-primary underline" onClick={() => setRevision((value) => value + 1)}>
            Thử lại
          </button>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_23rem]">
        <ul className="space-y-3">
          {lines.map((item) => (
            <li key={item.id} className="store-panel flex flex-wrap items-center justify-between gap-4 p-4 sm:p-5">
              <div className="flex min-w-0 flex-[1_1_16rem] items-center gap-4">
                {item.image && (
                  <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-store-border/80 bg-[#f3f4f1]">
                    <img src={item.image} alt="" loading="lazy" className="h-full w-full object-cover" />
                  </div>
                )}
                <div className="min-w-0 space-y-1">
                  {item.missing ? (
                    <span className="block break-words text-sm font-semibold text-store-ink">{item.name}</span>
                  ) : (
                    <Link href={`/products/${encodeURIComponent(item.slug)}`} className="block break-words text-sm font-semibold text-store-ink transition-colors hover:text-store-primary hover:underline">
                      {item.name}
                    </Link>
                  )}
                  <p className="text-sm font-semibold tabular-nums text-store-ink">{formatPrice(item.price)}</p>
                  <p className="text-xs tabular-nums text-store-muted">
                    Thành tiền: <strong className="text-store-ink">{formatPrice(item.price * item.quantity)}</strong>
                  </p>
                  {(item.missing || (item.stock != null && item.quantity > item.stock)) && (
                    <p className="text-xs font-medium text-store-error">
                      {item.missing ? 'Sản phẩm hoặc phiên bản không còn bán.' : item.stock === 0 ? 'Sản phẩm đã hết hàng.' : `Chỉ còn ${item.stock} sản phẩm.`}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center overflow-hidden rounded-lg border border-store-border-strong bg-white">
                  <button
                    type="button"
                    aria-label={`Giảm số lượng ${item.name}`}
                    disabled={item.quantity <= 1}
                    onClick={() => updateQuantity(item.id, item.quantity - 1)}
                    className="grid h-11 w-11 place-items-center text-store-ink hover:bg-store-subtle disabled:opacity-45"
                  >
                    <Minus className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <output className="min-w-9 text-center text-sm font-semibold tabular-nums text-store-ink">{item.quantity}</output>
                  <button
                    type="button"
                    aria-label={`Tăng số lượng ${item.name}`}
                    disabled={item.missing || item.quantity >= Math.min(item.stock ?? MAX_CART_QUANTITY, MAX_CART_QUANTITY)}
                    onClick={() => updateQuantity(item.id, item.quantity + 1)}
                    className="grid h-11 w-11 place-items-center text-store-ink hover:bg-store-subtle disabled:opacity-45"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
                <button
                  type="button"
                  aria-label={`Xóa ${item.name} khỏi giỏ hàng`}
                  onClick={() => {
                    removeFromCart(item.id);
                    showToast('Đã xóa sản phẩm khỏi giỏ hàng.', 'info');
                  }}
                  className="grid h-11 w-11 place-items-center rounded-lg text-store-muted transition-colors hover:bg-red-50 hover:text-store-error"
                >
                  <Trash2 className="h-[18px] w-[18px]" aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>

        <section className="store-panel h-fit space-y-4 p-5 sm:p-6 lg:sticky lg:top-32">
          <h2 className="text-base font-semibold text-store-ink">Tóm tắt đơn hàng</h2>
          <div className="space-y-2 border-y border-store-border py-4 text-sm">
            <p className="flex justify-between gap-3">
              <span className="text-store-muted">Tạm tính ({units} món)</span>
              <strong className="text-base font-bold tabular-nums text-store-ink">{formatPrice(total)}</strong>
            </p>
            <p className="text-xs leading-relaxed text-store-muted">Giá cuối cùng, giảm giá và phí giao hàng được xác nhận ở bước thanh toán.</p>
          </div>
          {invalid ? (
            <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-store-error">
              Điều chỉnh số lượng hoặc bỏ mục không còn hàng để tiếp tục.
            </p>
          ) : waiting ? (
            <button type="button" disabled className="store-button-primary w-full cursor-not-allowed opacity-65">
              Đang kiểm tra tồn kho…
            </button>
          ) : (
            <Link href="/checkout" className="store-button-primary w-full">
              Tiếp tục thanh toán <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          )}
          <Link href="/products" className="store-button-secondary w-full">Tiếp tục mua sắm</Link>
        </section>
      </div>
    </div>
  );
}
