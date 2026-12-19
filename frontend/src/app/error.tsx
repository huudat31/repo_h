'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle, RefreshCw } from 'lucide-react';

export default function StoreError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Storefront error boundary:', error);
  }, [error]);

  return (
    <div className="mx-auto max-w-lg px-4 py-16 sm:py-24">
      <div className="store-panel space-y-4 p-7 sm:p-8">
        <span className="grid h-12 w-12 place-items-center rounded-xl bg-red-50 text-store-error">
          <AlertTriangle className="h-6 w-6" aria-hidden="true" />
        </span>
        <div className="space-y-1.5">
          <p className="store-kicker">Sự cố tạm thời</p>
          <h1 className="text-2xl font-bold tracking-tight text-store-ink">Không thể hiển thị trang này</h1>
          <p className="text-sm leading-relaxed text-store-muted">
            Đã có lỗi ngoài ý muốn trong quá trình tải dữ liệu. Bạn có thể thử tải lại trang hoặc quay về trang chủ.
          </p>
        </div>
        <div className="flex flex-wrap gap-3 pt-2">
          <button type="button" onClick={reset} className="store-button-primary">
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Thử lại
          </button>
          <Link href="/" className="store-button-secondary">
            Về trang chủ
          </Link>
        </div>
      </div>
    </div>
  );
}
