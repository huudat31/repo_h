'use client';

import { FormEvent, useEffect, useState } from 'react';
import { CheckCircle2, Star, X } from 'lucide-react';
import { buttonClass, fieldClass } from '@/components/AddressFields';
import StatusBadge from '@/components/ui/StatusBadge';
import { showToast } from '@/components/ui/ToastProvider';
import { ApiError } from '@/lib/api';
import { fetchWithSession } from '@/lib/session';

export type BuyerReview = {
  id: string;
  productId: string;
  rating: number;
  comment: string;
  staffReply?: string | null;
  createdAt: string;
};

const RATING_LABELS: Record<number, string> = {
  1: 'Rất không hài lòng',
  2: 'Chưa hài lòng',
  3: 'Bình thường',
  4: 'Hài lòng',
  5: 'Tuyệt vời!',
};

const QUICK_CHIPS = [
  'Sản phẩm chính hãng, đúng mô tả',
  'Đóng gói cẩn thận, giao hàng nhanh',
  'Hoạt động êm ái, dễ sử dụng',
  'Nhân viên hỗ trợ nhiệt tình',
] as const;

export default function ReviewOrderItemDialog({
  productId,
  productName,
  existingReview,
  onClose,
  onSaved,
}: {
  productId: string;
  productName: string;
  existingReview?: BuyerReview;
  onClose: () => void;
  onSaved: (review: BuyerReview) => void;
}) {
  const [rating, setRating] = useState(existingReview?.rating ?? 5);
  const [hovered, setHovered] = useState(0);
  const [comment, setComment] = useState(existingReview?.comment ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [busy, onClose]);

  function addChip(chip: string) {
    setComment((prev) => {
      const trimmed = prev.trim();
      if (trimmed.toLowerCase().includes(chip.toLowerCase())) return prev;
      return trimmed ? `${trimmed}. ${chip}` : chip;
    });
    setError('');
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleaned = comment.trim();
    if (cleaned.length < 3) {
      setError('Vui lòng nhập nhận xét tối thiểu 3 ký tự.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const saved = await fetchWithSession<BuyerReview>('/reviews', {
        method: 'POST',
        body: JSON.stringify({ productId, rating, comment: cleaned }),
      });
      showToast(
        existingReview ? 'Đã cập nhật đánh giá sản phẩm.' : 'Cảm ơn bạn đã đánh giá sản phẩm!',
        'success',
      );
      onSaved(saved);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Chưa thể gửi đánh giá lúc này. Vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  }

  const activeStar = hovered || rating;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-store-ink/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="review-dialog-title"
      onClick={() => {
        if (!busy) onClose();
      }}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-store-border bg-store-panel p-5 shadow-2xl sm:p-6"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="review-dialog-title" className="text-lg font-bold text-store-ink">
                {existingReview ? 'Chỉnh sửa đánh giá' : 'Đánh giá sản phẩm'}
              </h2>
              <StatusBadge tone="success">
                <span className="inline-flex items-center gap-1">
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                  Đã mua hàng
                </span>
              </StatusBadge>
            </div>
            <p className="text-sm font-medium text-store-muted">{productName}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Đóng hộp thoại đánh giá"
            className="rounded-lg p-1.5 text-store-muted transition-colors hover:bg-store-subtle hover:text-store-ink disabled:opacity-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={submit} className="mt-5 space-y-5">
          {/* Interactive 5-Star Rating */}
          <div className="rounded-xl border border-store-border bg-store-surface/70 p-4 text-center">
            <p className="text-xs font-semibold uppercase tracking-wider text-store-muted">
              Mức độ hài lòng của bạn
            </p>
            <div
              className="mt-2.5 flex items-center justify-center gap-1.5"
              role="radiogroup"
              aria-label="Chọn số sao đánh giá"
              onMouseLeave={() => setHovered(0)}
            >
              {[1, 2, 3, 4, 5].map((star) => {
                const filled = star <= activeStar;
                return (
                  <button
                    key={star}
                    type="button"
                    role="radio"
                    aria-checked={rating === star}
                    aria-label={`${star} sao - ${RATING_LABELS[star]}`}
                    onMouseEnter={() => setHovered(star)}
                    onClick={() => setRating(star)}
                    className="rounded-lg p-1 transition-transform hover:scale-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-store-primary"
                  >
                    <Star
                      className={`h-8 w-8 transition-colors ${
                        filled
                          ? 'fill-[#D49B55] text-[#D49B55]'
                          : 'fill-transparent text-store-border-strong'
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-sm font-semibold text-store-ink">
              {activeStar}/5 sao · {RATING_LABELS[activeStar]}
            </p>
          </div>

          {/* Quick Suggestion Chips */}
          <div className="space-y-2">
            <p className="text-xs font-medium text-store-muted">Gợi ý nhận xét nhanh (bấm để thêm):</p>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_CHIPS.map((chip) => {
                const used = comment.toLowerCase().includes(chip.toLowerCase());
                return (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => addChip(chip)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                      used
                        ? 'border-store-primary/40 bg-store-secondary text-store-primary'
                        : 'border-store-border bg-store-panel text-store-muted hover:border-store-primary/40 hover:text-store-ink'
                    }`}
                  >
                    + {chip}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="store-label">
            <span>Nhận xét của bạn</span>
            <textarea
              rows={4}
              required
              minLength={3}
              maxLength={1000}
              placeholder="Chia sẻ trải nghiệm thực tế về chất lượng, độ bền, đóng gói hoặc dịch vụ giao hàng…"
              value={comment}
              onChange={(event) => {
                setComment(event.target.value);
                setError('');
              }}
              className={fieldClass}
            />
          </label>

          {error && (
            <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-store-error">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
            <button type="button" onClick={onClose} disabled={busy} className="store-button-secondary min-h-10 px-4 py-2">
              Để sau
            </button>
            <button type="submit" disabled={busy} className={`${buttonClass} min-h-10 px-5 py-2`}>
              {busy ? 'Đang gửi…' : existingReview ? 'Cập nhật đánh giá' : 'Gửi đánh giá'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
