'use client';

import { FormEvent, Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Search } from 'lucide-react';
import { buttonClass, fieldClass } from '@/components/AddressFields';
import { StoreSkeleton } from '@/components/StoreState';
import OrderSummary from '@/components/buyer/OrderSummary';
import Breadcrumb from '@/components/ui/Breadcrumb';
import { ApiError } from '@/lib/api';
import type { BuyerOrder } from '@/lib/orders';
import { fetchWithSession, getToken } from '@/lib/session';

function Tracking() {
  const initialCode = useSearchParams().get('orderCode') ?? '';
  const [code, setCode] = useState(initialCode);
  const [phone, setPhone] = useState('');
  const [hasSession, setHasSession] = useState(false);
  const [order, setOrder] = useState<BuyerOrder>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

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
      setOrder(await fetchWithSession<BuyerOrder>(`/orders/${encodeURIComponent(normalized)}${suffix}`));
    } catch (err) {
      setError(err instanceof ApiError && err.status === 404 ? 'Không tìm thấy đơn. Hãy kiểm tra mã đơn và số điện thoại.' : err instanceof ApiError ? err.message : 'Chưa thể tra cứu đơn hàng. Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6 md:py-12">
      <Breadcrumb items={[{ label: 'Trang chủ', href: '/' }, { label: 'Tra cứu đơn hàng' }]} />

      <div className="space-y-1.5">
        <p className="store-kicker">Theo dõi giao hàng</p>
        <h1 className="text-2xl font-bold tracking-tight text-store-ink sm:text-3xl">Tra cứu đơn hàng</h1>
        <p className="text-sm leading-relaxed text-store-muted">
          Nhập mã đơn hàng và số điện thoại nhận hàng để xem trạng thái xử lý mới nhất.
        </p>
      </div>

      <form onSubmit={track} className="store-panel grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
        <label className="store-label">
          Mã đơn hàng
          <input
            className={fieldClass}
            maxLength={40}
            placeholder="Ví dụ: TS-2026..."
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
        <section className="store-panel p-5 sm:p-7">
          <OrderSummary order={order} />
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
    </div>
  );
}

export default function OrderTrackingPage() {
  return <Suspense fallback={<StoreSkeleton label="Đang tải tra cứu đơn hàng…" className="max-w-2xl" />}><Tracking /></Suspense>;
}
