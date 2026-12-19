'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { Star } from 'lucide-react';
import { buttonClass, fieldClass } from '@/components/AddressFields';
import StatusBadge from '@/components/ui/StatusBadge';
import { showToast } from '@/components/ui/ToastProvider';
import { ApiError } from '@/lib/api';
import { formatDate } from '@/lib/formatters';
import { fetchWithSession, getStoredUser, isOperatorRole, operatorHomeFor, SESSION_EVENT, type SessionUser } from '@/lib/session';

export type ReviewItem = {
  id: string;
  authorName: string;
  rating: number;
  comment: string;
  images?: string[];
  isVerified?: boolean;
  createdAt: string;
  staffReply?: string | null;
  staffReplyAt?: string | null;
};

export default function ReviewsSection({ productId, productSlug, reviews }: {
  productId: string;
  productSlug: string;
  reviews: ReviewItem[];
}) {
  const [list, setList] = useState(reviews);
  const [onlyPhotos, setOnlyPhotos] = useState(false);
  const [userRole, setUserRole] = useState<SessionUser['role'] | null>(null);
  const [rating, setRating] = useState(5);
  const [hoveredStar, setHoveredStar] = useState(0);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    function sync() {
      setUserRole(getStoredUser()?.role ?? null);
    }
    sync();
    window.addEventListener(SESSION_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(SESSION_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const canReview = userRole === 'CUSTOMER';
  const operatorHome = operatorHomeFor(userRole);

  const visible = onlyPhotos ? list.filter((item) => item.images?.length) : list;
  const avg = list.length ? (list.reduce((sum, item) => sum + item.rating, 0) / list.length).toFixed(1) : undefined;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    setSaving(true);
    setError('');
    try {
      const review = await fetchWithSession<ReviewItem>('/reviews', {
        method: 'POST',
        body: JSON.stringify({ productId, rating, comment: String(fields.get('comment')).trim() }),
      });
      setList((previous) => [review, ...previous.filter((item) => item.id !== review.id)]);
      setOnlyPhotos(false);
      setRating(5);
      form.reset();
      showToast('Đã đăng đánh giá sản phẩm.', 'success');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Chưa gửi được đánh giá. Vui lòng thử lại.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="store-panel space-y-6 p-5 sm:p-8" aria-labelledby="reviews-heading">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-store-border pb-4">
        <div>
          <h2 id="reviews-heading" className="text-xl font-bold text-store-ink">Đánh giá sản phẩm</h2>
          {avg != null && (
            <p className="mt-1 flex items-center gap-1.5 text-sm text-store-muted">
              <Star className="h-4 w-4 fill-[#D49B55] text-[#D49B55]" aria-hidden="true" />
              <strong className="tabular-nums text-store-ink">{avg}/5</strong> · {list.length} lượt đánh giá
            </p>
          )}
        </div>
        {list.some((item) => item.images?.length) && (
          <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium text-store-ink">
            <input type="checkbox" checked={onlyPhotos} onChange={(event) => setOnlyPhotos(event.target.checked)} className="h-4 w-4 accent-store-primary" />
            Chỉ xem đánh giá có ảnh
          </label>
        )}
      </div>

      {!visible.length && <p className="text-sm text-store-muted">Chưa có đánh giá nào cho sản phẩm này.</p>}

      <ul className="divide-y divide-store-border">
        {visible.map((review) => (
          <li key={review.id} className="space-y-3 py-5 text-sm first:pt-0 last:pb-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <strong className="text-store-ink">{review.authorName}</strong>
              <span className="inline-flex items-center gap-1 font-semibold tabular-nums text-store-ink">
                <Star className="h-3.5 w-3.5 fill-[#D49B55] text-[#D49B55]" aria-hidden="true" />
                {review.rating}/5
              </span>
              {review.isVerified && <StatusBadge tone="success">Đã mua hàng</StatusBadge>}
              <span className="text-xs text-store-muted">{formatDate(review.createdAt)}</span>
            </div>
            <p className="whitespace-pre-wrap break-words leading-relaxed text-store-ink">{review.comment}</p>
            {Boolean(review.images?.length) && (
              <div className="flex flex-wrap gap-2">
                {review.images?.map((image, i) => (
                  <img key={`${image}-${i}`} src={image} alt={`Ảnh đánh giá ${i + 1}`} loading="lazy" className="h-20 w-20 rounded-lg border border-store-border bg-store-subtle object-cover" />
                ))}
              </div>
            )}
            {review.staffReply && (
              <div className="rounded-lg border border-store-border bg-store-subtle p-3.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-store-primary">Phản hồi từ TechStore</p>
                <p className="mt-1 whitespace-pre-wrap break-words text-sm text-store-ink">{review.staffReply}</p>
              </div>
            )}
          </li>
        ))}
      </ul>

      {canReview ? (
        <form onSubmit={submit} className="max-w-xl space-y-4 rounded-xl border border-store-border bg-store-surface p-5">
          <h3 className="text-base font-semibold text-store-ink">Viết đánh giá sau khi nhận hàng</h3>
          <div className="space-y-1.5">
            <span className="text-sm font-medium text-store-ink">Mức đánh giá</span>
            <div
              className="flex items-center gap-1"
              role="radiogroup"
              aria-label="Chọn số sao đánh giá"
              onMouseLeave={() => setHoveredStar(0)}
            >
              {[1, 2, 3, 4, 5].map((star) => {
                const filled = star <= (hoveredStar || rating);
                return (
                  <button
                    key={star}
                    type="button"
                    role="radio"
                    aria-checked={rating === star}
                    aria-label={`${star} sao`}
                    onMouseEnter={() => setHoveredStar(star)}
                    onClick={() => setRating(star)}
                    className="rounded-md p-1 transition-transform hover:scale-110"
                  >
                    <Star
                      className={`h-6 w-6 ${
                        filled ? 'fill-[#D49B55] text-[#D49B55]' : 'fill-transparent text-store-border-strong'
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
              <span className="ml-2 text-sm font-semibold tabular-nums text-store-ink">
                {hoveredStar || rating}/5 sao
              </span>
            </div>
          </div>
          <label className="store-label">
            <span>Nhận xét</span>
            <textarea name="comment" className={fieldClass} required minLength={4} maxLength={1000} rows={3} placeholder="Chia sẻ trải nghiệm thực tế sau khi sử dụng sản phẩm…" />
          </label>
          {error && <p role="alert" className="text-sm text-store-error">{error}</p>}
          <button className={buttonClass} disabled={saving}>{saving ? 'Đang gửi…' : 'Gửi đánh giá'}</button>
        </form>
      ) : isOperatorRole(userRole) && operatorHome ? (
        <p className="text-sm text-store-muted">
          Tài khoản nội bộ không gửi đánh giá mua hàng. Bạn có thể phản hồi hoặc kiểm duyệt đánh giá tại{' '}
          <Link href={operatorHome} className="store-link">
            {userRole === 'ADMIN' ? 'Trang quản trị' : 'Trang vận hành'}
          </Link>
          .
        </p>
      ) : (
        <p className="text-sm text-store-muted">
          <Link href={`/tai-khoan?next=${encodeURIComponent(`/products/${productSlug}`)}`} className="store-link">
            Đăng nhập
          </Link>{' '}
          để viết đánh giá cho sản phẩm bạn đã mua.
        </p>
      )}
    </section>
  );
}
