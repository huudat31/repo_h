'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Inbox, Search, Upload, X, type LucideIcon } from 'lucide-react';
import { showToast } from '@/components/ui/ToastProvider';
import { fetchWithSession } from '@/lib/session';
import type { BadgeKind } from '../types';
import styles from '../portal.module.css';

const badgeMap: Record<BadgeKind, string> = {
  success: styles.badgeSuccess,
  accent: styles.badgeAccent,
  warning: styles.badgeWarning,
  danger: styles.badgeDanger,
  neutral: styles.badgeNeutral,
  info: styles.badgeInfo,
};

export function DotBadge({ kind = 'neutral', children }: { kind?: BadgeKind; children: ReactNode }) {
  return (
    <span className={`${styles.badge} ${badgeMap[kind]}`}>
      <span className={styles.badgeDot} aria-hidden="true" />
      {children}
    </span>
  );
}

export function KpiCard({
  label,
  value,
  sub,
  icon: Icon,
}: {
  label: string;
  value: string | number;
  sub?: string;
  icon: LucideIcon;
}) {
  return (
    <div className={styles.kpiCard}>
      <div className={styles.kpiHead}>
        <span className={styles.kpiLabel}>{label}</span>
        <span className={styles.kpiIcon}>
          <Icon size={15} aria-hidden />
        </span>
      </div>
      <strong className={styles.kpiValue}>{value}</strong>
      {sub && <span className={styles.kpiSub}>{sub}</span>}
    </div>
  );
}

export function Field({
  label,
  hint,
  span2 = false,
  children,
}: {
  label: string;
  hint?: string;
  span2?: boolean;
  children: ReactNode;
}) {
  return (
    <label className={`${styles.field} ${span2 ? styles.formSpan2 : ''}`}>
      <span>{label}</span>
      {children}
      {hint && <span className={styles.fieldHint}>{hint}</span>}
    </label>
  );
}

export function SearchInput({
  value,
  placeholder,
  onChange,
}: {
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className={styles.searchWrap}>
      <Search size={15} className={styles.searchIcon} aria-hidden />
      <input
        type="search"
        className={styles.searchInput}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        aria-label={placeholder}
      />
      {value && (
        <button
          type="button"
          className={styles.searchClear}
          onClick={() => onChange('')}
          aria-label="Xóa từ khóa tìm kiếm"
        >
          <X size={13} aria-hidden />
        </button>
      )}
    </div>
  );
}

export function Result<T>({
  result,
  children,
  retry,
}: {
  result?: { data?: T; error?: string };
  children: (data: T) => ReactNode;
  retry?: () => void;
}) {
  if (!result) {
    return (
      <div className={styles.emptyState} role="status">
        <span>Đang tải dữ liệu…</span>
      </div>
    );
  }
  if (result.error) {
    return (
      <div className={styles.cardBody}>
        <div className={styles.bannerError} role="alert">
          <span>{result.error}</span>
          {retry && (
            <button type="button" className={`${styles.btnSecondary} ${styles.btnSm}`} onClick={retry}>
              Thử lại
            </button>
          )}
        </div>
      </div>
    );
  }
  return <>{result.data !== undefined && children(result.data)}</>;
}

export function EmptyState({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className={styles.emptyState}>
      <Inbox size={26} strokeWidth={1.6} aria-hidden />
      <strong>{title}</strong>
      {description && <p>{description}</p>}
      {action}
    </div>
  );
}

export function PaginationBar({
  page,
  total,
  limit,
  onChange,
}: {
  page: number;
  total: number;
  limit: number;
  onChange: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / limit));
  const start = total ? (page - 1) * limit + 1 : 0;
  const end = Math.min(total, page * limit);
  if (total <= limit && page === 1) return null;

  return (
    <div className={styles.pagination}>
      <span>
        Hiển thị <strong>{start}–{end}</strong> trong tổng <strong>{total}</strong> mục
      </span>
      <div className={styles.paginationControls}>
        <button
          type="button"
          className={`${styles.btnSecondary} ${styles.btnSm}`}
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
        >
          <ChevronLeft size={14} aria-hidden />
          Trước
        </button>
        <span style={{ padding: '0 6px' }}>
          {page} / {pages}
        </span>
        <button
          type="button"
          className={`${styles.btnSecondary} ${styles.btnSm}`}
          disabled={page >= pages}
          onClick={() => onChange(page + 1)}
        >
          Sau
          <ChevronRight size={14} aria-hidden />
        </button>
      </div>
    </div>
  );
}

export function SlideDrawer({
  open,
  title,
  subtitle,
  onClose,
  tabs,
  footer,
  children,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  tabs?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className={styles.drawerOverlay}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className={styles.drawerPanel}>
        <div className={styles.drawerHeader}>
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button type="button" className={styles.iconBtn} onClick={onClose} aria-label="Đóng bảng chi tiết">
            <X size={18} aria-hidden />
          </button>
        </div>
        {tabs && <div className={styles.drawerTabs} role="tablist">{tabs}</div>}
        <div className={styles.drawerBody}>{children}</div>
        {footer && <div className={styles.drawerFooter}>{footer}</div>}
      </div>
    </div>
  );
}

export function ImageUploadButton({
  label = 'Tải ảnh từ máy',
  onUploaded,
}: {
  label?: string;
  onUploaded: (url: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    try {
      const body = new FormData();
      body.append('file', file);
      const data = await fetchWithSession<{ url: string }>('/operations/uploads/image', {
        method: 'POST',
        body,
      });
      if (!data?.url) {
        throw new Error('Không thể tải ảnh lên.');
      }
      onUploaded(data.url);
      showToast('Đã tải ảnh lên thành công.', 'success');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Không thể tải ảnh lên.', 'error');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        hidden
        onChange={(e) => void handleFile(e.target.files?.[0])}
      />
      <button
        type="button"
        className={`${styles.btnSecondary} ${styles.btnSm}`}
        disabled={uploading}
        onClick={() => inputRef.current?.click()}
      >
        <Upload size={13} aria-hidden />
        {uploading ? 'Đang tải…' : label}
      </button>
    </>
  );
}
