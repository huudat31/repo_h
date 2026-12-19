'use client';

import { FormEvent, useEffect, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { fieldClass } from '@/components/AddressFields';
import { showToast } from '@/components/ui/ToastProvider';
import { ApiError, fetchApi } from '@/lib/api';
import type { BuyerOrder } from '@/lib/orders';
import { fetchWithSession, getToken } from '@/lib/session';

const CANCEL_REASONS = [
  'Đặt nhầm sản phẩm hoặc số lượng',
  'Muốn thay đổi địa chỉ / số điện thoại nhận hàng',
  'Muốn đổi phương thức thanh toán',
  'Không còn nhu cầu mua sản phẩm này',
] as const;

const OTHER_REASON = '__other__';

export default function CancelOrderDialog({
  order,
  guestPhone,
  onClose,
  onCancelled,
}: {
  order: BuyerOrder;
  guestPhone?: string;
  onClose: () => void;
  onCancelled: (updated: BuyerOrder) => void;
}) {
  const [selected, setSelected] = useState<string>(CANCEL_REASONS[0]);
  const [customReason, setCustomReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [busy, onClose]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const reason = (selected === OTHER_REASON ? customReason : selected).trim();
    if (reason.length < 3) {
      setError('Vui lòng nhập lý do hủy đơn (tối thiểu 3 ký tự).');
      return;
    }

    setBusy(true);
    setError('');
    try {
      const useOwnerEndpoint = Boolean(getToken()) && (Boolean(order.userId) || !guestPhone);
      let updated: BuyerOrder;
      if (useOwnerEndpoint) {
        updated = await fetchWithSession<BuyerOrder>(`/orders/${encodeURIComponent(order.id)}/cancel`, {
          method: 'POST',
          body: JSON.stringify({ reason }),
        });
      } else {
        if (!guestPhone) {
          setError('Thiếu số điện thoại nhận hàng để xác thực hủy đơn.');
          setBusy(false);
          return;
        }
        updated = await fetchApi<BuyerOrder>(
          `/orders/${encodeURIComponent(order.orderCode)}/cancel-guest`,
          {
            method: 'POST',
            body: JSON.stringify({ phone: guestPhone, reason }),
          },
        );
      }
      showToast('Đã hủy đơn hàng. Tồn kho và mã giảm giá (nếu có) đã được hoàn lại.', 'info');
      onCancelled(updated);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Chưa thể hủy đơn lúc này. Vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-store-ink/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cancel-order-dialog-title"
      onClick={() => {
        if (!busy) onClose();
      }}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-store-border bg-store-panel p-5 shadow-2xl sm:p-6"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-50 text-store-error">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 id="cancel-order-dialog-title" className="text-lg font-bold text-store-ink">
                Hủy đơn hàng
              </h2>
              <p className="mt-0.5 font-mono text-xs font-medium text-store-muted">{order.orderCode}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Đóng hộp thoại hủy đơn"
            className="rounded-lg p-1.5 text-store-muted transition-colors hover:bg-store-subtle hover:text-store-ink disabled:opacity-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={submit} className="mt-5 space-y-4">
          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold text-store-ink">Chọn lý do hủy đơn</legend>
            <div className="space-y-2">
              {CANCEL_REASONS.map((reason) => {
                const checked = selected === reason;
                return (
                  <label
                    key={reason}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm transition-colors ${
                      checked
                        ? 'border-store-primary bg-store-secondary/50 font-medium text-store-ink'
                        : 'border-store-border bg-store-panel text-store-ink hover:border-store-border-strong'
                    }`}
                  >
                    <input
                      type="radio"
                      name="cancelReasonPreset"
                      value={reason}
                      checked={checked}
                      onChange={() => {
                        setSelected(reason);
                        setError('');
                      }}
                      className="h-4 w-4 accent-store-primary"
                    />
                    <span>{reason}</span>
                  </label>
                );
              })}

              <label
                className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm transition-colors ${
                  selected === OTHER_REASON
                    ? 'border-store-primary bg-store-secondary/50 font-medium text-store-ink'
                    : 'border-store-border bg-store-panel text-store-ink hover:border-store-border-strong'
                }`}
              >
                <input
                  type="radio"
                  name="cancelReasonPreset"
                  value={OTHER_REASON}
                  checked={selected === OTHER_REASON}
                  onChange={() => {
                    setSelected(OTHER_REASON);
                    setError('');
                  }}
                  className="h-4 w-4 accent-store-primary"
                />
                <span>Lý do khác</span>
              </label>
            </div>
          </fieldset>

          {selected === OTHER_REASON && (
            <label className="store-label">
              <span>Nhập lý do cụ thể</span>
              <textarea
                rows={3}
                maxLength={500}
                required
                placeholder="Ví dụ: Đổi ý sang mẫu khác..."
                value={customReason}
                onChange={(event) => setCustomReason(event.target.value)}
                className={fieldClass}
              />
            </label>
          )}

          <p className="rounded-lg border border-store-border bg-store-subtle px-3.5 py-2.5 text-xs leading-relaxed text-store-muted">
            Hủy đơn sẽ lập tức giải phóng tồn kho và hoàn lại mã giảm giá (nếu có). Thao tác này không thể hoàn tác.
          </p>

          {error && (
            <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-store-error">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
            <button type="button" onClick={onClose} disabled={busy} className="store-button-secondary min-h-10 px-4 py-2">
              Giữ lại đơn
            </button>
            <button type="submit" disabled={busy} className="store-button-danger min-h-10 px-4 py-2">
              {busy ? 'Đang hủy đơn…' : 'Xác nhận hủy đơn'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
