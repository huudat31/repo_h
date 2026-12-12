'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CreditCard, MapPin, ShoppingBag, Tag } from 'lucide-react';
import AddressFields, { buttonClass, EMPTY_ADDRESS, fieldClass } from '@/components/AddressFields';
import { StoreSkeleton } from '@/components/StoreState';
import Breadcrumb from '@/components/ui/Breadcrumb';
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
  { value: 'COD', detail: 'Thanh toán tiền mặt trực tiếp khi nhận hàng.' },
  { value: 'BANK_TRANSFER', detail: 'Nhận thông tin tài khoản và nội dung chuyển khoản sau khi đặt.' },
  { value: 'MOMO', detail: 'Chuyển tiếp đến cổng thanh toán ví điện tử MoMo.' },
  { value: 'VNPAY', detail: 'Chuyển tiếp đến cổng thanh toán VNPAY.' },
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
      }).catch((err: unknown) => {
        if (!signal.aborted && !(err instanceof ApiError && err.status === 401)) {
          setAddressError('Không thể tải địa chỉ đã lưu. Bạn vẫn có thể nhập địa chỉ giao hàng.');
        }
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
    fetchApi<Methods>('/payments/methods', { signal: controller.signal }).then(({ methods: list }) => {
      if (controller.signal.aborted) return;
      const available = new Set<Payment>(list.filter((method) => method.available).map((method) => method.provider));
      setMethods(available);
      setPaymentProvider((previous) => (available.has(previous) ? previous : (Array.from(available)[0] ?? 'COD')));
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
    return (
      <div className="mx-auto max-w-lg px-4 py-16 sm:px-6 sm:py-24">
        <div className="store-panel flex flex-col items-center space-y-4 p-8 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-store-secondary text-store-primary">
            <ShoppingBag className="h-7 w-7" aria-hidden="true" />
          </span>
          <h1 className="text-2xl font-bold text-store-ink">Giỏ hàng trống</h1>
          <p className="text-sm text-store-muted">Thêm sản phẩm vào giỏ hàng trước khi tiến hành thanh toán.</p>
          <Link href="/products" className={buttonClass}>Xem sản phẩm</Link>
        </div>
      </div>
    );
  }

  const displayItems =
    quote?.items.map((item) => ({ key: item.sku, name: item.productName, quantity: item.quantity, price: item.price }))
    ?? cart.map((item) => ({ key: item.id, name: item.name, quantity: item.quantity, price: item.price }));

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 sm:py-10">
      <div className="space-y-2">
        <Breadcrumb items={[{ label: 'Trang chủ', href: '/' }, { label: 'Giỏ hàng', href: '/cart' }, { label: 'Thanh toán' }]} />
        <h1 className="text-2xl font-bold tracking-tight text-store-ink sm:text-3xl">Thanh toán</h1>
      </div>

      <form onSubmit={submit}>
        <fieldset disabled={busy} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
          <div className="space-y-5">
            <section className={panel}>
              <h2 className="flex items-center gap-2 text-base font-semibold text-store-ink">
                <MapPin className="h-5 w-5 text-store-primary" aria-hidden="true" /> Địa chỉ giao hàng
              </h2>
              {!signedIn && (
                <p className="rounded-lg bg-store-subtle px-3.5 py-2.5 text-sm text-store-muted">
                  <Link href="/tai-khoan?next=/checkout" className="store-link">Đăng nhập</Link> để dùng sổ địa chỉ đã lưu và theo dõi đơn trong tài khoản.
                </p>
              )}
              {addressError && <p role="status" className="text-sm text-store-warning">{addressError}</p>}
              {savedAddresses.length > 0 && (
                <label className="store-label">
                  <span>Chọn từ sổ địa chỉ</span>
                  <select value={selectedAddress} onChange={(event) => selectSavedAddress(event.target.value)} className={fieldClass}>
                    <option value="">Nhập địa chỉ mới</option>
                    {savedAddresses.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.recipientName} · {item.detailAddress}{item.isDefault ? ' (mặc định)' : ''}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <AddressFields prefix="checkout" value={address} onChange={changeAddress} />
              <label className="store-label">
                <span>Ghi chú giao hàng (không bắt buộc)</span>
                <textarea rows={2} maxLength={500} className={fieldClass} value={notes} onChange={(event) => { setNotes(event.target.value); setQuote(undefined); }} placeholder="Ví dụ: Giao giờ hành chính, gọi trước khi đến…" />
              </label>
            </section>

            <section className={panel}>
              <h2 className="flex items-center gap-2 text-base font-semibold text-store-ink">
                <CreditCard className="h-5 w-5 text-store-primary" aria-hidden="true" /> Phương thức thanh toán
              </h2>
              {methodsError && (
                <p role="status" className="text-sm text-store-muted">
                  Chưa tải được các phương thức trực tuyến.{' '}
                  <button type="button" onClick={() => setMethodsRevision((value) => value + 1)} className="store-link">Thử lại</button>
                </p>
              )}
              <div className="grid gap-2.5">
                {paymentOptions.map(({ value, detail }) => {
                  const enabled = Boolean(methods?.has(value));
                  const checked = paymentProvider === value;
                  return (
                    <label
                      key={value}
                      className={`flex items-start gap-3 rounded-xl border p-3.5 transition-colors duration-150 ${
                        !enabled
                          ? 'cursor-not-allowed border-store-border bg-store-subtle/60 opacity-65'
                          : checked
                            ? 'cursor-pointer border-store-primary bg-store-secondary/65'
                            : 'cursor-pointer border-store-border bg-white hover:border-store-primary/40'
                      }`}
                    >
                      <input
                        className="mt-1 accent-store-primary"
                        type="radio"
                        name="payment"
                        value={value}
                        checked={checked}
                        disabled={!enabled}
                        onChange={() => { setPaymentProvider(value); setQuote(undefined); }}
                      />
                      <span>
                        <span className="block text-sm font-semibold text-store-ink">{PAYMENT_METHOD[value]}</span>
                        <span className="block text-xs leading-5 text-store-muted">{methods && !enabled ? 'Hiện chưa khả dụng.' : detail}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </section>

            {(addons.length > 0 || addonError) && (
              <section className={panel}>
                <h2 className="text-base font-semibold text-store-ink">Dịch vụ đi kèm</h2>
                {addonError && <p role="status" className="text-sm text-store-muted">{addonError}</p>}
                <div className="space-y-2">
                  {addons.map((addon) => (
                    <label key={addon.code} className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-lg border border-store-border px-3.5 py-2 text-sm hover:border-store-primary/40">
                      <span className="flex items-center gap-2.5">
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-store-primary"
                          checked={addonCodes.includes(addon.code)}
                          onChange={(event) => {
                            setAddonCodes(event.target.checked ? [...addonCodes, addon.code] : addonCodes.filter((code) => code !== addon.code));
                            setQuote(undefined);
                          }}
                        />
                        <span className="font-medium text-store-ink">{addon.name}</span>
                      </span>
                      <span className="shrink-0 font-semibold tabular-nums text-store-primary">{formatPrice(addon.price)}</span>
                    </label>
                  ))}
                </div>
              </section>
            )}
          </div>

          <section className={`${panel} self-start lg:sticky lg:top-32`}>
            <h2 className="flex items-center gap-2 text-base font-semibold text-store-ink">
              <ShoppingBag className="h-5 w-5 text-store-primary" aria-hidden="true" /> Đơn hàng
            </h2>
            <ul className="space-y-3 border-b border-store-border pb-4 text-sm">
              {displayItems.map((item) => (
                <li key={item.key} className="flex justify-between gap-3">
                  <span className="text-store-ink">
                    {item.name} <span className="text-store-muted">×{item.quantity}</span>
                  </span>
                  <span className="shrink-0 font-semibold tabular-nums text-store-ink">{formatPrice(item.price * item.quantity)}</span>
                </li>
              ))}
            </ul>

            <label className="store-label">
              <span className="inline-flex items-center gap-1.5">
                <Tag className="h-3.5 w-3.5 text-store-primary" aria-hidden="true" /> Mã giảm giá
              </span>
              <input
                className={fieldClass}
                maxLength={40}
                placeholder="Nhập mã ưu đãi (nếu có)"
                value={voucher}
                onChange={(event) => { setVoucher(event.target.value); setQuote(undefined); }}
              />
            </label>

            {quote ? (
              <dl className="space-y-2 text-sm" aria-live="polite">
                <div className="flex justify-between text-store-muted"><dt>Tiền hàng</dt><dd className="tabular-nums text-store-ink">{formatPrice(quote.totalAmount)}</dd></div>
                <div className="flex justify-between text-store-muted"><dt>Phí giao hàng</dt><dd className="tabular-nums text-store-ink">{formatPrice(quote.shippingFee)}</dd></div>
                {quote.addonAmount > 0 && <div className="flex justify-between text-store-muted"><dt>Dịch vụ đi kèm</dt><dd className="tabular-nums text-store-ink">{formatPrice(quote.addonAmount)}</dd></div>}
                {quote.discountAmount > 0 && <div className="flex justify-between text-store-success"><dt>Giảm giá</dt><dd className="font-semibold tabular-nums">−{formatPrice(quote.discountAmount)}</dd></div>}
                <div className="flex justify-between border-t border-store-border pt-3 text-base font-bold text-store-ink"><dt>Tổng thanh toán</dt><dd className="tabular-nums">{formatPrice(quote.finalAmount)}</dd></div>
              </dl>
            ) : (
              <p className="rounded-lg bg-store-subtle px-3.5 py-2.5 text-xs leading-relaxed text-store-muted">
                Bấm “Kiểm tra đơn hàng” để xác nhận giá, phí giao hàng và ưu đãi trước khi đặt.
              </p>
            )}

            {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-store-error">{error}</p>}
            <button className={`${buttonClass} w-full`} disabled={busy || !methods?.has(paymentProvider)}>
              {busy ? 'Đang xử lý…' : quote ? 'Xác nhận đặt hàng' : 'Kiểm tra đơn hàng'}
            </button>
            <Link href="/cart" className="block text-center text-sm font-medium text-store-primary hover:underline">
              Quay lại giỏ hàng
            </Link>
          </section>
        </fieldset>
      </form>
    </div>
  );
}
