import type { ReactNode } from 'react';

export function StoreState({ title, description, children, error = false }: {
  title: string;
  description?: string;
  children?: ReactNode;
  error?: boolean;
}) {
  return (
    <div className="store-panel space-y-3 p-6 sm:p-8" role={error ? 'alert' : undefined}>
      <h2 className="font-semibold text-store-ink">{title}</h2>
      {description && <p className="text-sm leading-relaxed text-store-muted">{description}</p>}
      {children}
    </div>
  );
}

export function StoreSkeleton({ label, className = '' }: { label: string; className?: string }) {
  return (
    <div role="status" className={`mx-auto w-full max-w-6xl px-4 py-8 ${className}`}>
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className="store-panel min-h-[65vh] space-y-5 p-6 motion-safe:animate-pulse">
        <div className="h-7 w-2/5 rounded-md bg-slate-200" />
        <div className="h-12 rounded-md bg-slate-100" />
        <div className="h-12 rounded-md bg-slate-100" />
        <div className="h-12 w-2/3 rounded-md bg-slate-100" />
      </div>
    </div>
  );
}
