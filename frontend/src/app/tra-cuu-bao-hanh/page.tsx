'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';
import { buttonClass, fieldClass } from '@/components/AddressFields';
import Breadcrumb from '@/components/ui/Breadcrumb';
import StatusBadge from '@/components/ui/StatusBadge';
import { ApiError, fetchApi } from '@/lib/api';
import { formatDateOnly } from '@/lib/formatters';

type Warranty = {
  id: string;
  serialNumber: string;
  statusText: string;
  endDate: string;
  daysRemaining: number;
  product?: { name: string; slug: string; warrantyMonths: number };
};

export default function WarrantyLookupPage() {
  const [keyword, setKeyword] = useState('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<Warranty[]>([]);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState('');

  async function lookup(clean: string) {
    if (!clean || loading) return;
    setRetry('');
    setLoading(true);
    setError('');
    setResults([]);
    try {
      const data = await fetchApi<Warranty[]>(`/warranty/lookup?keyword=${encodeURIComponent(clean)}`);
      if (data.length === 0) setError('Không tìm thấy thông tin bảo hành.');
      setResults(data);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setError('Không tìm thấy thông tin bảo hành. Hãy kiểm tra mã serial hoặc số điện thoại.');
      } else {
        setError(err instanceof ApiError ? err.message : 'Chưa thể tra cứu bảo hành. Vui lòng thử lại.');
        if (!(err instanceof ApiError) || err.status >= 500) setRetry(clean);
      }
    } finally {
      setLoading(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void lookup(keyword.trim());
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6 md:py-12">
      <Breadcrumb items={[{ label: 'Trang chủ', href: '/' }, { label: 'Tra cứu bảo hành' }]} />

      <div className="space-y-1.5">
        <p className="store-kicker">Hậu mãi chính hãng</p>
        <h1 className="text-2xl font-bold tracking-tight text-store-ink sm:text-3xl">Tra cứu bảo hành</h1>
        <p className="text-sm leading-relaxed text-store-muted">
          Kiểm tra thời hạn bảo hành điện tử theo mã serial thiết bị hoặc số điện thoại nhận hàng.
        </p>
      </div>

      <form onSubmit={submit} className="store-panel space-y-4 p-5 sm:p-6" aria-busy={loading}>
        <label className="store-label">
          Mã serial hoặc số điện thoại nhận hàng
          <input
            className={fieldClass}
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
            maxLength={100}
            required
          />
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <button className={`${buttonClass} gap-2`} disabled={loading}>
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            {loading ? 'Đang tìm…' : 'Tra cứu'}
          </button>
          {retry && (
            <button type="button" className="store-button-secondary" onClick={() => void lookup(retry)}>
              Thử lại
            </button>
          )}
        </div>
        {error && (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-store-error">
            {error}
          </p>
        )}
      </form>

      {results.length > 0 && (
        <ul className="space-y-3">
          {results.map((item) => (
            <li key={item.id} className="store-panel space-y-2.5 p-5 text-sm">
              <div className="flex flex-wrap items-start justify-between gap-2">
                {item.product ? (
                  <Link href={`/products/${item.product.slug}`} className="text-base font-semibold text-store-ink hover:text-store-primary">
                    {item.product.name}
                  </Link>
                ) : (
                  <span className="text-base font-semibold text-store-ink">Thiết bị bảo hành</span>
                )}
                <StatusBadge tone={item.daysRemaining > 0 ? 'success' : 'neutral'}>
                  {item.statusText}
                </StatusBadge>
              </div>
              <p className="text-store-muted">
                Mã serial: <strong className="font-mono text-store-ink">{item.serialNumber}</strong>
              </p>
              <p className="text-store-ink">
                Hạn bảo hành đến <strong>{formatDateOnly(item.endDate)}</strong>
                {item.daysRemaining > 0 && (
                  <span className="text-store-muted"> · Còn {item.daysRemaining} ngày</span>
                )}
              </p>
            </li>
          ))}
        </ul>
      )}

      <div className="store-panel-subtle p-4 text-sm text-store-muted">
        Cần hỗ trợ sản phẩm đã mua?{' '}
        <Link href="/tai-khoan/don-hang" className="store-link">
          Mở đơn hàng để gửi yêu cầu bảo hành
        </Link>
        .
      </div>
    </div>
  );
}
