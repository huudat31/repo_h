'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { StoreSkeleton } from '@/components/StoreState';
import { useSearchParams } from 'next/navigation';
import { buttonClass } from '@/components/AddressFields';
import OrderSummary from '@/components/buyer/OrderSummary';
import { ApiError, fetchApi } from '@/lib/api';
import { formatPrice } from '@/lib/formatters';
import type { BuyerOrder } from '@/lib/orders';
import { fetchWithSession, getToken } from '@/lib/session';

type BankDetails = { bankName: string; accountNumber: string; accountName: string };
const lookupLink = '/tra-cuu-don-hang';

function Confirmation() {
  const code = useSearchParams().get('orderCode') ?? '';
  const [order, setOrder] = useState<BuyerOrder>();
  const [phone, setPhone] = useState('');
  const [bank, setBank] = useState<BankDetails>();
  const [error, setError] = useState('');
  const [paymentError, setPaymentError] = useState('');
  const [paying, setPaying] = useState(false);
  const [bankLoading, setBankLoading] = useState(false);
  const [retries, setRetries] = useState(0);

  useEffect(() => {
    if (!code) return;
    let cancelled = false;
    const savedPhone = sessionStorage.getItem(`techstore_order_phone:${code}`) ?? '';
    setPhone(savedPhone);
    if (!getToken() && !savedPhone) {
      setError('Hãy nhập mã đơn và số điện thoại trên trang tra cứu.');
      return;
    }
    setError('');
    setPaymentError('');
    const params = savedPhone ? `?phone=${encodeURIComponent(savedPhone)}` : '';
    fetchWithSession<BuyerOrder>(`/orders/${encodeURIComponent(code)}${params}`)
      .then((result) => {
        if (cancelled) return;
        setOrder(result);
        if (result.paymentProvider === 'BANK_TRANSFER' && result.paymentStatus !== 'SUCCESS' && result.status !== 'CANCELLED') {
          setBankLoading(true);
          fetchApi<BankDetails>('/payments/bank-details')
            .then((details) => { if (!cancelled) setBank(details); })
            .catch(() => { if (!cancelled) setPaymentError('Chưa tải được thông tin chuyển khoản. Vui lòng tải lại.'); })
            .finally(() => { if (!cancelled) setBankLoading(false); });
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof ApiError ? err.message : 'Không tải được thông tin đơn hàng. Vui lòng thử lại.');
      });
    return () => { cancelled = true; };
  }, [code, retries]);

  async function pay() {
    if (!order || paying) return;
    setPaying(true);
    setPaymentError('');
    try {
      const { paymentUrl } = await fetchWithSession<{ paymentUrl: string }>('/payments/create-url', {
        method: 'POST',
        body: JSON.stringify({ orderId: order.id, provider: order.paymentProvider, phone: phone || undefined }),
      });
      const url = new URL(paymentUrl);
      if (url.protocol !== 'https:') throw new Error();
      window.location.assign(url.href);
    } catch (err) {
      setPaymentError(err instanceof ApiError ? err.message : 'Không thể mở cổng thanh toán. Vui lòng thử lại.');
    } finally {
      setPaying(false);
    }
  }

  const pending = order && order.paymentStatus !== 'SUCCESS' && order.paymentStatus !== 'REFUNDED' && order.status !== 'CANCELLED';
  return (
    <div className="mx-auto max-w-2xl px-4 py-9 sm:py-14">
      <section className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 sm:p-8">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{order ? 'Thông tin đơn hàng' : 'Xác nhận đơn hàng'}</h1>
        {!code ? <p className="text-sm text-slate-700">Thiếu mã đơn để xem thông tin.</p> : error ? <p role="alert" className="text-sm text-red-700">{error}</p> : !order && <p role="status" className="text-sm text-slate-600">Đang xác thực đơn hàng…</p>}
        {order && <OrderSummary order={order} />}
        {pending && order.paymentProvider === 'BANK_TRANSFER' && bank && (
          <div className="space-y-2 rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm">
            <h2 className="font-semibold text-slate-900">Thông tin chuyển khoản</h2>
            <p>{bank.bankName} · {bank.accountName} · <span className="font-mono">{bank.accountNumber}</span></p>
            <p>Số tiền <strong>{formatPrice(order.finalAmount)}</strong></p>
            <p>Nội dung <strong className="font-mono">{order.orderCode}</strong></p>
            <p className="text-slate-600">Trạng thái sẽ cập nhật sau khi cửa hàng đối soát.</p>
          </div>
        )}
        {bankLoading && <p role="status" className="text-sm text-slate-600">Đang tải thông tin chuyển khoản…</p>}
        {pending && ['MOMO', 'VNPAY'].includes(order.paymentProvider) && (
          <button className={buttonClass} disabled={paying} onClick={pay}>{paying ? 'Đang kết nối…' : 'Tiếp tục thanh toán'}</button>
        )}
        {paymentError && <p role="alert" className="text-sm text-red-700">{paymentError}</p>}
        <div className="flex flex-wrap items-center gap-4 border-t border-slate-200 pt-4 text-sm">
          <Link href={code ? `${lookupLink}?orderCode=${encodeURIComponent(code)}` : lookupLink} className="font-semibold text-blue-700 hover:underline">Tra cứu đơn hàng</Link>
          <Link href="/products" className="font-semibold text-blue-700 hover:underline">Tiếp tục mua sắm</Link>
          {code && <button onClick={() => setRetries(retries + 1)} className="text-slate-700 underline">Cập nhật trạng thái</button>}
        </div>
      </section>
    </div>
  );
}

export default function CheckoutSuccessPage() {
  return <Suspense fallback={<StoreSkeleton label="Đang tải đơn hàng…" className="max-w-2xl" />}><Confirmation /></Suspense>;
}
