'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CreditCard, MapPin, ShoppingBag } from 'lucide-react';
import AddressFields, { buttonClass, EMPTY_ADDRESS, fieldClass } from '@/components/AddressFields';
import { StoreSkeleton } from '@/components/StoreState';
import { ApiError, fetchApi } from '@/lib/api';
import { clearCart, getCart, type CartItem } from '@/lib/cart-store';
import { formatPrice } from '@/lib/formatters';
import { PAYMENT_METHOD, type Address, type AddressFields as AddressInput, type BuyerOrder } from '@/lib/orders';
import { fetchWithSession, getStoredUser } from '@/lib/session';

type Payment = 'COD' | 'BANK_TRANSFER' | 'MOMO' | 'VNPAY';
type Methods = { methods: { provider: Payment; available: boolean }[] };
type Quote = Pick<BuyerOrder, 'totalAmount' | 'shippingFee' | 'addonAmount' | 'discountAmount' | 'finalAmount' | 'items'> & { voucherCode?: string | null };
type Addon = { code: string; name: string; price: number };

const paymentOptions: { value: Payment; detail: string }[] = [
  { value: 'COD', detail: 'Thanh toán khi nhận hàng.' },
  { value: 'BANK_TRANSFER', detail: 'Nhận nội dung và thông tin chuyển khoản sau khi đặt hàng.' },
  { value: 'MOMO', detail: 'Tiếp tục đến cổng thanh toán ví điện tử.' },
  { value: 'VNPAY', detail: 'Tiếp tục đến cổng thanh toán VNPAY.' },
];
const panel = 'store-panel space-y-4 p-5 sm:p-6';
const INTENT_KEY = 'techstore_order_intent';

async function idempotencyKey(payload: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(payload));
  const fingerprint = Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('');
  const stored = sessionStorage.getItem(INTENT_KEY);
  if (stored?.startsWith(`${fingerprint}:`)) return stored.slice(fingerprint.length + 1);
  const key = crypto.randomUUID();
  sessionStorage.setItem(INTENT_KEY, `${fingerprint}:${key}`);
  return key;
}

export default function CheckoutPage() {
  const router = useRouter();
  const [cart, setCart] = useState<CartItem[] | null>(null);
  const [address, setAddress] = useState<AddressInput>(EMPTY_ADDRESS);
  const [savedAddresses, setSavedAddresses] = useState<Address[]>([]);
  const [selectedAddress, setSelectedAddress] = useState('');
  const [addons, setAddons] = useState<Addon[]>([]);
  const [addonCodes, setAddonCodes] = useState<string[]>([]);
  const [voucher, setVoucher] = useState('');
  const [paymentProvider, setPaymentProvider] = useState<Payment>('COD');
  const [notes, setNotes] = useState('');
  const [quote, setQuote] = useState<Quote>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [addressError, setAddressError] = useState('');
  const [addonError, setAddonError] = useState('');
  const [signedIn, setSignedIn] = useState(false);
  const [methods, setMethods] = useState<Set<Payment>>();
  const [methodsError, setMethodsError] = useState(false);
  const [methodsRevision, setMethodsRevision] = useState(0);

  useEffect(() => {
    const sync = () => {
      setCart(getCart());
      setQuote(undefined);
    };
    sync();
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  const hasItems = Boolean(cart?.length);
  useEffect(() => {
    if (!hasItems) return;
    const controller = new AbortController();
    const { signal } = controller;
    const user = getStoredUser();
    if (user) {
      fetchWithSession<Address[]>('/auth/addresses', { signal }).then((addresses) => {
        if (signal.aborted) return;
        setSignedIn(true);
        setSavedAddresses(addresses);
        setAddress((previous) => ({
          ...previous,
          recipientName: previous.recipientName || user.fullName,
          phone: previous.phone || user.phone || '',
        }));
      }).catch((error: unknown) => {
        if (!signal.aborted && !(error instanceof ApiError && error.status === 401)) setAddressError('Không thể tải địa chỉ đã lưu. Bạn vẫn có thể nhập địa chỉ giao hàng.');
      });
    }
    fetchApi<Addon[]>('/addons', { signal }).then((items) => {
      if (!signal.aborted) setAddons(items);
    }).catch(() => {
      if (!signal.aborted) setAddonError('Tạm thời chưa tải được dịch vụ đi kèm.');
    });
    return () => controller.abort();
  }, [hasItems]);

  useEffect(() => {
    if (!hasItems) return;
    const controller = new AbortController();
    setMethodsError(false);
    fetchApi<Methods>('/payments/methods', { signal: controller.signal }).then(({ methods }) => {
      if (controller.signal.aborted) return;
      const available = new Set<Payment>(methods.filter((method) => method.available).map((method) => method.provider));
      setMethods(available);
      setPaymentProvider((previous) => available.has(previous) ? previous : (Array.from(available)[0] ?? 'COD'));
      setQuote(undefined);
    }).catch(() => {
      if (controller.signal.aborted) return;
      setMethods(new Set<Payment>(['COD']));
      setMethodsError(true);
      setPaymentProvider('COD');
      setQuote(undefined);
    });
    return () => controller.abort();
  }, [hasItems, methodsRevision]);

  function changeAddress(next: AddressInput) {
    setAddress(next);
    setQuote(undefined);
  }

  function selectSavedAddress(id: string) {
    setSelectedAddress(id);
    const selected = savedAddresses.find((item) => item.id === id);
    changeAddress(selected ?? EMPTY_ADDRESS);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !cart?.length || !methods?.has(paymentProvider)) return;
    setError('');
    setBusy(true);
    const payload = {
      recipientName: address.recipientName,
      recipientPhone: address.phone,
      shippingAddress: {
        provinceName: address.provinceName,
        districtName: address.districtName,
        wardName: address.wardName,
        detailAddress: address.detailAddress,
      },
      items: cart.map(({ id, productId, variantId, quantity }) => ({ productId: productId || id, variantId, quantity })),
      paymentProvider,
      voucherCode: voucher.trim() || undefined,
      addonCodes,
      notes: notes.trim() || undefined,
    };
    try {
      if (!quote) {
        setQuote(await fetchWithSession<Quote>('/orders/quote', { method: 'POST', body: JSON.stringify(payload) }));
        return;
      }
      const key = await idempotencyKey(JSON.stringify({ buyerId: getStoredUser()?.id, ...payload }));
      const order = await fetchWithSession<BuyerOrder>('/orders', {
        method: 'POST',
        body: JSON.stringify({ ...payload, idempotencyKey: key, expectedFinalAmount: quote.finalAmount }),
      });
      sessionStorage.setItem(`techstore_order_phone:${order.orderCode}`, address.phone);
      sessionStorage.removeItem(INTENT_KEY);
      clearCart();
      router.replace(`/checkout/success?orderCode=${encodeURIComponent(order.orderCode)}`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) setQuote(undefined);
      setError(err instanceof ApiError ? err.message : 'Không thể kết nối. Giỏ hàng của bạn vẫn được lưu.');
    } finally {
      setBusy(false);
    }
  }

  if (cart === null) return <StoreSkeleton label="Đang tải giỏ hàng…" />;
  if (cart.length === 0) {
    return <div className="mx-auto max-w-lg space-y-4 px-4 py-16 text-center"><h1 className="text-2xl font-bold">Giỏ hàng trống</h1><Link href="/products" className={buttonClass}>Xem sản phẩm</Link></div>;
  }

  const displayItems = quote?.items.map((item) => ({ key: item.sku, name: item.productName, quantity: item.quantity, price: item.price }))
    ?? cart.map((item) => ({ key: item.id, name: item.name, quantity: item.quantity, price: item.price }));

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 md:py-12">
      <h1 className="mb-6 text-3xl font-bold tracking-tight text-slate-900">Thanh toán</h1>
      <form onSubmit={submit}>
        <fieldset disabled={busy} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="space-y-5">
            <section className={panel}>
              <h2 className="flex items-center gap-2 font-bold"><MapPin className="h-5 w-5 text-blue-700" /> Địa chỉ giao hàng</h2>
              {!signedIn && <p className="text-sm text-slate-600"><Link href="/tai-khoan?next=/checkout" className="font-semibold text-blue-700 underline">Đăng nhập</Link> để dùng sổ địa chỉ và theo dõi đơn trong tài khoản.</p>}
              {addressError && <p role="status" className="text-sm text-slate-700">{addressError}</p>}
              {savedAddresses.length > 0 && (
                <label className="block space-y-1 text-sm font-medium">
                  Chọn từ sổ địa chỉ
                  <select value={selectedAddress} onChange={(event) => selectSavedAddress(event.target.value)} className={fieldClass}>
                    <option value="">Nhập địa chỉ mới</option>
                    {savedAddresses.map((item) => <option key={item.id} value={item.id}>{item.recipientName} · {item.detailAddress}{item.isDefault ? ' (mặc định)' : ''}</option>)}
                  </select>
                </label>
              )}
              <AddressFields prefix="checkout" value={address} onChange={changeAddress} />
              <label className="block space-y-1 text-sm font-medium">Ghi chú giao hàng (không bắt buộc)
                <textarea rows={2} maxLength={500} className={fieldClass} value={notes} onChange={(event) => { setNotes(event.target.value); setQuote(undefined); }} />
              </label>
            </section>
            <section className={panel}>
              <h2 className="flex items-center gap-2 font-bold"><CreditCard className="h-5 w-5 text-blue-700" /> Phương thức thanh toán</h2>
              {methodsError && <p role="status" className="text-sm text-store-muted">Chưa tải được các phương thức trực tuyến. <button type="button" onClick={() => setMethodsRevision((value) => value + 1)} className="font-semibold text-store-primary underline">Thử lại</button></p>}
              <div className="grid gap-2">
                {paymentOptions.map(({ value, detail }) => (
                  <label key={value} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 ${paymentProvider === value ? 'border-blue-600 bg-blue-50' : 'border-slate-200'}`}>
                    <input className="mt-1" type="radio" name="payment" value={value} checked={paymentProvider === value} disabled={!methods?.has(value)} onChange={() => { setPaymentProvider(value); setQuote(undefined); }} />
                    <span>
                      <span className="block text-sm font-semibold">{PAYMENT_METHOD[value]}</span>
                      <span className="block text-xs leading-5 text-slate-600">{methods && !methods.has(value) ? 'Chưa khả dụng.' : detail}</span>
                    </span>
                  </label>
                ))}
              </div>
            </section>
            {(addons.length > 0 || addonError) && (
              <section className={panel}>
                <h2 className="font-bold">Dịch vụ đi kèm</h2>
                {addonError && <p role="status" className="text-sm text-slate-600">{addonError}</p>}
                {addons.map((addon) => (
                  <label key={addon.code} className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={addonCodes.includes(addon.code)} onChange={(event) => {
                      setAddonCodes(event.target.checked ? [...addonCodes, addon.code] : addonCodes.filter((code) => code !== addon.code));
                      setQuote(undefined);
                    }} />
                    {addon.name} <span className="text-slate-600">· {formatPrice(addon.price)}</span>
                  </label>
                ))}
              </section>
            )}
          </div>
          <section className={`${panel} self-start`}>
            <h2 className="flex items-center gap-2 font-bold"><ShoppingBag className="h-5 w-5 text-blue-700" /> Đơn hàng</h2>
            <ul className="space-y-3 border-b border-slate-200 pb-4 text-sm">
              {displayItems.map((item) => (
                <li key={item.key} className="flex justify-between gap-3">
                  <span>{item.name} <span className="text-slate-500">×{item.quantity}</span></span>
                  <span className="shrink-0 font-medium tabular-nums">{formatPrice(item.price * item.quantity)}</span>
                </li>
              ))}
            </ul>
            <label className="block space-y-1 text-sm font-medium">
              Mã giảm giá
              <input className={fieldClass} maxLength={40} value={voucher} onChange={(event) => { setVoucher(event.target.value); setQuote(undefined); }} />
            </label>
            {quote ? (
              <dl className="space-y-2 text-sm" aria-live="polite">
                <div className="flex justify-between"><dt>Tiền hàng</dt><dd>{formatPrice(quote.totalAmount)}</dd></div>
                <div className="flex justify-between"><dt>Phí giao hàng</dt><dd>{formatPrice(quote.shippingFee)}</dd></div>
                {quote.addonAmount > 0 && <div className="flex justify-between"><dt>Dịch vụ</dt><dd>{formatPrice(quote.addonAmount)}</dd></div>}
                {quote.discountAmount > 0 && <div className="flex justify-between text-emerald-700"><dt>Giảm giá</dt><dd>−{formatPrice(quote.discountAmount)}</dd></div>}
                <div className="flex justify-between border-t border-slate-200 pt-3 text-base font-bold"><dt>Tổng thanh toán</dt><dd>{formatPrice(quote.finalAmount)}</dd></div>
              </dl>
            ) : <p className="text-sm text-slate-600">Kiểm tra đơn để xem giá, phí giao hàng và giảm giá trước khi xác nhận.</p>}
            {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
            <button className={`${buttonClass} w-full`} disabled={busy || !methods?.has(paymentProvider)}>{busy ? 'Đang xử lý…' : quote ? 'Xác nhận đặt hàng' : 'Kiểm tra đơn hàng'}</button>
            <Link href="/cart" className="block text-center text-sm font-medium text-blue-700 hover:underline">Quay lại giỏ hàng</Link>
          </section>
        </fieldset>
      </form>
    </div>
  );
}
