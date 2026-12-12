import type { ReactNode } from 'react';

export type BadgeTone = 'neutral' | 'sage' | 'success' | 'warning' | 'danger' | 'accent';

const toneClasses: Record<BadgeTone, string> = {
  neutral: 'border-store-border bg-store-subtle text-store-muted',
  sage: 'border-store-primary/20 bg-store-secondary text-store-primary',
  success: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  warning: 'border-amber-200 bg-amber-50 text-amber-900',
  danger: 'border-red-200 bg-red-50 text-red-800',
  accent: 'border-[#e6cfa8] bg-[#fbf5ea] text-store-accent-ink',
};

export function statusTone(code?: string | null): BadgeTone {
  switch (code) {
    case 'COMPLETED':
    case 'SUCCESS':
    case 'ACTIVE':
    case 'APPROVED':
    case 'RESOLVED':
    case 'RECEIPT':
    case 'RESTOCK':
      return 'success';
    case 'PENDING':
    case 'REQUESTED':
    case 'OPEN':
    case 'IN_PROGRESS':
    case 'PROCESSING':
    case 'COUNT':
      return 'warning';
    case 'CONFIRMED':
    case 'SHIPPING':
    case 'ADMIN':
    case 'STAFF':
      return 'sage';
    case 'CANCELLED':
    case 'FAILED':
    case 'REJECTED':
    case 'REFUNDED':
      return 'danger';
    default:
      return 'neutral';
  }
}

export default function StatusBadge({
  children,
  tone = 'neutral',
  className = '',
}: {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex w-fit items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold leading-5 whitespace-nowrap ${toneClasses[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
