'use client';

import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Package, QrCode, ShieldCheck, Star } from 'lucide-react';
import { buttonClass, fieldClass } from '@/components/AddressFields';
import CancelOrderDialog from '@/components/buyer/CancelOrderDialog';
import ReviewOrderItemDialog, { type BuyerReview } from '@/components/buyer/ReviewOrderItemDialog';
import OperatorPreviewNotice from '@/components/OperatorPreviewNotice';
import { StoreSkeleton, StoreState } from '@/components/StoreState';
import Breadcrumb from '@/components/ui/Breadcrumb';
import StatusBadge, { statusTone } from '@/components/ui/StatusBadge';
import { showToast } from '@/components/ui/ToastProvider';
import { ApiError } from '@/lib/api';
import { formatDate, formatPrice } from '@/lib/formatters';
import {
  cancelBlockedHint,
  canCustomerCancelOrder,
  ORDER_STATUS,
  PAYMENT_METHOD,
  PAYMENT_STATUS,
  RETURN_STATUS,
  WARRANTY_REQUEST_STATUS,
  type BuyerOrder,
} from '@/lib/orders';
import {
  fetchWithSession,
  getStoredUser,
  getToken,
  hydrateSession,
  isOperatorRole,
  SESSION_EVENT,
  type SessionUser,
} from '@/lib/session';

type WarrantyRequest = {
  id: string;
  orderItemId?: string;
  message: string;
  status: string;
  response?: string;
  productName: string;
  createdAt: string;
};

type OrderAction =
  | { type: 'return'; orderId: string }
  | { type: 'warranty'; orderItemId: string; productName: string };

type OrderFilter = 'all' | 'unpaid' | 'active' | 'completed' | 'cancelled';

function isUnpaidOnlineOrder(order: BuyerOrder) {
  return (
    order.status !== 'CANCELLED' &&
    order.paymentStatus === 'PENDING' &&
    ['BANK_TRANSFER', 'MOMO', 'VNPAY'].includes(order.paymentProvider)
  );
}

function matchesFilter(order: BuyerOrder, filter: OrderFilter) {
  if (filter === 'all') return true;
  if (filter === 'unpaid') return isUnpaidOnlineOrder(order);
  if (filter === 'active') return ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPING'].includes(order.status);
  if (filter === 'completed') return order.status === 'COMPLETED';
  if (filter === 'cancelled') return ['CANCELLED', 'RETURNED'].includes(order.status);
  return true;
}

export default function BuyerOrdersPage() {
  const [orders, setOrders] = useState<BuyerOrder[]>([]);
  const [warrantyRequests, setWarrantyRequests] = useState<WarrantyRequest[]>([]);
  const [myReviews, setMyReviews] = useState<BuyerReview[]>([]);
  const [filter, setFilter] = useState<OrderFilter>('all');
  const [action, setAction] = useState<OrderAction>();
  const [cancellingOrder, setCancellingOrder] = useState<BuyerOrder | null>(null);
  const [reviewTarget, setReviewTarget] = useState<{ productId: string; productName: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [operatorRole, setOperatorRole] = useState<SessionUser['role'] | null>(null);
  const [ordersError, setOrdersError] = useState('');
  const [warrantyError, setWarrantyError] = useState('');
  const [actionError, setActionError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const param = new URLSearchParams(window.location.search).get('filter');
    if (param === 'unpaid' || param === 'active' || param === 'completed' || param === 'cancelled' || param === 'all') {
      setFilter(param);
    }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setOrdersError('');
    setWarrantyError('');

    let role = getStoredUser()?.role;
    let hasSession = Boolean(getToken());

    if (!hasSession) {
      const hydrated = await hydrateSession();
      if (hydrated) {
        hasSession = true;
        role = hydrated.role;
      }
    }

    if (isOperatorRole(role)) {
      setOperatorRole(role);
      setLoading(false);
      return;
    }

    setOperatorRole(null);
    setAuthorized(hasSession);
    if (!hasSession) {
      setLoading(false);
      return;
    }

    const [orderResult, warrantyResult, reviewsResult] = await Promise.allSettled([
      fetchWithSession<BuyerOrder[]>('/orders/mine'),
      fetchWithSession<WarrantyRequest[]>('/warranty/requests'),
      fetchWithSession<BuyerReview[]>('/reviews/mine'),
    ]);
    if (orderResult.status === 'fulfilled') setOrders(orderResult.value);
    else if (orderResult.reason instanceof ApiError && orderResult.reason.status === 401) setAuthorized(false);
    else setOrdersError(orderResult.reason instanceof ApiError ? orderResult.reason.message : 'Không thể tải đơn hàng.');
    if (warrantyResult.status === 'fulfilled') setWarrantyRequests(warrantyResult.value);
    else setWarrantyError(warrantyResult.reason instanceof ApiError ? warrantyResult.reason.message : 'Không thể tải yêu cầu bảo hành.');
    if (reviewsResult.status === 'fulfilled') setMyReviews(reviewsResult.value);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
    const onSession = () => void load();
    window.addEventListener(SESSION_EVENT, onSession);
    return () => window.removeEventListener(SESSION_EVENT, onSession);
  }, [load]);

  const filterCounts = useMemo(
    () => ({
      all: orders.length,
      unpaid: orders.filter((o) => matchesFilter(o, 'unpaid')).length,
      active: orders.filter((o) => matchesFilter(o, 'active')).length,
      completed: orders.filter((o) => matchesFilter(o, 'completed')).length,
      cancelled: orders.filter((o) => matchesFilter(o, 'cancelled')).length,
    }),
    [orders],
  );

  const visibleOrders = useMemo(
    () => orders.filter((order) => matchesFilter(order, filter)),
    [orders, filter],
  );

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
      const msg = 'Đã gửi yêu cầu.';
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

  if (operatorRole) {
    return (
      <OperatorPreviewNotice
        role={operatorRole}
        pageTitle="Đơn hàng cá nhân chỉ dành cho khách hàng"
        description="Để xem và xử lý đơn hàng của toàn hệ thống, vui lòng sử dụng mục Đơn hàng trong Trang quản trị / Trang vận hành."
      />
    );
  }

  const filterTabs: { id: OrderFilter; label: string; count: number }[] = [
    { id: 'all', label: 'Tất cả', count: filterCounts.all },
    { id: 'unpaid', label: 'Chờ thanh toán', count: filterCounts.unpaid },
    { id: 'active', label: 'Đang xử lý', count: filterCounts.active },
    { id: 'completed', label: 'Đã giao', count: filterCounts.completed },
    { id: 'cancelled', label: 'Đã hủy / Trả hàng', count: filterCounts.cancelled },
  ];

  return (
    <div className="mx-auto max-w-[1400px] space-y-6 px-4 py-7 sm:px-6 md:py-10">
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
          <p className="text-sm text-store-muted">
            Theo dõi trạng thái đơn hàng, thanh toán QR nhanh, đổi trả hoặc gửi yêu cầu bảo hành.
          </p>
        </div>
        <Link href="/tai-khoan" className="store-button-secondary min-h-10 gap-2 px-4 py-2 text-sm">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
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
          {orders.length > 0 && (
            <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Lọc đơn hàng theo trạng thái">
              {filterTabs.map((tab) => {
                const active = filter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setFilter(tab.id)}
                    className={`inline-flex min-h-10 items-center gap-2 rounded-full border px-4 py-1.5 text-sm font-medium transition-colors ${
                      active
                        ? 'border-store-primary bg-store-primary text-white'
                        : 'border-store-border-strong bg-store-panel text-store-ink hover:border-store-primary/40 hover:bg-store-secondary/60'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${
                        active ? 'bg-white/20 text-white' : 'bg-store-subtle text-store-muted'
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {success && (
            <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">
              {success}
            </p>
          )}
          {ordersError && (
            <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-store-error">
              <span>{ordersError}</span>
              <button type="button" className="font-semibold underline" onClick={() => void load()}>
                Thử lại
              </button>
            </div>
          )}

          <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
            {/* Orders List Column */}
            <div className="min-w-0 space-y-4">
              {action && (
                <form onSubmit={submit} className="store-panel space-y-4 border-store-primary/40 p-5 sm:p-6">
                  <div className="space-y-1">
                    <h2 className="text-base font-semibold text-store-ink">
                      {action.type === 'warranty'
                        ? `Yêu cầu bảo hành · ${action.productName}`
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
                    <button className={buttonClass} disabled={busy}>
                      {busy ? 'Đang gửi…' : 'Gửi yêu cầu'}
                    </button>
                    <button type="button" className="store-button-secondary" disabled={busy} onClick={() => setAction(undefined)}>
                      Đóng
                    </button>
                  </div>
                </form>
              )}

              {orders.length === 0 && !ordersError ? (
                <StoreState
                  title="Bạn chưa có đơn hàng nào"
                  description="Khám phá danh mục thiết bị gia dụng và chọn sản phẩm phù hợp cho gia đình."
                >
                  <Link href="/products" className={buttonClass}>
                    Xem sản phẩm
                  </Link>
                </StoreState>
              ) : visibleOrders.length === 0 ? (
                <div className="store-panel flex flex-col items-start justify-between gap-3 p-6 sm:flex-row sm:items-center">
                  <div>
                    <p className="text-base font-semibold text-store-ink">Không có đơn hàng ở trạng thái này</p>
                    <p className="mt-0.5 text-sm text-store-muted">
                      Thử chuyển sang bộ lọc khác để xem các đơn hàng còn lại của bạn.
                    </p>
                  </div>
                  <button type="button" className="store-button-secondary shrink-0" onClick={() => setFilter('all')}>
                    Xem tất cả ({orders.length})
                  </button>
                </div>
              ) : (
                <ul className="space-y-4">
                  {visibleOrders.map((order) => (
                    <li key={order.id} className="store-panel space-y-4 p-5 sm:p-6">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <Package className="h-4 w-4 text-store-primary" aria-hidden="true" />
                            <h2 className="font-mono text-base font-semibold text-store-ink">{order.orderCode}</h2>
                          </div>
                          <p className="mt-1 text-xs text-store-muted">
                            {formatDate(order.createdAt)} · {PAYMENT_METHOD[order.paymentProvider] ?? order.paymentProvider}
                          </p>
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
                        {order.items.map((item, idx) => {
                          const existingWarranty = warrantyRequests.find((req) => req.orderItemId === item.id);
                          const returnApproved = order.returnRequest?.status === 'APPROVED';
                          const firstOccurrenceOfProduct = Boolean(
                            item.productId &&
                              order.items.findIndex((other) => other.productId === item.productId) === idx,
                          );
                          const existingReview = item.productId
                            ? myReviews.find((rev) => rev.productId === item.productId)
                            : undefined;
                          const baseProductName = item.productName.split(' · ')[0] || item.productName;
                          return (
                            <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                              <div className="min-w-0 flex-1">
                                <span className="text-store-ink">
                                  {item.productName} <span className="text-store-muted">×{item.quantity}</span>
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center gap-3">
                                <span className="text-xs font-medium tabular-nums text-store-muted">
                                  {formatPrice(item.price * item.quantity)}
                                </span>
                                {order.status === 'COMPLETED' && !returnApproved && firstOccurrenceOfProduct && item.productId && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() =>
                                      setReviewTarget({ productId: item.productId!, productName: baseProductName })
                                    }
                                    className={
                                      existingReview
                                        ? 'inline-flex min-h-8 items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 transition-colors hover:bg-amber-100'
                                        : 'inline-flex min-h-8 items-center gap-1 rounded-full border border-store-primary/30 bg-store-secondary px-2.5 py-0.5 text-xs font-semibold text-store-primary transition-colors hover:bg-store-primary hover:text-white'
                                    }
                                  >
                                    <Star className="h-3 w-3 fill-[#D49B55] text-[#D49B55]" aria-hidden="true" />
                                    {existingReview ? `${existingReview.rating}/5 · Sửa đánh giá` : 'Đánh giá'}
                                  </button>
                                )}
                                {order.status === 'COMPLETED' && !returnApproved && (
                                  existingWarranty ? (
                                    <StatusBadge tone={statusTone(existingWarranty.status)}>
                                      Bảo hành: {WARRANTY_REQUEST_STATUS[existingWarranty.status] ?? existingWarranty.status}
                                    </StatusBadge>
                                  ) : (
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => choose({ type: 'warranty', orderItemId: item.id, productName: item.productName })}
                                      className="inline-flex min-h-9 items-center font-medium text-store-primary underline-offset-4 hover:underline"
                                    >
                                      Yêu cầu bảo hành
                                    </button>
                                  )
                                )}
                              </div>
                            </li>
                          );
                        })}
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
                          <p className="text-lg font-bold tabular-nums text-store-ink">{formatPrice(order.finalAmount)}</p>
                          {!canCustomerCancelOrder(order) && cancelBlockedHint(order) && (
                            <p className="mt-1 text-xs text-store-muted">{cancelBlockedHint(order)}</p>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-sm">
                          {canCustomerCancelOrder(order) && (
                            <button
                              type="button"
                              className="inline-flex min-h-10 items-center font-medium text-store-error underline-offset-4 hover:underline"
                              disabled={busy}
                              onClick={() => setCancellingOrder(order)}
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
                          {isUnpaidOnlineOrder(order) ? (
                            <Link
                              className="store-button-primary min-h-10 gap-1.5 px-4 py-2 text-sm"
                              href={`/checkout/success?orderCode=${encodeURIComponent(order.orderCode)}`}
                            >
                              <QrCode className="h-4 w-4" aria-hidden="true" />
                              {order.paymentProvider === 'BANK_TRANSFER' ? 'Thanh toán / Xem mã QR' : 'Thanh toán ngay'}
                            </Link>
                          ) : (
                            <Link
                              className="store-button-secondary min-h-10 gap-1.5 px-3.5 py-2 text-sm"
                              href={`/checkout/success?orderCode=${encodeURIComponent(order.orderCode)}`}
                            >
                              Chi tiết đơn <ArrowRight className="h-4 w-4" aria-hidden="true" />
                            </Link>
                          )}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Right Sticky Sidebar: Summary + Warranty Requests */}
            <aside className="space-y-5 xl:sticky xl:top-24">
              <section className="store-panel space-y-3 p-5">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-store-muted">
                  Tóm tắt đơn hàng
                </h2>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg bg-store-surface p-3">
                    <p className="text-xl font-bold tabular-nums text-store-ink">{filterCounts.all}</p>
                    <p className="mt-0.5 text-xs text-store-muted">Tổng đơn</p>
                  </div>
                  <div className="rounded-lg bg-amber-50/80 p-3">
                    <p className="text-xl font-bold tabular-nums text-amber-900">{filterCounts.unpaid}</p>
                    <p className="mt-0.5 text-xs text-amber-800">Chờ TT</p>
                  </div>
                  <div className="rounded-lg bg-store-secondary/60 p-3">
                    <p className="text-xl font-bold tabular-nums text-store-primary">{filterCounts.completed}</p>
                    <p className="mt-0.5 text-xs text-store-muted">Đã giao</p>
                  </div>
                </div>
              </section>

              <section className="store-panel space-y-4 p-5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-base font-semibold text-store-ink">
                    <ShieldCheck className="h-4 w-4 text-store-primary" aria-hidden="true" />
                    Yêu cầu bảo hành ({warrantyRequests.length})
                  </h2>
                </div>
                {warrantyError && (
                  <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-store-error">
                    {warrantyError}
                  </p>
                )}
                {!warrantyError && !warrantyRequests.length && (
                  <p className="rounded-lg bg-store-subtle p-4 text-sm text-store-muted">
                    Chưa có yêu cầu bảo hành nào. Với đơn đã giao, bạn có thể bấm “Yêu cầu bảo hành” ngay tại từng sản phẩm.
                  </p>
                )}
                {warrantyRequests.length > 0 && (
                  <ul className="space-y-3">
                    {warrantyRequests.map((request) => (
                      <li key={request.id} className="rounded-xl border border-store-border bg-store-surface/60 space-y-2 p-4 text-sm">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <strong className="font-semibold text-store-ink">{request.productName}</strong>
                          <StatusBadge tone={statusTone(request.status)}>
                            {WARRANTY_REQUEST_STATUS[request.status] ?? request.status}
                          </StatusBadge>
                        </div>
                        <p className="leading-relaxed text-store-ink">{request.message}</p>
                        {request.response && (
                          <p className="rounded-lg border border-store-border bg-store-panel px-3 py-2 text-xs leading-relaxed text-store-ink">
                            <span className="font-semibold">Phản hồi cửa hàng:</span> {request.response}
                          </p>
                        )}
                        <p className="text-xs text-store-muted">{formatDate(request.createdAt)}</p>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="border-t border-store-border pt-3">
                  <Link
                    href="/tra-cuu-bao-hanh"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-store-primary hover:underline underline-offset-4"
                  >
                    Tra cứu phiếu bảo hành điện tử
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </section>
            </aside>
          </div>

          {cancellingOrder && (
            <CancelOrderDialog
              order={cancellingOrder}
              onClose={() => setCancellingOrder(null)}
              onCancelled={() => {
                setCancellingOrder(null);
                setSuccess('Đã hủy đơn hàng.');
                void load();
              }}
            />
          )}

          {reviewTarget && (
            <ReviewOrderItemDialog
              productId={reviewTarget.productId}
              productName={reviewTarget.productName}
              existingReview={myReviews.find((r) => r.productId === reviewTarget.productId)}
              onClose={() => setReviewTarget(null)}
              onSaved={(saved) => {
                setMyReviews((prev) => {
                  const filtered = prev.filter((r) => r.productId !== saved.productId && r.id !== saved.id);
                  return [saved, ...filtered];
                });
                setReviewTarget(null);
              }}
            />
          )}
        </>
      )}
    </div>
  );
}
