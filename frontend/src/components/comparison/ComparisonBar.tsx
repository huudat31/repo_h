'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Scale, X } from 'lucide-react';
import { buttonClass } from '@/components/AddressFields';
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
    <aside aria-label="Sản phẩm được chọn để so sánh" className="sticky bottom-0 z-30 border-t border-slate-200 bg-white px-4 shadow-[0_-3px_12px_#0f172a12]">
      <div className="mx-auto flex min-h-16 max-w-7xl flex-wrap items-center justify-between gap-2 py-2 sm:px-2">
        <p className="inline-flex items-center gap-2 text-sm font-semibold"><Scale size={17} aria-hidden="true" /> {products.length}/4 sản phẩm</p>
        <div className="flex items-center gap-2">
          <button type="button" aria-label="Xóa danh sách so sánh" onClick={clearCompare} className="grid h-11 w-11 place-items-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"><X size={18} aria-hidden="true" /></button>
          {products.length >= 2
            ? <Link href="/compare" className={`${buttonClass} min-h-11`}>So sánh</Link>
            : <span className="text-xs text-slate-600">Chọn thêm 1 sản phẩm</span>}
        </div>
      </div>
    </aside>
  );
}
