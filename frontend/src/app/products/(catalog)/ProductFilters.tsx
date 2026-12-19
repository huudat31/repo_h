'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Check, ChevronDown, SlidersHorizontal, Star, Zap } from 'lucide-react';

export type Facets = {
  brands: { name: string; slug: string; count?: number }[];
  categories: { id: string; name: string; parentId?: string | null }[];
};

const sortOptions = [
  ['newest', 'Mới nhất'],
  ['best_selling', 'Bán chạy'],
  ['price_asc', 'Giá thấp → cao'],
  ['price_desc', 'Giá cao → thấp'],
  ['rating_desc', 'Đánh giá cao'],
] as const;

const pricePresets = [
  { label: 'Dưới 1 triệu', min: '', max: '1000000' },
  { label: '1 – 3 triệu', min: '1000000', max: '3000000' },
  { label: '3 – 10 triệu', min: '3000000', max: '10000000' },
  { label: 'Trên 10 triệu', min: '10000000', max: '' },
] as const;

function buildUrl(initial: Record<string, string>, patch: Record<string, string | null>) {
  const next = new URLSearchParams(initial);
  next.delete('page');
  for (const [key, value] of Object.entries(patch)) {
    if (!value) next.delete(key);
    else next.set(key, value);
  }
  return next.size ? `/products?${next}` : '/products';
}

export function ProductSort({ initial }: { initial: Record<string, string> }) {
  const router = useRouter();
  const currentSort = initial.sort ?? 'newest';

  function selectSort(value: string) {
    router.push(buildUrl(initial, { sort: value === 'newest' ? null : value }));
  }

  return (
    <>
      {/* Desktop segmented sort pills */}
      <div className="hidden items-center gap-1 md:flex" role="group" aria-label="Sắp xếp sản phẩm">
        {sortOptions.map(([value, label]) => {
          const active = currentSort === value;
          return (
            <button
              key={value}
              type="button"
              onClick={() => selectSort(value)}
              className={`h-8 rounded-full px-3 text-xs font-semibold transition-all duration-150 ${
                active
                  ? 'bg-store-ink text-white shadow-sm'
                  : 'text-store-muted hover:bg-store-subtle hover:text-store-ink'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* Mobile compact select */}
      <label className="flex items-center gap-2 text-xs font-medium text-store-muted md:hidden">
        <span>Sắp xếp</span>
        <select
          aria-label="Sắp xếp theo"
          className="h-9 rounded-lg border border-store-border-strong bg-white px-2.5 text-xs font-semibold text-store-ink focus:border-store-primary focus:outline-none"
          value={currentSort}
          onChange={(e) => selectSort(e.target.value)}
        >
          {sortOptions.map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
      </label>
    </>
  );
}

export default function ProductFilters({ initial, facets }: { initial: Record<string, string>; facets?: Facets }) {
  const router = useRouter();
  const [expanded, setExpanded] = useState(false);
  const [showAllBrands, setShowAllBrands] = useState(false);
  const [error, setError] = useState('');

  const activeCount = Object.keys(initial).filter((key) => !['search', 'sort', 'page'].includes(key)).length;
  const brands = facets?.brands ?? [];
  const visibleBrands = showAllBrands ? brands : brands.slice(0, 8);

  const categories = facets?.categories ?? [];
  const topCategories = categories.filter((c) => !c.parentId);
  const childrenByParent = new Map<string, typeof categories>();
  for (const c of categories) {
    if (c.parentId) {
      const list = childrenByParent.get(c.parentId) ?? [];
      list.push(c);
      childrenByParent.set(c.parentId, list);
    }
  }

  function applyPatch(patch: Record<string, string | null>) {
    setError('');
    setExpanded(false);
    router.push(buildUrl(initial, patch));
  }

  function submitRanges(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const minPrice = String(form.get('minPrice') ?? '').trim();
    const maxPrice = String(form.get('maxPrice') ?? '').trim();
    const minPower = String(form.get('minPower') ?? '').trim();
    const maxPower = String(form.get('maxPower') ?? '').trim();

    if (minPrice && maxPrice && Number(minPrice) > Number(maxPrice)) {
      setError('Giá tối thiểu phải nhỏ hơn hoặc bằng giá tối đa.');
      return;
    }
    if (minPower && maxPower && Number(minPower) > Number(maxPower)) {
      setError('Công suất tối thiểu phải nhỏ hơn hoặc bằng công suất tối đa.');
      return;
    }

    applyPatch({
      minPrice: minPrice || null,
      maxPrice: maxPrice || null,
      minPower: minPower || null,
      maxPower: maxPower || null,
    });
  }

  const inputClass =
    'h-9 w-full min-w-0 rounded-lg border border-store-border-strong bg-store-surface/70 px-2.5 text-xs text-store-ink placeholder:text-store-muted/70 focus:border-store-primary focus:bg-white focus:outline-none focus:ring-2 focus:ring-store-primary/15';

  return (
    <aside className="rounded-2xl border border-store-border/90 bg-white lg:sticky lg:top-28">
      {/* Mobile collapsible header */}
      <button
        type="button"
        className="flex min-h-12 w-full items-center justify-between gap-3 px-4 py-3 text-sm font-semibold text-store-ink lg:hidden"
        aria-expanded={expanded}
        aria-controls="product-filters"
        onClick={() => setExpanded(!expanded)}
      >
        <span className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-store-primary" aria-hidden="true" />
          Bộ lọc sản phẩm
          {activeCount > 0 && (
            <span className="rounded-full bg-store-ink px-2 py-0.5 text-[11px] font-semibold text-white">
              {activeCount}
            </span>
          )}
        </span>
        <ChevronDown
          className={`h-4 w-4 text-store-muted transition-transform ${expanded ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {/* Desktop clean header */}
      <div className="hidden items-center justify-between border-b border-store-border/80 px-4 py-3.5 lg:flex">
        <h2 className="flex items-center gap-2 text-sm font-bold tracking-tight text-store-ink">
          <SlidersHorizontal className="h-4 w-4 text-store-primary" aria-hidden="true" />
          Bộ lọc
        </h2>
        {(activeCount > 0 || initial.search) && (
          <Link href="/products" className="text-xs font-semibold text-store-primary hover:underline underline-offset-4">
            Đặt lại
          </Link>
        )}
      </div>

      <div
        id="product-filters"
        className={`${expanded ? 'block' : 'hidden'} divide-y divide-store-border/75 text-sm lg:block`}
      >
        {/* 1. Quick toggles */}
        <div className="space-y-2 p-4">
          <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-store-muted">Lọc nhanh</p>
          <div className="flex flex-col gap-1.5">
            <button
              type="button"
              onClick={() => applyPatch({ onSale: initial.onSale === 'true' ? null : 'true' })}
              className={`flex h-9 w-full items-center justify-between rounded-xl border px-3 text-xs font-semibold transition-colors ${
                initial.onSale === 'true'
                  ? 'border-store-sale/30 bg-red-50 text-store-sale'
                  : 'border-store-border bg-white text-store-ink hover:border-store-border-strong hover:bg-store-surface'
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                Đang giảm giá / Flash Sale
              </span>
              {initial.onSale === 'true' && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
            </button>
            <button
              type="button"
              onClick={() => applyPatch({ hasInverter: initial.hasInverter === 'true' ? null : 'true' })}
              className={`flex h-9 w-full items-center justify-between rounded-xl border px-3 text-xs font-semibold transition-colors ${
                initial.hasInverter === 'true'
                  ? 'border-store-primary/35 bg-store-secondary text-store-primary'
                  : 'border-store-border bg-white text-store-ink hover:border-store-border-strong hover:bg-store-surface'
              }`}
            >
              <span>Công nghệ Inverter</span>
              {initial.hasInverter === 'true' && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
            </button>
          </div>
        </div>

        {/* 2. Price presets + custom range */}
        <div className="space-y-3 p-4">
          <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-store-muted">Khoảng giá</p>
          <div className="grid grid-cols-2 gap-1.5">
            {pricePresets.map((preset) => {
              const active = (initial.minPrice ?? '') === preset.min && (initial.maxPrice ?? '') === preset.max;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() =>
                    applyPatch(
                      active
                        ? { minPrice: null, maxPrice: null }
                        : { minPrice: preset.min || null, maxPrice: preset.max || null },
                    )
                  }
                  className={`h-8 rounded-lg border px-2 text-xs font-medium transition-colors ${
                    active
                      ? 'border-store-ink bg-store-ink text-white'
                      : 'border-store-border bg-white text-store-ink hover:border-store-border-strong hover:bg-store-surface'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          <form onSubmit={submitRanges} key={JSON.stringify([initial.minPrice, initial.maxPrice, initial.minPower, initial.maxPower])} className="space-y-3 pt-1">
            <div className="grid grid-cols-2 gap-1.5">
              <input
                aria-label="Giá từ"
                type="number"
                name="minPrice"
                min={0}
                step={50000}
                defaultValue={initial.minPrice ?? ''}
                placeholder="Từ (₫)"
                className={inputClass}
              />
              <input
                aria-label="Giá đến"
                type="number"
                name="maxPrice"
                min={0}
                step={50000}
                defaultValue={initial.maxPrice ?? ''}
                placeholder="Đến (₫)"
                className={inputClass}
              />
            </div>

            <div className="space-y-1.5 pt-1">
              <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-store-muted">Công suất (W)</p>
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  aria-label="Công suất từ"
                  type="number"
                  name="minPower"
                  min={0}
                  step={50}
                  defaultValue={initial.minPower ?? ''}
                  placeholder="Từ (W)"
                  className={inputClass}
                />
                <input
                  aria-label="Công suất đến"
                  type="number"
                  name="maxPower"
                  min={0}
                  step={50}
                  defaultValue={initial.maxPower ?? ''}
                  placeholder="Đến (W)"
                  className={inputClass}
                />
              </div>
            </div>

            {error && (
              <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-2 text-xs text-store-error">
                {error}
              </p>
            )}
            <button
              type="submit"
              className="inline-flex h-8 w-full items-center justify-center rounded-lg bg-store-ink text-xs font-semibold text-white transition-colors hover:bg-store-primary"
            >
              Áp dụng khoảng lọc
            </button>
          </form>
        </div>

        {/* 3. Brands as crisp chips */}
        {brands.length > 0 && (
          <div className="space-y-2.5 p-4">
            <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-store-muted">Thương hiệu</p>
            <div className="flex flex-wrap gap-1.5">
              {visibleBrands.map(({ slug, name }) => {
                const active = initial.brandSlug === slug;
                return (
                  <button
                    key={slug}
                    type="button"
                    onClick={() => applyPatch({ brandSlug: active ? null : slug })}
                    className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                      active
                        ? 'border-store-ink bg-store-ink text-white'
                        : 'border-store-border bg-white text-store-ink hover:border-store-border-strong hover:bg-store-surface'
                    }`}
                  >
                    {name}
                  </button>
                );
              })}
            </div>
            {brands.length > 8 && (
              <button
                type="button"
                onClick={() => setShowAllBrands((prev) => !prev)}
                className="text-xs font-semibold text-store-primary hover:underline underline-offset-4"
              >
                {showAllBrands ? 'Thu gọn' : `Xem thêm (${brands.length - 8})`}
              </button>
            )}
          </div>
        )}

        {/* 4. Star Rating pills */}
        <div className="space-y-2.5 p-4">
          <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-store-muted">Đánh giá</p>
          <div className="flex flex-wrap gap-1.5">
            {[
              { value: '', label: 'Tất cả' },
              { value: '4', label: '4★ trở lên' },
              { value: '5', label: '5★' },
            ].map((item) => {
              const active = (initial.minRating ?? '') === item.value;
              return (
                <button
                  key={item.value || 'all'}
                  type="button"
                  onClick={() => applyPatch({ minRating: item.value || null })}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                    active
                      ? 'border-store-ink bg-store-ink text-white'
                      : 'border-store-border bg-white text-store-ink hover:border-store-border-strong hover:bg-store-surface'
                  }`}
                >
                  {item.value && <Star className="h-3 w-3 fill-[#D49B55] text-[#D49B55]" aria-hidden="true" />}
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* 5. Category sub-tree */}
        {topCategories.length > 0 && (
          <div className="space-y-2 p-4">
            <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-store-muted">Danh mục chi tiết</p>
            <div className="max-h-56 space-y-1 overflow-y-auto pr-1">
              <button
                type="button"
                onClick={() => applyPatch({ categoryId: null })}
                className={`block w-full rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition-colors ${
                  !initial.categoryId
                    ? 'bg-store-secondary font-semibold text-store-primary'
                    : 'text-store-muted hover:bg-store-surface hover:text-store-ink'
                }`}
              >
                Tất cả danh mục
              </button>
              {topCategories.map((parent) => {
                const activeParent = initial.categoryId === parent.id;
                const kids = childrenByParent.get(parent.id) ?? [];
                return (
                  <div key={parent.id} className="space-y-0.5">
                    <button
                      type="button"
                      onClick={() => applyPatch({ categoryId: activeParent ? null : parent.id })}
                      className={`block w-full rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition-colors ${
                        activeParent
                          ? 'bg-store-secondary font-semibold text-store-primary'
                          : 'text-store-ink hover:bg-store-surface'
                      }`}
                    >
                      {parent.name}
                    </button>
                    {kids.map((child) => {
                      const activeChild = initial.categoryId === child.id;
                      return (
                        <button
                          key={child.id}
                          type="button"
                          onClick={() => applyPatch({ categoryId: activeChild ? null : child.id })}
                          className={`block w-full rounded-lg py-1 pl-5 pr-2.5 text-left text-xs transition-colors ${
                            activeChild
                              ? 'bg-store-secondary font-semibold text-store-primary'
                              : 'text-store-muted hover:bg-store-surface hover:text-store-ink'
                          }`}
                        >
                          {child.name}
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
