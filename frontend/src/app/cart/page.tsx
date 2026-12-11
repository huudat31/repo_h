'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { StoreSkeleton } from '@/components/StoreState';
import type { DetailProduct } from '@/app/products/[slug]/DetailActions';
import { ApiError, fetchApi } from '@/lib/api';
import { getCart, MAX_CART_QUANTITY, removeFromCart, updateQuantity, type CartItem } from '@/lib/cart-store';
import { formatPrice } from '@/lib/formatters';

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
  const listingKey = JSON.stringify(Array.from(new Set((cart ?? []).map(({ slug }) => slug))).sort());

  useEffect(() => {
    const sync = () => setCart(getCart());
    sync();
    window.addEventListener('cart_updated', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('cart_updated', sync);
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

  if (!cart) return <StoreSkeleton label="Đang tải giỏ hàng…" />;
  if (!cart.length) {
    return (
      <div className="mx-auto max-w-lg space-y-4 px-4 py-16 text-center">
        <ShoppingBag size={35} className="mx-auto text-store-primary" aria-hidden="true" />
        <h1 className="text-2xl font-bold">Giỏ hàng của bạn đang trống</h1>
        <Link href="/products" className="store-button-primary">Khám phá sản phẩm <ArrowRight size={17} aria-hidden="true" /></Link>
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
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-7 sm:py-10">
      <h1 className="text-3xl font-bold tracking-tight">Giỏ hàng</h1>
      {waiting && <p className="text-sm text-store-muted" role="status">Đang kiểm tra giá và tồn kho…</p>}
      {failed && <p className="text-sm text-store-muted" role="status">Chưa xác minh được giá và tồn kho của một số sản phẩm. <button type="button" className="min-h-11 font-semibold text-store-primary underline" onClick={() => setRevision((value) => value + 1)}>Thử lại</button></p>}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <ul className="space-y-3">
          {lines.map((item) => (
            <li key={item.id} className="store-panel flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="flex min-w-0 flex-[1_1_16rem] items-center gap-3">
                {item.image && <img src={item.image} alt="" loading="lazy" className="h-16 w-16 shrink-0 rounded-lg bg-slate-50 object-contain" />}
                <div className="min-w-0">
                  {item.missing
                    ? <span className="break-words text-sm font-semibold">{item.name}</span>
                    : <Link href={`/products/${encodeURIComponent(item.slug)}`} className="break-words text-sm font-semibold hover:underline">{item.name}</Link>}
                  <p className="mt-1 text-sm font-semibold text-store-sale">{formatPrice(item.price)}</p>
                  {(item.missing || (item.stock != null && item.quantity > item.stock)) && <p className="text-xs text-store-sale">{item.missing ? 'Sản phẩm hoặc phiên bản không còn bán.' : item.stock === 0 ? 'Sản phẩm đã hết hàng.' : `Chỉ còn ${item.stock} sản phẩm.`}</p>}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center rounded-lg border border-store-border">
                  <button type="button" aria-label={`Giảm số lượng ${item.name}`} disabled={item.quantity <= 1} onClick={() => updateQuantity(item.id, item.quantity - 1)} className="grid h-11 w-11 place-items-center hover:bg-slate-50 disabled:opacity-50"><Minus size={16} aria-hidden="true" /></button>
                  <output className="min-w-7 text-center text-sm tabular-nums">{item.quantity}</output>
                  <button type="button" aria-label={`Tăng số lượng ${item.name}`} disabled={item.missing || item.quantity >= Math.min(item.stock ?? MAX_CART_QUANTITY, MAX_CART_QUANTITY)} onClick={() => updateQuantity(item.id, item.quantity + 1)} className="grid h-11 w-11 place-items-center hover:bg-slate-50 disabled:opacity-50"><Plus size={16} aria-hidden="true" /></button>
                </div>
                <button type="button" aria-label={`Xóa ${item.name} khỏi giỏ hàng`} onClick={() => removeFromCart(item.id)} className="grid h-11 w-11 place-items-center rounded-lg text-store-muted hover:bg-red-50 hover:text-store-sale"><Trash2 size={18} aria-hidden="true" /></button>
              </div>
            </li>
          ))}
        </ul>
        <section className="store-panel h-fit space-y-4 p-5">
          <h2 className="font-semibold">Tóm tắt đơn hàng</h2>
          <p className="flex justify-between gap-3 text-sm"><span>Tạm tính ({units} món)</span><strong className="tabular-nums">{formatPrice(total)}</strong></p>
          <p className="text-sm text-store-muted">Giá và phí giao hàng được xác nhận ở bước thanh toán.</p>
          {invalid ? (
            <p role="alert" className="text-sm text-store-sale">Điều chỉnh số lượng hoặc bỏ mục không còn hàng để tiếp tục.</p>
          ) : (
            <Link href="/checkout" className="store-button-primary w-full">Tiếp tục thanh toán <ArrowRight size={17} aria-hidden="true" /></Link>
          )}
          <Link href="/products" className="store-button-secondary w-full">Tiếp tục mua sắm</Link>
        </section>
      </div>
    </div>
  );
}
