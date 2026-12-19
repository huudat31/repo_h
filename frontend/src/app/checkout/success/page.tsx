'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Copy,
  PackageCheck,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Star,
  XCircle,
} from 'lucide-react';
import { buttonClass } from '@/components/AddressFields';
import CancelOrderDialog from '@/components/buyer/CancelOrderDialog';
import OrderSummary from '@/components/buyer/OrderSummary';
import ReviewOrderItemDialog, { type BuyerReview } from '@/components/buyer/ReviewOrderItemDialog';
import { StoreSkeleton } from '@/components/StoreState';
import { showToast } from '@/components/ui/ToastProvider';
import { ApiError, fetchApi } from '@/lib/api';
import { formatPrice } from '@/lib/formatters';
import {
  cancelBlockedHint,
  canCustomerCancelOrder,
  type BuyerOrder,
} from '@/lib/orders';
import { fetchWithSession, getStoredUser, getToken } from '@/lib/session';

type BankDetails = {
  bankName: string;
  bankCode?: string;
  accountNumber: string;
  accountName: string;
  paymentTimeoutMinutes?: number;
};

const lookupLink = '/tra-cuu-don-hang';
const ONLINE_PROVIDERS = new Set(['BANK_TRANSFER', 'MOMO', 'VNPAY']);

function formatCountdown(ms: number) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function buildVietQrUrl(bank: BankDetails, order: BuyerOrder) {
  const code = encodeURIComponent(bank.bankCode || 'VCB');
  const acc = encodeURIComponent(bank.accountNumber.replace(/\s+/g, ''));
  const params = new URLSearchParams({
    amount: String(Math.round(order.finalAmount)),
    addInfo: order.orderCode,
    accountName: bank.accountName,
  });
  return `https://img.vietqr.io/image/${code}-${acc}-compact2.png?${params.toString()}`;
}

function PaymentCountdownBadge({
  createdAt,
  timeoutMinutes,
}: {
  createdAt: string;
  timeoutMinutes: number;
}) {
  const expiresAtMs = new Date(createdAt).getTime() + timeoutMinutes * 60_000;
  const [remainingMs, setRemainingMs] = useState(() => Math.max(0, expiresAtMs - Date.now()));

  useEffect(() => {
    setRemainingMs(Math.max(0, expiresAtMs - Date.now()));
    const tick = window.setInterval(() => {
      setRemainingMs(Math.max(0, expiresAtMs - Date.now()));
    }, 1_000);
    return () => window.clearInterval(tick);
  }, [expiresAtMs]);

  if (remainingMs > 0) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold tabular-nums text-amber-800">
        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
        Hạn thanh toán: {formatCountdown(remainingMs)}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-store-error">
      <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
      Đã quá hạn {timeoutMinutes} phút
    </span>
  );
}

function PaymentCountdownInline({
  createdAt,
  timeoutMinutes,
}: {
  createdAt: string;
  timeoutMinutes: number;
}) {
  const expiresAtMs = new Date(createdAt).getTime() + timeoutMinutes * 60_000;
  const [remainingMs, setRemainingMs] = useState(() => Math.max(0, expiresAtMs - Date.now()));

  useEffect(() => {
    setRemainingMs(Math.max(0, expiresAtMs - Date.now()));
    const tick = window.setInterval(() => {
      setRemainingMs(Math.max(0, expiresAtMs - Date.now()));
    }, 1_000);
    return () => window.clearInterval(tick);
  }, [expiresAtMs]);

  return (
    <span className="tabular-nums">
      {remainingMs > 0
        ? `Còn lại ${formatCountdown(remainingMs)} để hoàn tất thanh toán trước khi đơn tự động hủy.`
        : `Đã quá hạn thanh toán ${timeoutMinutes} phút.`}
    </span>
  );
}

function Confirmation() {
  const code = useSearchParams().get('orderCode') ?? '';
  const [order, setOrder] = useState<BuyerOrder>();
  const [phone, setPhone] = useState('');
  const [bank, setBank] = useState<BankDetails>();
  const [qrFailed, setQrFailed] = useState(false);
  const [error, setError] = useState('');
  const [paymentError, setPaymentError] = useState('');
  const [paying, setPaying] = useState(false);
  const [manualChecking, setManualChecking] = useState(false);
  const [bankLoading, setBankLoading] = useState(false);
  const [isCustomer, setIsCustomer] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [myReviews, setMyReviews] = useState<BuyerReview[]>([]);
  const [reviewTarget, setReviewTarget] = useState<{ productId: string; productName: string } | null>(null);

  const prevPaymentStatus = useRef<string | undefined>(undefined);
  const bankLoadedRef = useRef(false);
  const orderRef = useRef<BuyerOrder | undefined>(undefined);
  orderRef.current = order;

  const loadOrder = useCallback(
    async (mode: 'initial' | 'manual' | 'poll') => {
      if (!code) return;
      const savedPhone = sessionStorage.getItem(`techstore_order_phone:${code}`) ?? '';
      if (mode === 'initial') {
        setPhone(savedPhone);
        setIsCustomer(getStoredUser()?.role === 'CUSTOMER');
      }
      if (!getToken() && !savedPhone) {
        if (mode !== 'poll') setError('Hãy nhập mã đơn và số điện thoại trên trang tra cứu.');
        return;
      }
      if (mode === 'initial') {
        setError('');
        setPaymentError('');
      } else if (mode === 'manual') {
        setManualChecking(true);
      }

      try {
        const params = savedPhone ? `?phone=${encodeURIComponent(savedPhone)}` : '';
        const result = await fetchWithSession<BuyerOrder>(`/orders/${encodeURIComponent(code)}${params}`);
        if (prevPaymentStatus.current === 'PENDING' && result.paymentStatus === 'SUCCESS') {
          showToast('Thanh toán đã được xác nhận! Đơn hàng của bạn đã được tiếp nhận.', 'success');
        }
        prevPaymentStatus.current = result.paymentStatus;

        const prev = orderRef.current;
        const changed =
          !prev ||
          prev.status !== result.status ||
          prev.paymentStatus !== result.paymentStatus ||
          prev.shippingTrackingCode !== result.shippingTrackingCode ||
          (prev.statusEvents?.length ?? 0) !== (result.statusEvents?.length ?? 0);

        if (changed) {
          setOrder(result);
        } else if (mode === 'manual') {
          showToast('Trạng thái đơn hàng vẫn đang chờ xác nhận thanh toán.', 'info');
        }

        if (
          !bankLoadedRef.current &&
          result.paymentProvider === 'BANK_TRANSFER' &&
          result.paymentStatus !== 'SUCCESS' &&
          result.status !== 'CANCELLED'
        ) {
          bankLoadedRef.current = true;
          setBankLoading(true);
          fetchApi<BankDetails>('/payments/bank-details')
            .then((details) => {
              setBank(details);
              setQrFailed(false);
            })
            .catch(() => {
              bankLoadedRef.current = false;
              if (mode !== 'poll') setPaymentError('Chưa tải được thông tin chuyển khoản. Vui lòng thử lại.');
            })
            .finally(() => setBankLoading(false));
        }
      } catch (err) {
        if (mode !== 'poll') {
          setError(err instanceof ApiError ? err.message : 'Không tải được thông tin đơn hàng. Vui lòng thử lại.');
        }
      } finally {
        if (mode === 'manual') setManualChecking(false);
      }
    },
    [code],
  );

  useEffect(() => {
    bankLoadedRef.current = false;
    void loadOrder('initial');
  }, [code, loadOrder]);

  const pending = Boolean(
    order &&
      order.paymentStatus !== 'SUCCESS' &&
      order.paymentStatus !== 'REFUNDED' &&
      order.status !== 'CANCELLED',
  );
  const isOnlinePending = Boolean(pending && order && ONLINE_PROVIDERS.has(order.paymentProvider));

  // Silent background poll every 10s without flickering UI controls or re-fetching bank details
  useEffect(() => {
    if (!isOnlinePending) return;
    const pollId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadOrder('poll');
      }
    }, 10_000);
    return () => window.clearInterval(pollId);
  }, [isOnlinePending, loadOrder]);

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

  const timeoutMinutes = bank?.paymentTimeoutMinutes ?? 30;
  const isCancelled = order?.status === 'CANCELLED';
  const isCompleted = order?.status === 'COMPLETED';
  const isPaid = order?.paymentStatus === 'SUCCESS';
  const canCancel = Boolean(order && canCustomerCancelOrder(order) && (isCustomer || Boolean(phone)));
  const blockedHint = order ? cancelBlockedHint(order) : null;
  const canLeaveReview = Boolean(
    order && isCompleted && order.returnRequest?.status !== 'APPROVED',
  );

  // Load buyer's existing reviews once when viewing a completed order
  useEffect(() => {
    if (!isCompleted || !isCustomer || !getToken()) return;
    let active = true;
    fetchWithSession<BuyerReview[]>('/reviews/mine')
      .then((list) => {
        if (active) setMyReviews(list);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [isCompleted, isCustomer]);

  // Deduplicate reviewable products in this order (since reviews are 1 per product per user)
  const reviewableProducts = (() => {
    if (!order || !canLeaveReview) return [];
    const map = new Map<string, { productId: string; productName: string; variants: string[] }>();
    for (const item of order.items) {
      if (!item.productId) continue;
      const parts = item.productName.split(' · ');
      const baseName = parts[0] || item.productName;
      const variantLabel = parts.length > 1 ? parts.slice(1).join(' · ') : '';
      const existing = map.get(item.productId);
      if (existing) {
        if (variantLabel && !existing.variants.includes(variantLabel)) {
          existing.variants.push(variantLabel);
        }
      } else {
        map.set(item.productId, {
          productId: item.productId,
          productName: baseName,
          variants: variantLabel ? [variantLabel] : [],
        });
      }
    }
    return Array.from(map.values());
  })();

  const headerConfig = isCancelled
    ? {
        icon: XCircle,
        badgeClass: 'bg-red-50 text-store-error',
        title: 'Đơn hàng đã bị hủy',
        subtitle: 'Đơn hàng này đã hủy và tồn kho đã được hoàn lại. Bạn có thể đặt lại bất kỳ lúc nào.',
      }
    : isCompleted
      ? {
          icon: PackageCheck,
          badgeClass: 'bg-emerald-50 text-store-success',
          title: 'Giao hàng thành công',
          subtitle: 'Cảm ơn bạn đã mua sắm tại TechStore. Hãy đánh giá sản phẩm để chia sẻ trải nghiệm cùng người mua khác.',
        }
      : isOnlinePending
        ? {
            icon: Clock,
            badgeClass: 'bg-amber-50 text-amber-600',
            title: 'Đặt hàng thành công — Chờ thanh toán',
            subtitle: `Đơn hàng đang được giữ tồn kho trong ${timeoutMinutes} phút. Vui lòng hoàn tất thanh toán để cửa hàng xác nhận ngay.`,
          }
        : isPaid
          ? {
              icon: CheckCircle2,
              badgeClass: 'bg-emerald-50 text-store-success',
              title: 'Đã thanh toán thành công',
              subtitle: 'Cảm ơn bạn đã mua sắm tại TechStore. Đơn hàng đang được xử lý và chuẩn bị giao.',
            }
          : {
              icon: CheckCircle2,
              badgeClass: 'bg-emerald-50 text-store-success',
              title: 'Đặt hàng thành công',
              subtitle: 'Cảm ơn bạn đã đặt hàng tại TechStore. Bạn sẽ thanh toán khi nhận hàng.',
            };

  const HeaderIcon = headerConfig.icon;
  const vietQrSrc = bank && order ? buildVietQrUrl(bank, order) : '';

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
      <section className="store-panel space-y-6 p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-3.5">
          <div className="flex min-w-0 flex-1 items-start gap-3.5">
            {order && (
              <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${headerConfig.badgeClass}`}>
                <HeaderIcon className="h-5 w-5" aria-hidden="true" />
              </span>
            )}
            <div className="min-w-0">
              <h1 className="text-xl font-bold tracking-tight text-store-ink sm:text-2xl">
                {order ? headerConfig.title : 'Xác nhận đơn hàng'}
              </h1>
              {order && <p className="mt-1 text-sm leading-relaxed text-store-muted">{headerConfig.subtitle}</p>}
            </div>
          </div>

          {canCancel && !isOnlinePending && (
            <button
              type="button"
              onClick={() => setCancelOpen(true)}
              className="store-button-danger min-h-10 shrink-0 px-3.5 py-2 text-xs"
            >
              Hủy đơn hàng
            </button>
          )}
        </div>

        {!code ? (
          <p className="text-sm text-store-muted">Thiếu mã đơn để xem thông tin.</p>
        ) : error ? (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-store-error">{error}</p>
        ) : !order ? (
          <p role="status" className="text-sm text-store-muted">Đang xác thực đơn hàng…</p>
        ) : null}

        {/* Priority Payment Card — Shown IMMEDIATELY at the top for unpaid online orders */}
        {isOnlinePending && order?.paymentProvider === 'BANK_TRANSFER' && bank && (
          <div className="space-y-4 rounded-2xl border border-store-primary/25 bg-store-secondary/50 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-store-primary/15 pb-3">
              <div className="flex items-center gap-2">
                <QrCode className="h-4 w-4 text-store-primary" aria-hidden="true" />
                <h2 className="text-sm font-bold text-store-ink sm:text-base">Quét mã VietQR hoặc chuyển khoản nhanh</h2>
              </div>
              <PaymentCountdownBadge createdAt={order.createdAt} timeoutMinutes={timeoutMinutes} />
            </div>

            <div className="grid items-start gap-5 md:grid-cols-[216px_minmax(0,1fr)]">
              <div className="mx-auto flex w-full max-w-[216px] flex-col items-center rounded-xl border border-store-border bg-white p-3 text-center shadow-xs">
                {vietQrSrc && !qrFailed ? (
                  <img
                    src={vietQrSrc}
                    alt={`Mã VietQR thanh toán đơn ${order.orderCode}`}
                    onError={() => setQrFailed(true)}
                    className="h-auto w-full rounded-lg object-contain"
                  />
                ) : (
                  <div className="flex aspect-square w-full flex-col items-center justify-center gap-2 rounded-lg bg-store-subtle p-4 text-xs text-store-muted">
                    <QrCode className="h-8 w-8 text-store-primary/60" aria-hidden="true" />
                    <span>Chưa tải được ảnh QR. Vui lòng sao chép thông tin bên cạnh.</span>
                  </div>
                )}
                <p className="mt-2 text-[11px] leading-snug text-store-muted">
                  Mở app ngân hàng quét mã — tự điền chính xác số tiền &amp; nội dung
                </p>
              </div>

              <div className="space-y-3">
                <dl className="divide-y divide-store-border/80 rounded-xl border border-store-border bg-white px-4 text-sm">
                  <div className="flex items-center justify-between gap-3 py-2.5">
                    <dt className="text-xs text-store-muted">Ngân hàng</dt>
                    <dd className="text-right font-semibold text-store-ink">{bank.bankName}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 py-2.5">
                    <dt className="text-xs text-store-muted">Chủ tài khoản</dt>
                    <dd className="text-right font-semibold text-store-ink">{bank.accountName}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 py-2.5">
                    <dt className="text-xs text-store-muted">Số tài khoản</dt>
                    <dd className="flex items-center gap-2">
                      <span className="font-mono font-bold text-store-ink">{bank.accountNumber}</span>
                      <button
                        type="button"
                        onClick={() => void copyText(bank.accountNumber, 'số tài khoản')}
                        aria-label="Sao chép số tài khoản"
                        className="inline-flex h-7 items-center gap-1 rounded-md border border-store-primary/25 bg-store-secondary/70 px-2 text-xs font-semibold text-store-primary transition-colors hover:bg-store-primary hover:text-white"
                      >
                        <Copy className="h-3 w-3" aria-hidden="true" /> Chép
                      </button>
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 py-2.5">
                    <dt className="text-xs text-store-muted">Số tiền</dt>
                    <dd className="flex items-center gap-2">
                      <strong className="tabular-nums text-store-primary">{formatPrice(order.finalAmount)}</strong>
                      <button
                        type="button"
                        onClick={() => void copyText(String(Math.round(order.finalAmount)), 'số tiền')}
                        aria-label="Sao chép số tiền"
                        className="inline-flex h-7 items-center gap-1 rounded-md border border-store-primary/25 bg-store-secondary/70 px-2 text-xs font-semibold text-store-primary transition-colors hover:bg-store-primary hover:text-white"
                      >
                        <Copy className="h-3 w-3" aria-hidden="true" /> Chép
                      </button>
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 py-2.5">
                    <dt className="text-xs text-store-muted">Nội dung CK</dt>
                    <dd className="flex items-center gap-2">
                      <strong className="font-mono text-store-ink">{order.orderCode}</strong>
                      <button
                        type="button"
                        onClick={() => void copyText(order.orderCode, 'nội dung chuyển khoản')}
                        aria-label="Sao chép nội dung chuyển khoản"
                        className="inline-flex h-7 items-center gap-1 rounded-md border border-store-primary/25 bg-store-secondary/70 px-2 text-xs font-semibold text-store-primary transition-colors hover:bg-store-primary hover:text-white"
                      >
                        <Copy className="h-3 w-3" aria-hidden="true" /> Chép
                      </button>
                    </dd>
                  </div>
                </dl>

                <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
                  <button
                    type="button"
                    disabled={manualChecking}
                    onClick={() => void loadOrder('manual')}
                    className="store-button-primary min-h-10 px-4 py-2 text-xs"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${manualChecking ? 'animate-spin' : ''}`} aria-hidden="true" />
                    {manualChecking ? 'Đang kiểm tra…' : 'Đã chuyển khoản · Kiểm tra'}
                  </button>
                  {canCancel && (
                    <button
                      type="button"
                      onClick={() => setCancelOpen(true)}
                      className="store-button-danger min-h-10 px-3.5 py-2 text-xs"
                    >
                      Hủy đơn hàng
                    </button>
                  )}
                </div>

                <p className="inline-flex items-center gap-1.5 text-xs text-store-muted">
                  <ShieldCheck className="h-3.5 w-3.5 text-store-primary" aria-hidden="true" />
                  Hệ thống tự động kiểm tra ngầm mỗi 10 giây khi bạn mở trang này.
                </p>
              </div>
            </div>
          </div>
        )}

        {bankLoading && <p role="status" className="text-sm text-store-muted">Đang tải thông tin chuyển khoản và mã VietQR…</p>}

        {isOnlinePending && order && ['MOMO', 'VNPAY'].includes(order.paymentProvider) && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-store-primary/25 bg-store-secondary/50 p-4">
            <div className="text-sm">
              <p className="font-semibold text-store-ink">Thanh toán qua {order.paymentProvider}</p>
              <p className="text-xs text-store-muted">
                <PaymentCountdownInline createdAt={order.createdAt} timeoutMinutes={timeoutMinutes} />
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button className={buttonClass} disabled={paying} onClick={pay}>
                {paying ? 'Đang kết nối…' : 'Tiếp tục thanh toán'}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              {canCancel && (
                <button
                  type="button"
                  onClick={() => setCancelOpen(true)}
                  className="store-button-danger min-h-11 px-4 py-2.5 text-sm"
                >
                  Hủy đơn
                </button>
              )}
            </div>
          </div>
        )}

        {paymentError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-store-error">{paymentError}</p>}

        {/* Review prompt card for completed orders */}
        {canLeaveReview && reviewableProducts.length > 0 && (
          <div className="space-y-3.5 rounded-2xl border border-store-primary/25 bg-store-secondary/45 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Star className="h-4 w-4 fill-[#D49B55] text-[#D49B55]" aria-hidden="true" />
                <h2 className="text-sm font-bold text-store-ink sm:text-base">
                  Đánh giá sản phẩm bạn đã nhận
                </h2>
              </div>
              <span className="text-xs text-store-muted">
                Xác thực đã mua hàng
              </span>
            </div>

            {isCustomer ? (
              <ul className="space-y-2.5">
                {reviewableProducts.map((item) => {
                  const existing = myReviews.find((r) => r.productId === item.productId);
                  return (
                    <li
                      key={item.productId}
                      className="flex flex-col justify-between gap-3 rounded-xl border border-store-border bg-white p-3.5 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0 space-y-1">
                        <p className="font-semibold text-store-ink">{item.productName}</p>
                        {item.variants.length > 0 && (
                          <p className="text-xs text-store-muted">
                            Phiên bản: {item.variants.join(', ')}
                          </p>
                        )}
                        {existing && (
                          <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs">
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 font-semibold text-amber-800">
                              <Star className="h-3 w-3 fill-[#D49B55] text-[#D49B55]" aria-hidden="true" />
                              {existing.rating}/5 sao
                            </span>
                            <span className="truncate text-store-muted">“{existing.comment}”</span>
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setReviewTarget({ productId: item.productId, productName: item.productName })}
                        className={
                          existing
                            ? 'store-button-secondary min-h-9 shrink-0 px-3.5 py-1.5 text-xs'
                            : 'store-button-primary min-h-9 shrink-0 gap-1.5 px-4 py-1.5 text-xs'
                        }
                      >
                        <Star className={`h-3.5 w-3.5 ${existing ? 'text-[#D49B55]' : 'fill-[#D49B55] text-[#D49B55]'}`} aria-hidden="true" />
                        {existing ? 'Chỉnh sửa đánh giá' : 'Đánh giá ngay'}
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-sm text-store-muted">
                <Link href="/tai-khoan" className="store-link">
                  Đăng nhập
                </Link>{' '}
                bằng tài khoản mua hàng để gửi đánh giá sao và nhận xét cho sản phẩm.
              </p>
            )}
          </div>
        )}

        {order && <OrderSummary order={order} />}

        {!canCancel && blockedHint && (
          <p className="rounded-lg border border-store-border bg-store-subtle px-3.5 py-2.5 text-xs text-store-muted">
            {blockedHint}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-store-border pt-5">
          <div className="flex flex-wrap items-center gap-2.5">
            {isCustomer ? (
              <Link href="/tai-khoan/don-hang" className="store-button-primary">
                Xem đơn hàng của tôi <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            ) : (
              <Link
                href={code ? `${lookupLink}?orderCode=${encodeURIComponent(code)}` : lookupLink}
                className="store-button-primary"
              >
                Tra cứu đơn hàng <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            )}
            <Link href="/products" className="store-button-secondary">
              Tiếp tục mua sắm
            </Link>
          </div>
          {code && (
            <button
              type="button"
              disabled={manualChecking}
              onClick={() => void loadOrder('manual')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-store-muted transition-colors hover:text-store-ink"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${manualChecking ? 'animate-spin' : ''}`} aria-hidden="true" />
              {manualChecking ? 'Đang cập nhật…' : 'Cập nhật trạng thái'}
            </button>
          )}
        </div>
      </section>

      {cancelOpen && order && (
        <CancelOrderDialog
          order={order}
          guestPhone={phone || undefined}
          onClose={() => setCancelOpen(false)}
          onCancelled={(updated) => {
            setOrder(updated);
            setCancelOpen(false);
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
    </div>
  );
}

export default function CheckoutSuccessPage() {
  return <Suspense fallback={<StoreSkeleton label="Đang tải đơn hàng…" className="max-w-3xl" />}><Confirmation /></Suspense>;
}
