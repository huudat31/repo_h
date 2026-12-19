'use client';

import { FormEvent, Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { QrCode, Search } from 'lucide-react';
import { buttonClass, fieldClass } from '@/components/AddressFields';
import CancelOrderDialog from '@/components/buyer/CancelOrderDialog';
import OrderSummary from '@/components/buyer/OrderSummary';
import { StoreSkeleton } from '@/components/StoreState';
import Breadcrumb from '@/components/ui/Breadcrumb';
import { ApiError } from '@/lib/api';
import { cancelBlockedHint, canCustomerCancelOrder, type BuyerOrder } from '@/lib/orders';
import { fetchWithSession, getToken } from '@/lib/session';

const ONLINE_PROVIDERS = new Set(['BANK_TRANSFER', 'MOMO', 'VNPAY']);

function Tracking() {
  const initialCode = useSearchParams().get('orderCode') ?? '';
  const [code, setCode] = useState(initialCode);
  const [phone, setPhone] = useState('');
  const [hasSession, setHasSession] = useState(false);
  const [order, setOrder] = useState<BuyerOrder>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [cancelOpen, setCancelOpen] = useState(false);

  useEffect(() => {
    setHasSession(Boolean(getToken()));
    setCode(initialCode);
    setPhone(sessionStorage.getItem(`techstore_order_phone:${initialCode}`) ?? '');
  }, [initialCode]);

  async function track(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError('');
    setOrder(undefined);
    try {
      const normalized = code.trim().toUpperCase();
      const suffix = phone.trim() ? `?phone=${encodeURIComponent(phone.trim())}` : '';
      const found = await fetchWithSession<BuyerOrder>(`/orders/${encodeURIComponent(normalized)}${suffix}`);
      setOrder(found);
      if (phone.trim()) {
        sessionStorage.setItem(`techstore_order_phone:${found.orderCode}`, phone.trim());
      }
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 404
          ? 'Không tìm thấy đơn. Hãy kiểm tra mã đơn và số điện thoại.'
          : err instanceof ApiError
            ? err.message
            : 'Chưa thể tra cứu đơn hàng. Vui lòng thử lại.',
      );
    } finally {
      setLoading(false);
    }
  }

  const canCancel = Boolean(order && canCustomerCancelOrder(order) && (hasSession || Boolean(phone.trim())));
  const blockedHint = order ? cancelBlockedHint(order) : null;
  const isUnpaidOnline = Boolean(
    order &&
      order.status !== 'CANCELLED' &&
      order.paymentStatus === 'PENDING' &&
      ONLINE_PROVIDERS.has(order.paymentProvider),
  );

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6 md:py-12">
      <Breadcrumb items={[{ label: 'Trang chủ', href: '/' }, { label: 'Tra cứu đơn hàng' }]} />

      <div className="space-y-1.5">
        <p className="store-kicker">Theo dõi giao hàng</p>
        <h1 className="text-2xl font-bold tracking-tight text-store-ink sm:text-3xl">Tra cứu đơn hàng</h1>
        <p className="text-sm leading-relaxed text-store-muted">
          Nhập mã đơn hàng và số điện thoại nhận hàng để xem trạng thái xử lý mới nhất hoặc hủy đơn trước khi đóng gói.
        </p>
      </div>

      <form onSubmit={track} className="store-panel grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
        <label className="store-label">
          Mã đơn hàng
          <input
            className={fieldClass}
            maxLength={40}
            placeholder="Ví dụ: ORD-..."
            value={code}
            onChange={(event) => setCode(event.target.value)}
            required
          />
        </label>
        <label className="store-label">
          Số điện thoại nhận hàng{hasSession ? ' (đơn khách)' : ''}
          <input
            className={fieldClass}
            type="tel"
            autoComplete="tel"
            maxLength={20}
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            required={!hasSession}
          />
        </label>
        <div className="sm:col-span-2">
          <button className={`${buttonClass} gap-2`} disabled={loading}>
            <Search className="h-4 w-4" aria-hidden="true" />
            {loading ? 'Đang tra cứu…' : 'Tra cứu'}
          </button>
        </div>
        {error && (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-store-error sm:col-span-2">
            {error}
          </p>
        )}
      </form>

      {order && (
        <section className="store-panel space-y-5 p-5 sm:p-7">
          <OrderSummary order={order} />

          {(isUnpaidOnline || canCancel) && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-store-border pt-4">
              {isUnpaidOnline ? (
                <Link
                  href={`/checkout/success?orderCode=${encodeURIComponent(order.orderCode)}`}
                  className="store-button-primary min-h-10 gap-2 px-4 py-2 text-sm"
                >
                  <QrCode className="h-4 w-4" aria-hidden="true" />
                  {order.paymentProvider === 'BANK_TRANSFER' ? 'Thanh toán / Xem mã QR' : 'Thanh toán ngay'}
                </Link>
              ) : (
                <span />
              )}
              {canCancel && (
                <button
                  type="button"
                  onClick={() => setCancelOpen(true)}
                  className="store-button-danger min-h-10 px-4 py-2 text-sm"
                >
                  Hủy đơn hàng
                </button>
              )}
            </div>
          )}

          {!canCancel && blockedHint && (
            <p className="rounded-lg border border-store-border bg-store-subtle px-3.5 py-2.5 text-xs text-store-muted">
              {blockedHint}
            </p>
          )}
        </section>
      )}

      {hasSession && (
        <p className="text-sm text-store-muted">
          Bạn đã đăng nhập?{' '}
          <Link href="/tai-khoan/don-hang" className="store-link">
            Xem tất cả đơn hàng của tôi
          </Link>
        </p>
      )}

      {cancelOpen && order && (
        <CancelOrderDialog
          order={order}
          guestPhone={phone.trim() || undefined}
          onClose={() => setCancelOpen(false)}
          onCancelled={(updated) => {
            setOrder(updated);
            setCancelOpen(false);
          }}
        />
      )}
    </div>
  );
}

export default function OrderTrackingPage() {
  return <Suspense fallback={<StoreSkeleton label="Đang tải tra cứu đơn hàng…" className="max-w-2xl" />}><Tracking /></Suspense>;
}
