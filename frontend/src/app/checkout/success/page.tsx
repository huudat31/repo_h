'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, Copy } from 'lucide-react';
import { buttonClass } from '@/components/AddressFields';
import OrderSummary from '@/components/buyer/OrderSummary';
import { StoreSkeleton } from '@/components/StoreState';
import { showToast } from '@/components/ui/ToastProvider';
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

  async function copyText(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`Đã sao chép ${label}.`, 'success');
    } catch {
      showToast('Không thể sao chép tự động.', 'error');
    }
  }

  const pending = order && order.paymentStatus !== 'SUCCESS' && order.paymentStatus !== 'REFUNDED' && order.status !== 'CANCELLED';
  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-14">
      <section className="store-panel space-y-6 p-6 sm:p-8">
        <div className="flex items-start gap-3">
          {order && (
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-store-success">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            </span>
          )}
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-store-ink">{order ? 'Thông tin đơn hàng' : 'Xác nhận đơn hàng'}</h1>
            {order && <p className="mt-1 text-sm text-store-muted">Cảm ơn bạn đã đặt hàng tại TechStore.</p>}
          </div>
        </div>

        {!code ? (
          <p className="text-sm text-store-muted">Thiếu mã đơn để xem thông tin.</p>
        ) : error ? (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-store-error">{error}</p>
        ) : !order && (
          <p role="status" className="text-sm text-store-muted">Đang xác thực đơn hàng…</p>
        )}

        {order && <OrderSummary order={order} />}

        {pending && order.paymentProvider === 'BANK_TRANSFER' && bank && (
          <div className="space-y-2.5 rounded-xl border border-store-primary/20 bg-store-secondary/60 p-4 text-sm">
            <h2 className="font-semibold text-store-ink">Thông tin chuyển khoản</h2>
            <p className="text-store-ink">
              {bank.bankName} · {bank.accountName} ·{' '}
              <span className="font-mono font-semibold">{bank.accountNumber}</span>
              <button
                type="button"
                onClick={() => void copyText(bank.accountNumber, 'số tài khoản')}
                aria-label="Sao chép số tài khoản"
                className="ml-2 inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-semibold text-store-primary hover:bg-white"
              >
                <Copy className="h-3.5 w-3.5" aria-hidden="true" /> Chép
              </button>
            </p>
            <p className="text-store-ink">Số tiền: <strong className="tabular-nums">{formatPrice(order.finalAmount)}</strong></p>
            <p className="text-store-ink">
              Nội dung: <strong className="font-mono">{order.orderCode}</strong>
              <button
                type="button"
                onClick={() => void copyText(order.orderCode, 'nội dung chuyển khoản')}
                aria-label="Sao chép mã đơn hàng"
                className="ml-2 inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-semibold text-store-primary hover:bg-white"
              >
                <Copy className="h-3.5 w-3.5" aria-hidden="true" /> Chép
              </button>
            </p>
            <p className="text-xs text-store-muted">Trạng thái thanh toán sẽ cập nhật sau khi cửa hàng đối soát.</p>
          </div>
        )}

        {bankLoading && <p role="status" className="text-sm text-store-muted">Đang tải thông tin chuyển khoản…</p>}
        {pending && ['MOMO', 'VNPAY'].includes(order.paymentProvider) && (
          <button className={buttonClass} disabled={paying} onClick={pay}>{paying ? 'Đang kết nối…' : 'Tiếp tục thanh toán'}</button>
        )}
        {paymentError && <p role="alert" className="text-sm text-store-error">{paymentError}</p>}

        <div className="flex flex-wrap items-center gap-4 border-t border-store-border pt-5 text-sm">
          <Link href={code ? `${lookupLink}?orderCode=${encodeURIComponent(code)}` : lookupLink} className="store-link">
            Tra cứu đơn hàng
          </Link>
          <Link href="/products" className="store-link">
            Tiếp tục mua sắm
          </Link>
          {code && (
            <button type="button" onClick={() => setRetries(retries + 1)} className="font-medium text-store-muted underline hover:text-store-ink">
              Cập nhật trạng thái
            </button>
          )}
        </div>
      </section>
    </div>
  );
}

export default function CheckoutSuccessPage() {
  return <Suspense fallback={<StoreSkeleton label="Đang tải đơn hàng…" className="max-w-2xl" />}><Confirmation /></Suspense>;
}
