'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Scale, X } from 'lucide-react';
import { clearCompare, getCompareList, type CompareProduct } from '@/lib/compare-store';

const hiddenPaths = ['/compare', '/checkout', '/showroom', '/portal', '/admin'];

export default function ComparisonBar() {
  const path = usePathname();
  const [products, setProducts] = useState<CompareProduct[]>([]);

  useEffect(() => {
    const sync = () => setProducts(getCompareList());
    sync();
    window.addEventListener('compare_updated', sync);
    return () => window.removeEventListener('compare_updated', sync);
  }, []);

  if (!products.length || hiddenPaths.some((item) => path === item || path.startsWith(item + '/'))) return null;

  return (
    <aside
      aria-label="Sản phẩm được chọn để so sánh"
      className="sticky bottom-0 z-30 border-t border-store-border-strong bg-white/95 px-4 shadow-[0_-4px_16px_rgba(24,37,32,0.06)] backdrop-blur-sm"
    >
      <div className="mx-auto flex min-h-16 max-w-[1400px] flex-wrap items-center justify-between gap-3 py-2.5 sm:px-2">
        <div className="flex items-center gap-3">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-store-secondary text-store-primary">
            <Scale className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <p className="text-sm font-semibold text-store-ink">So sánh thiết bị ({products.length}/4)</p>
            <p className="hidden text-xs text-store-muted sm:block">
              {products.map((item) => item.name).slice(0, 2).join(' · ')}
              {products.length > 2 ? ` +${products.length - 2}` : ''}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Xóa danh sách so sánh"
            onClick={clearCompare}
            className="grid h-11 w-11 place-items-center rounded-lg border border-store-border-strong text-store-muted transition-colors hover:bg-store-subtle hover:text-store-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
          {products.length >= 2 ? (
            <Link href="/compare" className="store-button-primary">So sánh ngay</Link>
          ) : (
            <span className="rounded-lg bg-store-subtle px-3 py-2 text-xs font-medium text-store-muted">Chọn thêm 1 sản phẩm</span>
          )}
        </div>
      </div>
    </aside>
  );
}
