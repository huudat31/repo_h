'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { SlidersHorizontal } from 'lucide-react';
import { fieldClass } from '@/components/AddressFields';

export type Facets = {
  brands: { name: string; slug: string }[];
  categories: { id: string; name: string }[];
};

const sortOptions = [
  ['newest', 'Mới nhất'],
  ['price_asc', 'Giá thấp đến cao'],
  ['price_desc', 'Giá cao đến thấp'],
  ['rating_desc', 'Đánh giá cao nhất'],
];

export function ProductSort({ initial }: { initial: Record<string, string> }) {
  const router = useRouter();
  return (
    <label className="flex items-center gap-2 text-sm font-medium">
      Sắp xếp theo
      <select
        className={`${fieldClass} w-auto`}
        value={initial.sort ?? 'newest'}
        onChange={(event) => {
          const params = new URLSearchParams(initial);
          params.delete('page');
          if (event.target.value === 'newest') params.delete('sort');
          else params.set('sort', event.target.value);
          router.push(params.size ? `/products?${params}` : '/products');
        }}
      >
        {sortOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
    </label>
  );
}

export default function ProductFilters({ initial, facets }: { initial: Record<string, string>; facets?: Facets }) {
  const router = useRouter();
  const [expanded, setExpanded] = useState(false);
  const [error, setError] = useState('');
  const active = Object.keys(initial).filter((key) => !['search', 'sort', 'page'].includes(key)).length;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parameters = new URLSearchParams();
    if (initial.search) parameters.set('search', initial.search);
    if (initial.sort) parameters.set('sort', initial.sort);
    for (const [name, value] of Array.from(new FormData(event.currentTarget))) {
      if (typeof value === 'string' && value.trim()) parameters.set(name, value.trim());
    }
    for (const [min, max, name] of [['minPrice', 'maxPrice', 'giá'], ['minPower', 'maxPower', 'công suất']]) {
      const from = parameters.get(min);
      const to = parameters.get(max);
      if (from !== null && to !== null && Number(from) > Number(to)) {
        setError(`Giá trị ${name} tối thiểu phải nhỏ hơn hoặc bằng giá trị tối đa.`);
        return;
      }
    }
    setError('');
    setExpanded(false);
    router.push(parameters.size ? `/products?${parameters}` : '/products');
  }

  const badge = active > 0 ? <span className="rounded-full bg-blue-50 px-2 py-0.5 text-xs font-semibold text-store-primary">{active} đang áp dụng</span> : null;
  return (
    <aside className="store-panel">
      <button type="button" className="flex min-h-11 w-full items-center justify-between gap-3 px-4 py-3 text-sm font-semibold lg:hidden" aria-expanded={expanded} aria-controls="product-filters" onClick={() => setExpanded(!expanded)}>
        <span className="flex items-center gap-2"><SlidersHorizontal size={17} aria-hidden="true" /> Bộ lọc</span>{badge}
      </button>
      <h2 className="hidden items-center justify-between gap-2 p-4 text-sm font-semibold lg:flex">Bộ lọc{badge}</h2>
      <form id="product-filters" className={`${expanded ? 'block' : 'hidden'} space-y-4 border-t border-store-border p-4 text-sm lg:block`} onSubmit={submit} key={JSON.stringify(initial)}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
          <label className="space-y-1 font-medium">Danh mục
            <select name="categoryId" defaultValue={initial.categoryId ?? ''} className={fieldClass} disabled={!facets}>
              <option value="">Tất cả danh mục</option>
              {facets?.categories.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>
          <label className="space-y-1 font-medium">Thương hiệu
            <select name="brandSlug" defaultValue={initial.brandSlug ?? ''} className={fieldClass} disabled={!facets}>
              <option value="">Tất cả thương hiệu</option>
              {facets?.brands.map(({ slug, name }) => <option key={slug} value={slug}>{name}</option>)}
            </select>
          </label>
          {[
            { label: 'Khoảng giá (₫)', names: ['minPrice', 'maxPrice'], aria: ['Giá từ', 'Giá đến'] },
            { label: 'Công suất (W)', names: ['minPower', 'maxPower'], aria: ['Công suất từ', 'Công suất đến'] },
          ].map(({ label, names, aria }) => (
            <fieldset key={label} className="space-y-1">
              <legend className="font-medium">{label}</legend>
              <div className="grid grid-cols-2 gap-2">
                {names.map((name, index) => <input key={name} aria-label={aria[index]} type="number" name={name} min={0} step={1} defaultValue={initial[name] ?? ''} placeholder={index ? 'Đến' : 'Từ'} className={fieldClass} />)}
              </div>
            </fieldset>
          ))}
          <label className="space-y-1 font-medium">Đánh giá
            <select name="minRating" defaultValue={initial.minRating ?? ''} className={fieldClass}>
              <option value="">Tất cả</option>
              <option value="3">Từ 3 sao</option>
              <option value="4">Từ 4 sao</option>
              <option value="5">5 sao</option>
            </select>
          </label>
          <label className="flex min-h-11 items-center gap-2 font-medium"><input type="checkbox" name="hasInverter" value="true" defaultChecked={initial.hasInverter === 'true'} /> Có Inverter</label>
        </div>
        {error && <p role="alert" className="text-store-sale">{error}</p>}
        <div className="flex flex-wrap items-center gap-2">
          <button className="store-button-primary" type="submit">Áp dụng</button>
          {(active > 0 || initial.search) && <Link href="/products" className="store-button-secondary">Xóa bộ lọc</Link>}
        </div>
      </form>
    </aside>
  );
}
