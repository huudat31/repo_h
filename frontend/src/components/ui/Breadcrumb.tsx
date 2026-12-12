import Link from 'next/link';
import { ChevronRight } from 'lucide-react';

export type BreadcrumbItem = {
  label: string;
  href?: string;
};

export default function Breadcrumb({ items, className = '' }: { items: BreadcrumbItem[]; className?: string }) {
  return (
    <nav aria-label="Đường dẫn" className={`flex flex-wrap items-center gap-1 text-xs font-medium text-store-muted sm:text-sm ${className}`}>
      {items.map((item, index) => {
        const isLast = index === items.length - 1;
        return (
          <span key={`${item.label}-${index}`} className="inline-flex items-center gap-1">
            {index > 0 && <ChevronRight className="h-3.5 w-3.5 shrink-0 text-store-muted/60" aria-hidden="true" />}
            {item.href && !isLast ? (
              <Link href={item.href} className="rounded px-1 py-0.5 transition-colors hover:text-store-primary hover:underline">
                {item.label}
              </Link>
            ) : (
              <span className={isLast ? 'px-1 py-0.5 font-semibold text-store-ink' : 'px-1 py-0.5'} aria-current={isLast ? 'page' : undefined}>
                {item.label}
              </span>
            )}
          </span>
        );
      })}
    </nav>
  );
}
