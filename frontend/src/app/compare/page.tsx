'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ImageOff, Scale, X } from 'lucide-react';
import { buttonClass } from '@/components/AddressFields';
import { SPEC_LABELS } from '@/components/ProductSpecsTable';
import Breadcrumb from '@/components/ui/Breadcrumb';
import { showToast } from '@/components/ui/ToastProvider';
import { fetchApi } from '@/lib/api';
import { addToCart, getCart, MAX_CART_QUANTITY } from '@/lib/cart-store';
import { clearCompare, getCompareList, removeFromCompare, type CompareProduct } from '@/lib/compare-store';
import { formatPrice } from '@/lib/formatters';

type LatestProduct = Omit<CompareProduct, 'image'> & {
  images?: string[];
  brand?: { name: string };
  warrantyMonths?: number;
  flashPrice?: number | null;
  isFlashSaleActive?: boolean;
  variants?: { id: string }[];
  stock?: number;
};
type Column = CompareProduct & { warrantyMonths?: number; stock?: number; needsVariant?: boolean };

const formatSpecLabel = (key: string) => SPEC_LABELS[key]?.label ?? key.replace(/_/g, ' ');
const showValue = (value: unknown) => value == null || value === '' ? '—' : typeof value === 'boolean' ? (value ? 'Có' : 'Không') : String(value);
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function ComparePage() {
  const [columns, setColumns] = useState<Column[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'cached'>('loading');
  const [onlyDifferences, setOnlyDifferences] = useState(false);

  useEffect(() => {
    let request: AbortController | undefined;
    function sync() {
      request?.abort();
      const list = getCompareList();
      const ids = list.map((product) => product.id).filter((id) => uuid.test(id));
      setColumns(list);
      if (list.length < 2) {
        setState('ready');
        return;
      }
      if (ids.length < 2) {
        setState('cached');
        return;
      }
      const controller = new AbortController();
      request = controller;
      setState('loading');
      fetchApi<{ products: LatestProduct[] }>(`/products/compare?ids=${ids.join(',')}`, { signal: controller.signal })
        .then(({ products }) => {
          if (controller.signal.aborted) return;
          const byId = new Map(products.map((product) => [product.id, product]));
          setColumns(list.map((product) => {
            const live = byId.get(product.id);
            return live ? {
              ...product, ...live,
              price: live.isFlashSaleActive && live.flashPrice != null ? live.flashPrice : live.price,
              image: live.images?.[0] || product.image,
              brandName: live.brand?.name ?? product.brandName,
              needsVariant: Boolean(live.variants?.length),
            } : product;
          }));
          setState(products.length < list.length ? 'cached' : 'ready');
        })
        .catch(() => { if (!controller.signal.aborted) setState('cached'); });
    }
    sync();
    window.addEventListener('compare_updated', sync);
    return () => { request?.abort(); window.removeEventListener('compare_updated', sync); };
  }, []);

  function add(product: Column) {
    if (product.needsVariant || product.stock == null) return;
    const quantity = getCart().find((item) => item.id === product.id)?.quantity ?? 0;
    if (quantity >= Math.min(product.stock, MAX_CART_QUANTITY)) {
      showToast('Giỏ hàng đã đạt số lượng có thể đặt.', 'error');
      return;
    }
    addToCart({ id: product.id, name: product.name, slug: product.slug, price: product.price, image: product.image });
    showToast(`Đã thêm “${product.name}” vào giỏ hàng.`, 'success');
  }

  const keys = Array.from(new Set(columns.flatMap((product) => Object.keys(product.specs ?? {}))));
  const visible = onlyDifferences
    ? keys.filter((key) => columns.some((product) => showValue(product.specs?.[key]) !== showValue(columns[0]?.specs?.[key])))
    : keys;

  return (
    <div className="mx-auto min-h-[25rem] max-w-[1400px] space-y-6 px-4 py-6 sm:px-6 sm:py-10">
      <div className="space-y-2">
        <Breadcrumb items={[{ label: 'Trang chủ', href: '/' }, { label: 'So sánh sản phẩm' }]} />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-store-ink sm:text-3xl">So sánh sản phẩm</h1>
          <div className="flex items-center gap-2">
            <Link href="/products" className="store-button-ghost text-sm">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Chọn thêm sản phẩm
            </Link>
            {columns.length > 0 && (
              <button type="button" onClick={clearCompare} className="store-button-secondary">Xóa danh sách</button>
            )}
          </div>
        </div>
      </div>

      {columns.length < 2 ? (
        <section className="store-panel flex flex-col items-start space-y-3 p-6 sm:p-8">
          {state === 'loading' ? (
            <p role="status" className="text-sm text-store-muted">Đang tải sản phẩm đã lưu…</p>
          ) : (
            <>
              <span className="grid h-12 w-12 place-items-center rounded-xl bg-store-secondary text-store-primary">
                <Scale className="h-6 w-6" aria-hidden="true" />
              </span>
              <h2 className="text-lg font-semibold text-store-ink">Chọn ít nhất 2 sản phẩm để so sánh</h2>
              <p className="max-w-lg text-sm text-store-muted">Chọn tối đa 4 thiết bị cùng danh mục để đối chiếu trực quan công suất, dung tích và mức giá.</p>
              <Link href="/products" className={buttonClass}>Xem danh mục sản phẩm</Link>
            </>
          )}
        </section>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-store-muted">
            <p><strong className="tabular-nums text-store-ink">{columns.length}</strong> sản phẩm đang so sánh</p>
            <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 font-medium text-store-ink">
              <input type="checkbox" checked={onlyDifferences} onChange={(event) => setOnlyDifferences(event.target.checked)} className="h-4 w-4 accent-store-primary" />
              Chỉ xem thông số khác nhau
            </label>
          </div>

          {state === 'cached' && (
            <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900">
              Một số thông tin dùng dữ liệu đã lưu. Mở trang chi tiết để kiểm tra giá và tồn kho mới nhất.
            </p>
          )}

          <div
            tabIndex={0}
            role="region"
            aria-label="Bảng so sánh sản phẩm, có thể cuộn ngang"
            className="store-panel overflow-auto focus-visible:outline focus-visible:outline-2 focus-visible:outline-store-primary"
          >
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-store-border">
                  <th scope="col" className="sticky left-0 z-10 w-[115px] min-w-[115px] bg-store-subtle p-3.5 text-left align-top font-semibold text-store-ink sm:min-w-44">
                    Thông tin
                  </th>
                  {columns.map((product) => (
                    <th scope="col" key={product.id} className="min-w-[180px] border-l border-store-border p-4 text-left align-top sm:min-w-[220px]">
                      <div className="flex items-start justify-between gap-2">
                        <Link href={`/products/${product.slug}`} className="grid h-16 w-16 place-items-center overflow-hidden rounded-lg bg-store-subtle p-1">
                          {product.image ? (
                            <img src={product.image} alt={product.name} className="h-full w-full object-contain mix-blend-multiply" />
                          ) : (
                            <ImageOff aria-label={product.name} className="h-5 w-5 text-store-muted/60" />
                          )}
                        </Link>
                        <button
                          type="button"
                          aria-label={`Bỏ so sánh ${product.name}`}
                          className="grid h-11 w-11 place-items-center rounded-lg text-store-muted hover:bg-store-subtle hover:text-store-ink"
                          onClick={() => removeFromCompare(product.id)}
                        >
                          <X className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                      {product.brandName && <p className="mt-2.5 text-xs font-medium text-store-muted">{product.brandName}</p>}
                      <Link className="mt-0.5 block text-sm font-semibold text-store-ink hover:text-store-primary hover:underline" href={`/products/${product.slug}`}>
                        {product.name}
                      </Link>
                      {product.needsVariant ? (
                        <Link href={`/products/${product.slug}`} className="store-button-soft mt-3 min-h-10 py-1.5 text-xs">Chọn phiên bản</Link>
                      ) : product.stock === 0 ? (
                        <p className="mt-3 text-xs font-medium text-store-muted">Tạm hết hàng</p>
                      ) : (
                        product.stock != null && (
                          <button className="store-button-soft mt-3 min-h-10 py-1.5 text-xs" type="button" onClick={() => add(product)}>
                            Thêm vào giỏ
                          </button>
                        )
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-store-border">
                {[
                  { key: 'price', label: 'Giá bán', value: (product: Column) => formatPrice(product.price), bold: true },
                  { key: 'warranty', label: 'Bảo hành', value: (product: Column) => product.warrantyMonths == null ? '—' : `${product.warrantyMonths} tháng`, bold: false },
                  ...visible.map((key) => ({ key, label: formatSpecLabel(key), value: (product: Column) => showValue(product.specs?.[key]), bold: false })),
                ].map((row) => (
                  <tr key={row.key} className="hover:bg-store-surface/60">
                    <th scope="row" className="sticky left-0 z-10 bg-store-subtle p-3.5 text-left font-semibold text-store-ink">{row.label}</th>
                    {columns.map((product) => (
                      <td key={product.id} className={`border-l border-store-border p-3.5 ${row.bold ? 'font-bold tabular-nums text-store-sale' : 'text-store-ink'}`}>
                        {row.value(product)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
