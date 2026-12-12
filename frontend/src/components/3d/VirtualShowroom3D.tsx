'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, ShieldCheck } from 'lucide-react';
import ModelViewport from './ModelViewport';
import { getProductModelUrl } from './model-url';
import StatusBadge from '@/components/ui/StatusBadge';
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

const stepButton =
  'grid h-11 w-11 place-items-center rounded-lg border border-store-border-strong bg-white text-store-ink transition-colors hover:border-store-primary/40 hover:bg-store-secondary/70 hover:text-store-primary';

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

  if (!active) {
    return (
      <div className="store-panel space-y-4 p-6 sm:p-8">
        <p role={unavailable ? 'alert' : 'status'} className="font-medium text-store-ink">
          {unavailable ? 'Chưa tải được sản phẩm trong showroom.' : 'Showroom chưa có sản phẩm đang trưng bày.'}
        </p>
        <div className="flex flex-wrap gap-3">
          {unavailable && (
            <button type="button" disabled={retrying} onClick={retry} className="store-button-primary">
              {retrying ? 'Đang tải…' : 'Thử lại'}
            </button>
          )}
          <Link href="/products" className="store-button-secondary">Xem danh mục sản phẩm</Link>
        </div>
      </div>
    );
  }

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
      {unavailable && (
        <p role="status" className="text-sm text-store-muted">
          Một số sản phẩm chưa tải được.{' '}
          <button type="button" className="store-link" disabled={retrying} onClick={retry}>
            {retrying ? 'Đang tải…' : 'Thử lại'}
          </button>
        </p>
      )}

      <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,23.5rem)] lg:gap-6">
        <div className="min-w-0 space-y-3">
          <ModelViewport
            productName={active.name}
            preview={active.preview}
            modelUrl={getProductModelUrl(active.model3dUrl)}
            image={active.images[0]}
          />

          {products.length > 1 && (
            <div className="grid min-w-0 grid-cols-[2.75rem_minmax(0,1fr)_2.75rem] items-center gap-2" aria-label="Chọn sản phẩm trưng bày">
              <button type="button" aria-label="Sản phẩm trước" onClick={() => step(-1)} className={stepButton}>
                <ChevronLeft className="h-5 w-5" aria-hidden="true" />
              </button>
              <div className="flex min-w-0 gap-2 overflow-x-auto p-1">
                {products.map((product) => (
                  <button
                    type="button"
                    key={product.id}
                    aria-pressed={product.id === active.id}
                    onClick={() => setSelectedId(product.id)}
                    className="min-h-11 shrink-0 whitespace-nowrap rounded-lg border border-store-border bg-white px-3.5 text-sm font-medium text-store-ink transition-colors duration-150 hover:border-store-primary/40 hover:bg-store-secondary/60 aria-pressed:border-store-primary aria-pressed:bg-store-primary aria-pressed:text-white"
                  >
                    {product.displayName}
                  </button>
                ))}
              </div>
              <button type="button" aria-label="Sản phẩm sau" onClick={() => step(1)} className={stepButton}>
                <ChevronRight className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        <aside aria-label="Thông tin sản phẩm" className="store-panel min-w-0 space-y-4 p-5 sm:p-6">
          <div>
            {active.brand && <p className="store-kicker">{active.brand.name}</p>}
            <h2 className="mt-1.5 text-xl font-bold leading-snug text-store-ink">{active.name}</h2>
            {active.category && <p className="mt-1.5 text-xs text-store-muted">{active.category.name}</p>}
          </div>

          <div className="space-y-2 border-y border-store-border py-4">
            <p className="text-xl font-bold tabular-nums text-store-ink" aria-live="polite">
              {variants.length > 1 ? 'Từ ' : ''}{formatPrice(price)}
            </p>
            <StatusBadge tone={available.length ? 'success' : 'neutral'}>
              {available.length ? 'Còn hàng' : 'Tạm hết hàng'}
            </StatusBadge>
          </div>

          {specs.length > 0 && (
            <dl className="space-y-2.5 text-sm">
              {specs.map(({ label, value }) => (
                <div key={label} className="grid gap-0.5">
                  <dt className="text-xs text-store-muted">{label}</dt>
                  <dd className="break-words font-medium text-store-ink">{String(value)}</dd>
                </div>
              ))}
            </dl>
          )}

          {active.warrantyMonths != null && (
            <p className="flex items-center gap-2 rounded-lg bg-store-subtle px-3 py-2 text-xs font-medium text-store-ink">
              <ShieldCheck className="h-4 w-4 text-store-primary" aria-hidden="true" />
              Bảo hành {active.warrantyMonths} tháng chính hãng
            </p>
          )}

          <Link href={`/products/${encodeURIComponent(active.slug)}`} className="store-button-primary w-full">
            {variants.length && available.length ? 'Chọn phiên bản và mua' : 'Xem chi tiết sản phẩm'}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </aside>
      </div>
    </section>
  );
}
