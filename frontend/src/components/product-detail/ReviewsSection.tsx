'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { Star } from 'lucide-react';
import { buttonClass, fieldClass } from '@/components/AddressFields';
import { ApiError } from '@/lib/api';
import { formatDate } from '@/lib/formatters';
import { fetchWithSession, getStoredUser, SESSION_EVENT } from '@/lib/session';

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
  const [canReview, setCanReview] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    function sync() {
      setCanReview(getStoredUser()?.role === 'CUSTOMER');
    }
    sync();
    window.addEventListener(SESSION_EVENT, sync);
    return () => window.removeEventListener(SESSION_EVENT, sync);
  }, []);

  const visible = onlyPhotos ? list.filter((item) => item.images?.length) : list;
  const avg = list.length ? (list.reduce((sum, item) => sum + item.rating, 0) / list.length).toFixed(1) : undefined;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    setSaving(true);
    setError('');
    setSent(false);
    try {
      const review = await fetchWithSession<ReviewItem>('/reviews', {
        method: 'POST',
        body: JSON.stringify({ productId, rating: Number(fields.get('rating')), comment: String(fields.get('comment')).trim() }),
      });
      setList((previous) => [review, ...previous]);
      setOnlyPhotos(false);
      setSent(true);
      form.reset();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Chưa gửi được đánh giá. Vui lòng thử lại.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-7" aria-labelledby="reviews-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="reviews-heading" className="text-xl font-bold text-slate-900">Đánh giá sản phẩm</h2>
          {avg != null && <p className="mt-1 flex items-center gap-1 text-sm text-slate-700"><Star className="h-4 w-4 fill-amber-400 text-amber-500" aria-hidden="true" /> {avg}/5 · {list.length} lượt đánh giá</p>}
        </div>
        {list.some((item) => item.images?.length) && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={onlyPhotos} onChange={(event) => setOnlyPhotos(event.target.checked)} /> Chỉ xem đánh giá có ảnh</label>}
      </div>
      {!visible.length && <p className="text-sm text-slate-600">Chưa có đánh giá.</p>}
      <ul className="divide-y divide-slate-200">
        {visible.map((review) => (
          <li key={review.id} className="space-y-3 py-4 text-sm first:pt-0">
            <div className="flex flex-wrap items-center gap-2">
              <strong>{review.authorName}</strong>
              <span className="font-medium text-slate-700">{review.rating}/5 sao</span>
              {review.isVerified && <span className="rounded bg-emerald-50 px-2 text-xs leading-5 text-emerald-800">Đã mua hàng</span>}
              <span className="text-xs text-slate-600">{formatDate(review.createdAt)}</span>
            </div>
            <p className="whitespace-pre-wrap break-words text-slate-800">{review.comment}</p>
            {Boolean(review.images?.length) && <div className="flex flex-wrap gap-2">{review.images?.map((image, i) => <img key={`${image}-${i}`} src={image} alt={`Ảnh đánh giá ${i + 1}`} loading="lazy" className="h-20 w-20 rounded-lg border border-slate-200 object-cover" />)}</div>}
            {review.staffReply && <div className="rounded-lg bg-slate-50 p-3"><p className="font-semibold text-slate-800">Phản hồi của cửa hàng</p><p className="mt-1 whitespace-pre-wrap break-words text-slate-700">{review.staffReply}</p></div>}
          </li>
        ))}
      </ul>
      {canReview ? (
        <form onSubmit={submit} className="max-w-xl space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <h3 className="font-semibold">Viết đánh giá sau khi nhận hàng</h3>
          <label className="block space-y-1 text-sm font-medium">Mức đánh giá
            <select name="rating" defaultValue="5" className={`${fieldClass} max-w-40`}>
              {[5, 4, 3, 2, 1].map((rating) => <option value={rating} key={rating}>{rating} sao</option>)}
            </select>
          </label>
          <label className="block space-y-1 text-sm font-medium">Nhận xét
            <textarea name="comment" className={fieldClass} required minLength={4} maxLength={1000} rows={3} />
          </label>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          {sent && <p role="status" className="text-sm text-emerald-700">Đã đăng đánh giá.</p>}
          <button className={buttonClass} disabled={saving}>{saving ? 'Đang gửi…' : 'Gửi đánh giá'}</button>
        </form>
      ) : <p className="text-sm text-slate-600"><Link href={`/tai-khoan?next=${encodeURIComponent(`/products/${productSlug}`)}`} className="font-semibold text-blue-700 underline">Đăng nhập</Link> để đánh giá sản phẩm đã mua.</p>}
    </section>
  );
}
