'use client';

import { FormEvent, Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { StoreSkeleton } from '@/components/StoreState';
import { useSearchParams } from 'next/navigation';
import { buttonClass, fieldClass } from '@/components/AddressFields';
import OrderSummary from '@/components/buyer/OrderSummary';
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
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-8 md:py-12">
      <header>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">Tra cứu đơn hàng</h1>
        <p className="mt-1 text-sm text-slate-600">Bạn có thể tìm đơn bằng mã đơn hàng và số điện thoại nhận hàng.</p>
      </header>
      <form onSubmit={track} className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-2">
        <label className="space-y-1 text-sm font-medium">
          Mã đơn hàng
          <input className={fieldClass} maxLength={40} value={code} onChange={(event) => setCode(event.target.value)} required />
        </label>
        <label className="space-y-1 text-sm font-medium">
          Số điện thoại nhận hàng{hasSession ? ' (đơn khách)' : ''}
          <input className={fieldClass} type="tel" autoComplete="tel" maxLength={20} value={phone} onChange={(event) => setPhone(event.target.value)} required={!hasSession} />
        </label>
        <button className={`${buttonClass} justify-self-start`} disabled={loading}>{loading ? 'Đang tra cứu…' : 'Tra cứu'}</button>
        {error && <p role="alert" className="text-sm text-red-700 sm:col-span-2">{error}</p>}
      </form>
      {order && <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7"><OrderSummary order={order} /></section>}
      {hasSession && <Link href="/tai-khoan/don-hang" className="text-sm font-semibold text-blue-700 hover:underline">Đơn hàng của tôi</Link>}
    </div>
  );
}

export default function OrderTrackingPage() {
  return <Suspense fallback={<StoreSkeleton label="Đang tải tra cứu đơn hàng…" className="max-w-2xl" />}><Tracking /></Suspense>;
}
