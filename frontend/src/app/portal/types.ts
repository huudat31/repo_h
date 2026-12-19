'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { WARRANTY_REQUEST_STATUS } from '@/lib/orders';
import { fetchWithSession } from '@/lib/session';

export type Tab = 'overview' | 'orders' | 'inventory' | 'support' | 'reports' | 'users' | 'promotions' | 'audit';

export type AuditLog = {
  id: string;
  actorId: string;
  actorEmail: string;
  action: string;
  resource: string;
  resourceId?: string | null;
  summary: string;
  ip?: string | null;
  createdAt: string;
};

export type StockRow = {
  productId: string;
  variantId?: string;
  name: string;
  sku: string;
  stock: number;
  threshold: number;
};

export type Overview = {
  orders: Record<string, number>;
  lowStock: StockRow[];
  inventory: { products: number; units: number };
};

export type ProductVariant = {
  id: string;
  name: string;
  sku: string;
  stock: number;
  price: number;
};

export type Product = {
  id: string;
  slug: string;
  sku: string;
  name: string;
  categoryId: string;
  brandId?: string | null;
  shortDescription?: string | null;
  description?: string | null;
  price: number;
  originalPrice?: number | null;
  stock: number;
  lowStockThreshold: number;
  warrantyMonths: number;
  powerWatts?: number | null;
  model3dUrl?: string | null;
  images: string[];
  isPublished: boolean;
  variants: ProductVariant[];
};

export type StockMovement = {
  id: string;
  variantId?: string;
  quantity: number;
  kind: string;
  reason?: string;
  createdAt: string;
};

export type Order = {
  id: string;
  orderCode: string;
  recipientName: string;
  finalAmount: number;
  status: string;
  paymentProvider: string;
  paymentStatus: string;
  shippingCarrier?: string | null;
  shippingTrackingCode?: string | null;
  createdAt: string;
  recipientPhone: string;
  notes?: string;
  shippingAddress?: {
    detailAddress?: string;
    wardName?: string;
    districtName?: string;
    provinceName?: string;
  };
  items: { id: string; productName: string; quantity: number; sku: string; price?: number }[];
  statusEvents?: { id: string; status: string; note?: string; createdAt: string }[];
  returnRequest?: { reason: string; status: string; decisionNote?: string };
};

export type Paged<T> = { items: T[]; total: number; page: number; limit: number };

export type Review = {
  id: string;
  authorName: string;
  rating: number;
  product: { name: string };
  comment: string;
  staffReply?: string;
  createdAt?: string;
};

export type Warranty = {
  id: string;
  productName: string;
  orderCode: string;
  message: string;
  status: string;
  response?: string;
  createdAt?: string;
};

export type WarrantyRecordRow = {
  id: string;
  serialNumber: string;
  productId: string;
  orderId?: string | null;
  customerName: string;
  customerPhone: string;
  startDate: string;
  endDate: string;
  status: 'ACTIVE' | 'REPAIRING' | 'EXPIRED' | string;
  product?: { id: string; name: string; sku: string; warrantyMonths?: number };
};

export type Reports = {
  summary: { revenue: number; orders: number; receivables: number; growthPercent: number | null };
  series: { date: string; revenue: number }[];
  bestSellers: { name: string; sku: string; quantity: number; revenue: number }[];
  debts: { orderCode: string; customerName: string; method: string; total: number; paid: number; due: number }[];
};

export type StaffUser = {
  id: string;
  fullName: string;
  email: string;
  phone?: string | null;
  role: 'ADMIN' | 'STAFF' | 'CUSTOMER';
  isActive: boolean;
  orderCount?: number;
  totalSpent?: number;
};

export type UserOrderRow = {
  id: string;
  orderCode: string;
  status: string;
  paymentStatus: string;
  paymentProvider: string;
  finalAmount: number;
  createdAt: string;
  _count?: { items: number };
};

export type Category = {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  description?: string | null;
  _count?: { products: number; children: number };
};

export type Brand = {
  id: string;
  name: string;
  slug: string;
  origin?: string | null;
  logoUrl?: string | null;
  _count?: { products: number };
};

export type ServiceAddon = {
  id: string;
  name: string;
  code: string;
  price: number;
  description?: string | null;
  isActive: boolean;
};

export type Voucher = {
  id: string;
  code: string;
  title: string;
  discountType: string;
  discountValue: number;
  maxDiscount?: number | null;
  maxPerUser?: number | null;
  validFrom: string;
  validTo: string;
  minOrderValue: number;
  usageLimit: number;
  usedCount: number;
  isActive: boolean;
};

export type CatalogOption = {
  id: string;
  name: string;
  sku: string;
  price: number;
  variants: { id: string; name: string; sku: string; price: number }[];
};

export type Sale = {
  id: string;
  productId: string;
  variantId?: string | null;
  product: { name: string; sku: string; price?: number };
  variant?: { id: string; name: string; sku: string; price?: number } | null;
  salePrice: number;
  startsAt: string;
  endsAt: string;
  quantityLimit?: number;
  soldCount: number;
  isActive: boolean;
};

export type Action = (
  path: string,
  method: 'POST' | 'PATCH' | 'DELETE',
  body?: Record<string, unknown>,
  confirmText?: string,
  onDone?: () => void,
) => void;

export type BadgeKind = 'success' | 'accent' | 'warning' | 'danger' | 'neutral' | 'info';

export const STATUS_LABELS: Record<string, string> = {
  PENDING: 'Đang chờ',
  CONFIRMED: 'Đã tiếp nhận',
  PROCESSING: 'Đóng gói',
  SHIPPING: 'Đang giao',
  COMPLETED: 'Đã giao',
  CANCELLED: 'Đã hủy',
  SUCCESS: 'Đã thu tiền',
  FAILED: 'Thất bại',
  REFUNDED: 'Đã hoàn tiền',
  COD: 'COD',
  BANK_TRANSFER: 'Chuyển khoản',
  MOMO: 'Ví MoMo',
  VNPAY: 'VNPAY',
  ...WARRANTY_REQUEST_STATUS,
  REQUESTED: 'Chờ duyệt',
  SALE: 'Giữ tồn đơn',
  RESTOCK: 'Nhập lại',
  RECEIPT: 'Nhập kho',
  COUNT: 'Kiểm kê',
  APPROVED: 'Đã duyệt',
  REJECTED: 'Từ chối',
  CUSTOMER: 'Khách hàng',
  STAFF: 'Nhân viên',
  ADMIN: 'Quản trị viên',
};

export const NEXT_ORDER_STATUS: Record<string, string> = {
  PENDING: 'CONFIRMED',
  CONFIRMED: 'PROCESSING',
  PROCESSING: 'SHIPPING',
  SHIPPING: 'COMPLETED',
};

export function statusLabel(code: string) {
  return STATUS_LABELS[code] ?? code;
}

export function badgeKindFor(code: string): BadgeKind {
  switch (code) {
    case 'COMPLETED':
    case 'SUCCESS':
    case 'APPROVED':
    case 'RESOLVED':
    case 'RECEIPT':
      return 'success';
    case 'ADMIN':
    case 'CONFIRMED':
    case 'PROCESSING':
      return 'accent';
    case 'SHIPPING':
    case 'IN_PROGRESS':
    case 'STAFF':
      return 'info';
    case 'PENDING':
    case 'OPEN':
    case 'REQUESTED':
    case 'COUNT':
      return 'warning';
    case 'CANCELLED':
    case 'FAILED':
    case 'REJECTED':
    case 'SALE':
      return 'danger';
    default:
      return 'neutral';
  }
}

export function localTime(iso: string) {
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(iso));
}

export function defaultPeriod() {
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  return { from: today.slice(0, 7) + '-01', to: today };
}

export function formValues(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
  return new FormData(event.currentTarget);
}

export function fieldValue(data: FormData, name: string) {
  return String(data.get(name) ?? '').trim();
}

export function timeInput(raw: string) {
  return new Date(raw + ':00+07:00').toISOString();
}

export function toTimeInput(raw: string) {
  return new Date(Date.parse(raw) + 7 * 3600 * 1000).toISOString().slice(0, 16);
}

export function toError(error: unknown) {
  return error instanceof Error ? error.message : 'Không thể kết nối. Vui lòng thử lại.';
}

export function initials(name?: string) {
  if (!name) return 'TS';
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? '') + (parts[parts.length - 1]?.[0] ?? '')).toUpperCase() || 'TS';
}

export function useResource<T>(path: string | null, revision: number) {
  const [result, setResult] = useState<{ path: string; revision: number; data?: T; error?: string }>();
  useEffect(() => {
    if (!path) return;
    let active = true;
    fetchWithSession<T>(path).then(
      (data) => { if (active) setResult({ path, revision, data }); },
      (error: unknown) => { if (active) setResult({ path, revision, error: toError(error) }); },
    );
    return () => { active = false; };
  }, [path, revision]);
  return path && result?.path === path ? result : undefined;
}
