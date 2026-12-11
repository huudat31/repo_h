'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import ModelViewport from './ModelViewport';
import { getProductModelUrl } from './model-url';
import { formatPrice } from '@/lib/formatters';
import type { PreviewKind } from './appliance-previews';
import type { ShowroomProduct } from '@/lib/showroom-catalog';

const visibleSpecs: Record<PreviewKind, [string, string][]> = {
  vacuum: [['luc_hut', 'Lực hút'], ['dung_luong_pin', 'Dung lượng pin']],
  washer: [['khoi_luong_giat', 'Khối lượng giặt'], ['toc_do_vat', 'Tốc độ vắt']],
  laptop: [['cpu', 'Bộ vi xử lý'], ['ram', 'RAM']],
  television: [['kich_thuoc_man_hinh', 'Màn hình'], ['tan_so_quet', 'Tần số quét']],
  fridge: [['dung_tich', 'Dung tích'], ['ngan_dong_mem', 'Ngăn đông mềm']],
  'air-fryer': [['dung_tich', 'Dung tích'], ['cong_suat', 'Công suất']],
};
const stepButton = 'grid h-11 w-11 place-items-center rounded-lg border border-slate-200 bg-white hover:bg-slate-100';

export default function VirtualShowroom3D({ products, unavailable }: { products: ShowroomProduct[]; unavailable: boolean }) {
  const [selectedId, setSelectedId] = useState(products[0]?.id);
  const [retrying, startRetry] = useTransition();
  const router = useRouter();
  const selectedIndex = Math.max(0, products.findIndex((product) => product.id === selectedId));
  const active = products[selectedIndex];
  const retry = () => startRetry(() => router.refresh());

  function step(direction: number) {
    setSelectedId(products[(selectedIndex + direction + products.length) % products.length].id);
  }

  if (!active) return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
      <p role={unavailable ? 'alert' : 'status'} className="font-medium text-slate-800">{unavailable ? 'Chưa tải được sản phẩm trong showroom.' : 'Showroom chưa có sản phẩm đang trưng bày.'}</p>
      <div className="mt-4 flex flex-wrap gap-3">
        {unavailable && <button type="button" disabled={retrying} onClick={retry} className="rounded-lg bg-blue-700 px-4 py-2.5 font-medium text-white hover:bg-blue-800 disabled:opacity-60">{retrying ? 'Đang tải…' : 'Thử lại'}</button>}
        <Link href="/products" className="rounded-lg border border-slate-300 px-4 py-2.5 font-medium text-slate-800 hover:bg-slate-50">Xem danh mục sản phẩm</Link>
      </div>
    </div>
  );

  const variants = active.variants ?? [];
  const available = variants.length ? variants.filter((variant) => variant.stock > 0) : active.stock > 0 ? [active] : [];
  const priced = available.length ? available : variants.length ? variants : [active];
  const price = Math.min(...priced.map((item) => Math.min(item.price, item.flashPrice ?? item.price)));
  const specs = visibleSpecs[active.preview].flatMap(([key, label]) => {
    const value = active.specs?.[key];
    return (typeof value === 'string' && value.trim()) || typeof value === 'number' ? [{ label, value }] : [];
  });

  return (
    <section aria-label="Sản phẩm trưng bày" className="space-y-4">
      {unavailable && <p role="status" className="text-sm leading-6 text-slate-600">Một số sản phẩm chưa tải được. <button type="button" className="font-semibold text-blue-700 underline" disabled={retrying} onClick={retry}>{retrying ? 'Đang tải…' : 'Thử lại'}</button></p>}
      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(17rem,23rem)] lg:gap-6">
        <div className="min-w-0 space-y-3">
          <ModelViewport productName={active.name} preview={active.preview} modelUrl={getProductModelUrl(active.model3dUrl)} image={active.images[0]} />
          {products.length > 1 && (
            <div className="grid min-w-0 grid-cols-[2.75rem_minmax(0,1fr)_2.75rem] items-center gap-2" aria-label="Chọn sản phẩm trưng bày">
              <button type="button" aria-label="Sản phẩm trước" onClick={() => step(-1)} className={stepButton}><ChevronLeft size={20} aria-hidden="true" /></button>
              <div className="flex min-w-0 gap-2 overflow-x-auto p-1">
                {products.map((product) => (
                  <button type="button" key={product.id} aria-pressed={product.id === active.id} onClick={() => setSelectedId(product.id)}
                    className="min-h-11 shrink-0 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-100 aria-pressed:border-blue-700 aria-pressed:bg-blue-50 aria-pressed:text-blue-800">
                    {product.displayName}
                  </button>
                ))}
              </div>
              <button type="button" aria-label="Sản phẩm sau" onClick={() => step(1)} className={stepButton}><ChevronRight size={20} aria-hidden="true" /></button>
            </div>
          )}
        </div>
        <aside aria-label="Thông tin sản phẩm" className="min-w-0 rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
          {active.brand && <p className="text-sm font-semibold text-blue-700">{active.brand.name}</p>}
          <h2 className="mt-1 text-xl font-bold leading-tight text-slate-900 sm:text-2xl">{active.name}</h2>
          {active.category && <p className="mt-2 text-sm text-slate-600">{active.category.name}</p>}
          <div className="mt-4 border-y border-slate-200 py-4">
            <p className="text-lg font-semibold text-slate-900" aria-live="polite">{variants.length > 1 ? 'Từ ' : ''}{formatPrice(price)}</p>
            <p className="mt-1 text-sm text-slate-600">{available.length ? 'Còn hàng' : 'Tạm hết hàng'}</p>
          </div>
          {specs.length > 0 && <dl className="mt-4 space-y-2 text-sm">
            {specs.map(({ label, value }) => <div key={label} className="grid gap-0.5">
              <dt className="text-slate-600">{label}</dt>
              <dd className="break-words font-medium text-slate-800">{String(value)}</dd>
            </div>)}
          </dl>}
          {active.warrantyMonths != null && <p className="mt-4 text-sm text-slate-700">Bảo hành {active.warrantyMonths} tháng</p>}
          <Link href={`/products/${encodeURIComponent(active.slug)}`} className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-center text-sm font-semibold text-white hover:bg-blue-800">
            {variants.length && available.length ? 'Chọn phiên bản và mua' : 'Xem chi tiết sản phẩm'} <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </aside>
      </div>
    </section>
  );
}
