'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { buttonClass, fieldClass } from '@/components/AddressFields';
import { ApiError } from '@/lib/api';
import { formatDate, formatPrice } from '@/lib/formatters';
import { ORDER_STATUS, PAYMENT_STATUS, RETURN_STATUS, type BuyerOrder } from '@/lib/orders';
import { fetchWithSession, getToken } from '@/lib/session';

type WarrantyRequest = {
  id: string;
  message: string;
  status: string;
  response?: string;
  productName: string;
  createdAt: string;
};
type OrderAction =
  | { type: 'cancel' | 'return'; orderId: string }
  | { type: 'warranty'; orderItemId: string; productName: string };

const WARRANTY_STATUS: Record<string, string> = {
  PENDING: 'Chờ xử lý', IN_PROGRESS: 'Đang xử lý', RESOLVED: 'Đã xử lý', REJECTED: 'Đã từ chối',
};

export default function BuyerOrdersPage() {
  const [orders, setOrders] = useState<BuyerOrder[]>([]);
  const [warrantyRequests, setWarrantyRequests] = useState<WarrantyRequest[]>([]);
  const [action, setAction] = useState<OrderAction>();
  const [loading, setLoading] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [ordersError, setOrdersError] = useState('');
  const [warrantyError, setWarrantyError] = useState('');
  const [actionError, setActionError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);

  async function load() {
    setAuthorized(Boolean(getToken()));
    if (!getToken()) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setOrdersError('');
    setWarrantyError('');
    const [orderResult, warrantyResult] = await Promise.allSettled([
      fetchWithSession<BuyerOrder[]>('/orders/mine'),
      fetchWithSession<WarrantyRequest[]>('/warranty/requests'),
    ]);
    if (orderResult.status === 'fulfilled') setOrders(orderResult.value);
    else if (orderResult.reason instanceof ApiError && orderResult.reason.status === 401) setAuthorized(false);
    else setOrdersError(orderResult.reason instanceof ApiError ? orderResult.reason.message : 'Không thể tải đơn hàng.');
    if (warrantyResult.status === 'fulfilled') setWarrantyRequests(warrantyResult.value);
    else setWarrantyError(warrantyResult.reason instanceof ApiError ? warrantyResult.reason.message : 'Không thể tải yêu cầu bảo hành.');
    setLoading(false);
  }

  useEffect(() => { void load(); }, []);

  function choose(next: OrderAction) {
    setAction(next);
    setSuccess('');
    setActionError('');
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!action) return;
    const reason = String(new FormData(event.currentTarget).get('reason') ?? '').trim();
    if (!reason) {
      setActionError('Vui lòng nhập nội dung.');
      return;
    }
    const warranty = action.type === 'warranty';
    const endpoint = warranty ? '/warranty/requests' : `/orders/${action.orderId}/${action.type}`;
    setBusy(true);
    setActionError('');
    try {
      await fetchWithSession(endpoint, {
        method: 'POST',
        body: JSON.stringify(warranty ? { orderItemId: action.orderItemId, message: reason } : { reason }),
      });
      setSuccess(action.type === 'cancel' ? 'Đã hủy đơn.' : 'Đã gửi yêu cầu.');
      setAction(undefined);
      await load();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Thao tác chưa hoàn thành. Vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 md:py-12">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">Đơn hàng của tôi</h1>
        <Link href="/tai-khoan" className="text-sm font-semibold text-blue-700 hover:underline">Tài khoản</Link>
      </header>
      {loading ? <p role="status" className="text-sm text-slate-700">Đang tải thông tin đơn hàng…</p> : !authorized ? (
        <Link href="/tai-khoan?next=/tai-khoan/don-hang" className={buttonClass}>Đăng nhập để xem đơn hàng</Link>
      ) : (
        <>
          {success && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{success}</p>}
          {ordersError && <p role="alert" className="text-sm text-red-700">{ordersError}{' '}<button className="underline" onClick={load}>Thử lại</button></p>}
          {action && (
            <form onSubmit={submit} className="space-y-3 rounded-2xl border border-blue-200 bg-white p-5">
              <h2 className="font-bold">{action.type === 'warranty' ? `Yêu cầu bảo hành · ${action.productName}` : action.type === 'cancel' ? 'Xác nhận hủy đơn' : 'Yêu cầu đổi trả'}</h2>
              <label className="block space-y-1 text-sm font-medium">
                {action.type === 'warranty' ? 'Mô tả tình trạng và yêu cầu' : 'Lý do'}
                <textarea key={action.type} name="reason" maxLength={1000} rows={3} required className={fieldClass} />
              </label>
              {actionError && <p role="alert" className="text-sm text-red-700">{actionError}</p>}
              <button className={buttonClass} disabled={busy}>{busy ? 'Đang gửi…' : action.type === 'cancel' ? 'Hủy đơn' : 'Gửi yêu cầu'}</button>
              <button type="button" className="ml-3 px-2 py-2 text-sm font-medium text-slate-700 underline" disabled={busy} onClick={() => setAction(undefined)}>Đóng</button>
            </form>
          )}
          {orders.length === 0 && !ordersError && <p className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-700">Bạn chưa có đơn hàng. <Link href="/products" className="font-semibold text-blue-700 hover:underline">Xem sản phẩm</Link></p>}
          <ul className="space-y-4">
            {orders.map((order) => (
              <li key={order.id} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="font-mono font-semibold">{order.orderCode}</h2>
                    <p className="text-xs text-slate-600">{formatDate(order.createdAt)}</p>
                  </div>
                  <div className="text-right text-sm">
                    <p className="font-semibold text-blue-800">{ORDER_STATUS[order.status] ?? order.status}</p>
                    <p className="text-xs text-slate-600">{PAYMENT_STATUS[order.paymentStatus] ?? order.paymentStatus}</p>
                  </div>
                </div>
                <ul className="divide-y divide-slate-200 border-y border-slate-200 text-sm">
                  {order.items.map((item) => (
                    <li key={item.id} className="flex flex-wrap justify-between gap-2 py-2">
                      <span>{item.productName} ×{item.quantity}</span>
                      {order.status === 'COMPLETED' && (
                        <button disabled={busy} onClick={() => choose({ type: 'warranty', orderItemId: item.id, productName: item.productName })} className="font-medium text-blue-700 hover:underline">Yêu cầu bảo hành</button>
                      )}
                    </li>
                  ))}
                </ul>
                {order.returnRequest && <p className="text-sm text-slate-700">Đổi trả · {RETURN_STATUS[order.returnRequest.status] ?? order.returnRequest.status}{order.returnRequest.decisionNote && ` · ${order.returnRequest.decisionNote}`}</p>}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <strong>{formatPrice(order.finalAmount)}</strong>
                  <div className="flex flex-wrap items-center gap-3 text-sm">
                    {order.status === 'PENDING' && order.paymentStatus !== 'SUCCESS' && <button className="font-medium text-red-700 hover:underline" disabled={busy} onClick={() => choose({ type: 'cancel', orderId: order.id })}>Hủy đơn</button>}
                    {order.status === 'COMPLETED' && !order.returnRequest && <button className="font-medium text-blue-700 hover:underline" disabled={busy} onClick={() => choose({ type: 'return', orderId: order.id })}>Yêu cầu đổi trả</button>}
                    <Link className="font-medium text-blue-700 hover:underline" href={`/checkout/success?orderCode=${encodeURIComponent(order.orderCode)}`}>Chi tiết đơn</Link>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <section className="space-y-3">
            <h2 className="text-xl font-bold">Yêu cầu bảo hành</h2>
            {warrantyError && <p role="alert" className="text-sm text-red-700">{warrantyError}</p>}
            {!warrantyError && !warrantyRequests.length && <p className="text-sm text-slate-600">Chưa có yêu cầu bảo hành.</p>}
            <ul className="space-y-3">
              {warrantyRequests.map((request) => (
                <li key={request.id} className="space-y-2 rounded-xl border border-slate-200 bg-white p-4 text-sm">
                  <p><strong>{request.productName}</strong> · {WARRANTY_STATUS[request.status] ?? request.status}</p>
                  <p>{request.message}</p>
                  {request.response && <p className="rounded-lg bg-slate-50 p-3">Phản hồi của cửa hàng · {request.response}</p>}
                  <p className="text-xs text-slate-600">{formatDate(request.createdAt)}</p>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
