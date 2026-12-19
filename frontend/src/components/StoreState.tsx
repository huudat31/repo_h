import type { ReactNode } from 'react';
import { AlertCircle, Inbox } from 'lucide-react';

export function StoreState({ title, description, children, error = false }: {
  title: string;
  description?: string;
  children?: ReactNode;
  error?: boolean;
}) {
  const Icon = error ? AlertCircle : Inbox;
  return (
    <div
      className={`store-panel flex flex-col items-start gap-3 p-6 sm:p-8 ${error ? 'border-red-200 bg-red-50/40' : ''}`}
      role={error ? 'alert' : undefined}
    >
      <div className={`grid h-10 w-10 place-items-center rounded-lg ${error ? 'bg-red-100 text-store-error' : 'bg-store-secondary text-store-primary'}`}>
        <Icon className="h-5 w-5" aria-hidden="true" />
      </div>
      <div className="space-y-1">
        <h2 className="text-base font-semibold text-store-ink">{title}</h2>
        {description && <p className="max-w-xl text-sm leading-relaxed text-store-muted">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2 pt-1">{children}</div>}
    </div>
  );
}

export function StoreSkeleton({ label, className = '' }: { label: string; className?: string }) {
  return (
    <div role="status" className={`mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 ${className}`}>
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className="store-panel min-h-[65vh] space-y-5 p-6 motion-safe:animate-pulse">
        <div className="h-7 w-2/5 rounded-md bg-store-secondary" />
        <div className="h-4 w-3/5 rounded-md bg-store-subtle" />
        <div className="grid gap-4 pt-2 sm:grid-cols-2">
          <div className="h-28 rounded-lg bg-store-subtle" />
          <div className="h-28 rounded-lg bg-store-subtle" />
        </div>
        <div className="h-12 rounded-lg bg-store-subtle" />
        <div className="h-12 w-3/4 rounded-lg bg-store-subtle" />
      </div>
    </div>
  );
}

export function ProductGridSkeleton({ label = 'Đang tải danh sách sản phẩm…' }: { label?: string }) {
  return (
    <div role="status" className="mx-auto max-w-[1400px] px-4 py-8 sm:px-6 sm:py-10">
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className="min-h-[65vh] space-y-6 motion-safe:animate-pulse">
        <div className="space-y-2">
          <div className="h-4 w-32 rounded bg-store-secondary" />
          <div className="h-8 w-52 rounded-md bg-store-secondary" />
        </div>
        <div className="grid gap-6 lg:grid-cols-[16rem_minmax(0,1fr)]">
          <div className="store-panel hidden h-96 p-5 lg:block">
            <div className="space-y-4">
              <div className="h-5 w-24 rounded bg-store-secondary" />
              <div className="h-10 rounded-lg bg-store-subtle" />
              <div className="h-10 rounded-lg bg-store-subtle" />
              <div className="h-10 rounded-lg bg-store-subtle" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="store-panel overflow-hidden">
                <div className="aspect-[5/4] bg-store-subtle" />
                <div className="space-y-2.5 p-4">
                  <div className="h-3 w-1/3 rounded bg-store-secondary" />
                  <div className="h-4 w-full rounded bg-store-subtle" />
                  <div className="h-5 w-1/2 rounded bg-store-secondary" />
                  <div className="h-10 w-full rounded-lg bg-store-subtle" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
