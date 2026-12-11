'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { buttonClass, fieldClass } from '@/components/AddressFields';
import { ApiError, fetchApi } from '@/lib/api';
import { formatDate } from '@/lib/formatters';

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
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-8 md:py-12">
      <header>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">Tra cứu bảo hành</h1>
      </header>
      <form onSubmit={submit} className="store-panel space-y-3 p-5" aria-busy={loading}>
        <label className="block space-y-1 text-sm font-medium">
          Mã serial hoặc số điện thoại nhận hàng
          <input className={fieldClass} value={keyword} onChange={(event) => setKeyword(event.target.value)} maxLength={100} required />
        </label>
        <button className={buttonClass} disabled={loading}>{loading ? 'Đang tìm…' : 'Tra cứu'}</button>
        {error && <p role="alert" className="text-sm text-store-sale">{error}</p>}
        {retry && <button type="button" className="store-button-secondary" onClick={() => void lookup(retry)}>Thử lại</button>}
      </form>
      {results.length > 0 && (
        <ul className="space-y-3">
          {results.map((item) => (
            <li key={item.id} className="space-y-2 rounded-xl border border-slate-200 bg-white p-5 text-sm">
              {item.product && <Link href={`/products/${item.product.slug}`} className="block font-semibold hover:text-blue-800">{item.product.name}</Link>}
              <p>Mã serial <strong className="font-mono">{item.serialNumber}</strong></p>
              <p>{item.statusText} · Hạn đến {formatDate(item.endDate)}</p>
              {item.daysRemaining > 0 && <p className="text-slate-600">Còn {item.daysRemaining} ngày bảo hành</p>}
            </li>
          ))}
        </ul>
      )}
      <p className="text-sm text-slate-700">Cần hỗ trợ sản phẩm đã mua? <Link href="/tai-khoan/don-hang" className="font-medium text-blue-800 underline">Mở đơn hàng để gửi yêu cầu bảo hành</Link>.</p>
    </div>
  );
}
