'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Package, ShieldCheck } from 'lucide-react';
import { buttonClass, fieldClass } from '@/components/AddressFields';
import { StoreSkeleton, StoreState } from '@/components/StoreState';
import Breadcrumb from '@/components/ui/Breadcrumb';
import StatusBadge, { statusTone } from '@/components/ui/StatusBadge';
import { showToast } from '@/components/ui/ToastProvider';
import { ApiError } from '@/lib/api';
import { formatDate, formatPrice } from '@/lib/formatters';
import { ORDER_STATUS, PAYMENT_STATUS, RETURN_STATUS, WARRANTY_REQUEST_STATUS, type BuyerOrder } from '@/lib/orders';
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
      const msg = action.type === 'cancel' ? 'Đã hủy đơn.' : 'Đã gửi yêu cầu.';
      setSuccess(msg);
      showToast(msg, 'success');
      setAction(undefined);
      await load();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Thao tác chưa hoàn thành. Vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6 md:py-12">
      <Breadcrumb
        items={[
          { label: 'Trang chủ', href: '/' },
          { label: 'Tài khoản', href: '/tai-khoan' },
          { label: 'Đơn hàng của tôi' },
        ]}
      />

      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-store-border pb-5">
        <div className="space-y-1">
          <p className="store-kicker">Quản lý mua sắm</p>
          <h1 className="text-2xl font-bold tracking-tight text-store-ink sm:text-3xl">Đơn hàng của tôi</h1>
        </div>
        <Link href="/tai-khoan" className="store-button-secondary">
          Về tài khoản
        </Link>
      </div>

      {loading ? (
        <StoreSkeleton label="Đang tải thông tin đơn hàng…" className="max-w-none !px-0 !py-2" />
      ) : !authorized ? (
        <StoreState
          title="Đăng nhập để xem lịch sử đơn hàng"
          description="Vui lòng đăng nhập bằng tài khoản của bạn để theo dõi đơn hàng, yêu cầu đổi trả hoặc gửi bảo hành."
        >
          <Link href="/tai-khoan?next=/tai-khoan/don-hang" className={buttonClass}>
            Đăng nhập để xem đơn hàng
          </Link>
        </StoreState>
      ) : (
        <>
          {success && (
            <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">
              {success}
            </p>
          )}
          {ordersError && (
            <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-store-error">
              <span>{ordersError}</span>
              <button type="button" className="font-semibold underline" onClick={load}>
                Thử lại
              </button>
            </div>
          )}

          {action && (
            <form onSubmit={submit} className="store-panel space-y-4 border-store-primary/40 p-5 sm:p-6">
              <div className="space-y-1">
                <h2 className="text-base font-semibold text-store-ink">
                  {action.type === 'warranty'
                    ? `Yêu cầu bảo hành · ${action.productName}`
                    : action.type === 'cancel'
                      ? 'Xác nhận hủy đơn'
                      : 'Yêu cầu đổi trả'}
                </h2>
                <p className="text-sm text-store-muted">
                  Nhập thông tin rõ ràng để bộ phận chăm sóc khách hàng xử lý nhanh hơn.
                </p>
              </div>
              <label className="store-label">
                {action.type === 'warranty' ? 'Mô tả tình trạng và yêu cầu' : 'Lý do'}
                <textarea key={action.type} name="reason" maxLength={1000} rows={3} required className={fieldClass} />
              </label>
              {actionError && (
                <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-store-error">
                  {actionError}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <button className={action.type === 'cancel' ? 'store-button-danger' : buttonClass} disabled={busy}>
                  {busy ? 'Đang gửi…' : action.type === 'cancel' ? 'Hủy đơn' : 'Gửi yêu cầu'}
                </button>
                <button type="button" className="store-button-secondary" disabled={busy} onClick={() => setAction(undefined)}>
                  Đóng
                </button>
              </div>
            </form>
          )}

          {orders.length === 0 && !ordersError && (
            <StoreState
              title="Bạn chưa có đơn hàng nào"
              description="Khám phá danh mục thiết bị gia dụng và chọn sản phẩm phù hợp cho gia đình."
            >
              <Link href="/products" className={buttonClass}>
                Xem sản phẩm
              </Link>
            </StoreState>
          )}

          {orders.length > 0 && (
            <ul className="space-y-4">
              {orders.map((order) => (
                <li key={order.id} className="store-panel space-y-4 p-5 sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <Package className="h-4 w-4 text-store-primary" aria-hidden="true" />
                        <h2 className="font-mono text-base font-semibold text-store-ink">{order.orderCode}</h2>
                      </div>
                      <p className="mt-1 text-xs text-store-muted">{formatDate(order.createdAt)}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge tone={statusTone(order.status)}>
                        {ORDER_STATUS[order.status] ?? order.status}
                      </StatusBadge>
                      <StatusBadge tone={statusTone(order.paymentStatus)}>
                        {PAYMENT_STATUS[order.paymentStatus] ?? order.paymentStatus}
                      </StatusBadge>
                    </div>
                  </div>

                  <ul className="divide-y divide-store-border border-y border-store-border text-sm">
                    {order.items.map((item) => (
                      <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                        <span className="text-store-ink">
                          {item.productName} <span className="text-store-muted">×{item.quantity}</span>
                        </span>
                        {order.status === 'COMPLETED' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => choose({ type: 'warranty', orderItemId: item.id, productName: item.productName })}
                            className="inline-flex min-h-9 items-center font-medium text-store-primary underline-offset-4 hover:underline"
                          >
                            Yêu cầu bảo hành
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>

                  {order.returnRequest && (
                    <div className="store-panel-subtle flex flex-wrap items-center gap-2 px-3.5 py-2.5 text-sm text-store-ink">
                      <span className="font-medium">Đổi trả:</span>
                      <StatusBadge tone={statusTone(order.returnRequest.status)}>
                        {RETURN_STATUS[order.returnRequest.status] ?? order.returnRequest.status}
                      </StatusBadge>
                      {order.returnRequest.decisionNote && (
                        <span className="text-store-muted">· {order.returnRequest.decisionNote}</span>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="text-xs text-store-muted">Tổng thanh toán</span>
                      <p className="text-lg font-bold text-store-ink tabular-nums">{formatPrice(order.finalAmount)}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-sm">
                      {order.status === 'PENDING' && order.paymentStatus !== 'SUCCESS' && (
                        <button
                          type="button"
                          className="inline-flex min-h-10 items-center font-medium text-store-error underline-offset-4 hover:underline"
                          disabled={busy}
                          onClick={() => choose({ type: 'cancel', orderId: order.id })}
                        >
                          Hủy đơn
                        </button>
                      )}
                      {order.status === 'COMPLETED' && !order.returnRequest && (
                        <button
                          type="button"
                          className="inline-flex min-h-10 items-center font-medium text-store-primary underline-offset-4 hover:underline"
                          disabled={busy}
                          onClick={() => choose({ type: 'return', orderId: order.id })}
                        >
                          Yêu cầu đổi trả
                        </button>
                      )}
                      <Link
                        className="store-button-secondary min-h-10 gap-1.5 px-3.5 py-2 text-sm"
                        href={`/checkout/success?orderCode=${encodeURIComponent(order.orderCode)}`}
                      >
                        Chi tiết đơn <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <section className="space-y-4 pt-2">
            <h2 className="flex items-center gap-2 text-xl font-bold text-store-ink">
              <ShieldCheck className="h-5 w-5 text-store-primary" aria-hidden="true" />
              Yêu cầu bảo hành
            </h2>
            {warrantyError && (
              <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-store-error">
                {warrantyError}
              </p>
            )}
            {!warrantyError && !warrantyRequests.length && (
              <div className="store-panel-subtle p-5 text-sm text-store-muted">
                Chưa có yêu cầu bảo hành nào.
              </div>
            )}
            {warrantyRequests.length > 0 && (
              <ul className="space-y-3">
                {warrantyRequests.map((request) => (
                  <li key={request.id} className="store-panel space-y-2.5 p-5 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <strong className="font-semibold text-store-ink">{request.productName}</strong>
                      <StatusBadge tone={statusTone(request.status)}>
                        {WARRANTY_REQUEST_STATUS[request.status] ?? request.status}
                      </StatusBadge>
                    </div>
                    <p className="leading-relaxed text-store-ink">{request.message}</p>
                    {request.response && (
                      <p className="rounded-lg border border-store-border bg-store-subtle px-3.5 py-2.5 text-store-ink">
                        <span className="font-semibold">Phản hồi của cửa hàng:</span> {request.response}
                      </p>
                    )}
                    <p className="text-xs text-store-muted">{formatDate(request.createdAt)}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
