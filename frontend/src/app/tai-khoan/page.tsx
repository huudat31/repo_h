'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Heart,
  LayoutDashboard,
  Lock,
  LogOut,
  MapPin,
  Package,
  Plus,
  QrCode,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  User,
} from 'lucide-react';
import AddressFields, { buttonClass, EMPTY_ADDRESS, fieldClass } from '@/components/AddressFields';
import ConfirmDialog from '@/components/ConfirmDialog';
import { StoreSkeleton } from '@/components/StoreState';
import Breadcrumb from '@/components/ui/Breadcrumb';
import PasswordInput from '@/components/ui/PasswordInput';
import StatusBadge, { statusTone } from '@/components/ui/StatusBadge';
import { showToast } from '@/components/ui/ToastProvider';
import { ApiError, fetchApi } from '@/lib/api';
import { getFavorites } from '@/lib/favorites';
import { formatDate, formatPrice } from '@/lib/formatters';
import {
  ORDER_STATUS,
  PAYMENT_STATUS,
  type Address,
  type AddressFields as AddressInput,
  type BuyerOrder,
} from '@/lib/orders';
import {
  clearSession,
  fetchWithSession,
  getToken,
  hydrateSession,
  saveSession,
  SESSION_EVENT,
  type Session,
  type SessionUser,
} from '@/lib/session';

const secondaryButton = 'store-button-secondary';
const sectionClass = 'store-panel space-y-5 p-5 sm:p-7';

const ROLE_LABELS: Record<SessionUser['role'], string> = {
  CUSTOMER: 'Khách hàng',
  STAFF: 'Nhân viên vận hành',
  ADMIN: 'Quản trị viên',
};

type AuthMode = 'login' | 'register' | 'forgot' | 'reset';
type AccountTab = 'overview' | 'addresses' | 'security';

function initialsFor(fullName?: string | null, email?: string) {
  const source = (fullName || email || 'TS').trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function isUnpaidOnlineOrder(order: BuyerOrder) {
  return (
    order.status !== 'CANCELLED' &&
    order.paymentStatus === 'PENDING' &&
    ['BANK_TRANSFER', 'MOMO', 'VNPAY'].includes(order.paymentProvider)
  );
}

function formatFullAddress(address: Address) {
  return [address.detailAddress, address.wardName, address.districtName, address.provinceName]
    .filter(Boolean)
    .join(', ');
}

function AuthForm({
  initialMode,
  initialResetToken,
  onAuthenticated,
}: {
  initialMode: AuthMode;
  initialResetToken: string;
  onAuthenticated: (user: SessionUser) => void;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [resetToken, setResetToken] = useState(initialResetToken);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setMode(initialMode);
    setResetToken(initialResetToken);
  }, [initialMode, initialResetToken]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    setInfo('');
    try {
      if (mode === 'forgot') {
        const res = await fetchApi<{ message: string }>('/auth/forgot-password', {
          method: 'POST',
          body: JSON.stringify({ email: fields.get('email') }),
        });
        setInfo(res.message);
        showToast('Đã tiếp nhận yêu cầu đặt lại mật khẩu.', 'success');
        return;
      }

      if (mode === 'reset') {
        const newPassword = String(fields.get('newPassword') ?? '');
        if (newPassword !== String(fields.get('confirmPassword') ?? '')) {
          setError('Mật khẩu nhập lại chưa khớp.');
          return;
        }
        const res = await fetchApi<{ message: string }>('/auth/reset-password', {
          method: 'POST',
          credentials: 'same-origin',
          body: JSON.stringify({ token: String(fields.get('token') ?? resetToken).trim(), newPassword }),
        });
        setInfo(res.message);
        setMode('login');
        showToast('Đặt lại mật khẩu thành công. Vui lòng đăng nhập.', 'success');
        return;
      }

      const session = await fetchApi<Session>(mode === 'register' ? '/auth/register' : '/auth/login', {
        method: 'POST',
        credentials: 'same-origin',
        body: JSON.stringify(Object.fromEntries(fields)),
      });
      saveSession(session);
      onAuthenticated(session.user);
      showToast(mode === 'register' ? 'Tạo tài khoản thành công.' : 'Đăng nhập thành công.', 'success');
      const next = new URLSearchParams(window.location.search).get('next');
      if (session.user.role === 'ADMIN') {
        router.replace(next && ['/admin', '/portal'].includes(next) ? next : '/admin');
      } else if (session.user.role === 'STAFF') {
        router.replace('/portal');
      } else {
        const customerAllowed = ['/checkout', '/yeu-thich', '/tai-khoan/don-hang', '/cart', '/compare'];
        const isSafeProductPath = Boolean(next && /^\/products(?:\/[a-z0-9-]+)?$/i.test(next));
        router.replace(next && (customerAllowed.includes(next) || isSafeProductPath) ? next : '/tai-khoan');
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không thể kết nối. Vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  }

  const headings: Record<AuthMode, { title: string; subtitle: string; submitLabel: string }> = {
    login: {
      title: 'Đăng nhập',
      subtitle: 'Đăng nhập để quản lý đơn hàng, địa chỉ giao hàng hoặc truy cập trang vận hành.',
      submitLabel: 'Đăng nhập',
    },
    register: {
      title: 'Tạo tài khoản',
      subtitle: 'Lưu sổ địa chỉ, theo dõi đơn hàng và quản lý sản phẩm yêu thích.',
      submitLabel: 'Đăng ký',
    },
    forgot: {
      title: 'Quên mật khẩu',
      subtitle: 'Nhập email đã đăng ký để nhận liên kết đặt lại mật khẩu (hiệu lực 15 phút).',
      submitLabel: 'Gửi liên kết khôi phục',
    },
    reset: {
      title: 'Đặt lại mật khẩu',
      subtitle: 'Nhập mã khôi phục từ email và chọn mật khẩu mới tối thiểu 8 ký tự.',
      submitLabel: 'Xác nhận đặt lại mật khẩu',
    },
  };

  return (
    <div className="mx-auto w-full max-w-md space-y-4">
      <section className={sectionClass}>
        <div className="space-y-1.5">
          <p className="store-kicker">Tài khoản TechStore</p>
          <h1 className="text-2xl font-bold tracking-tight text-store-ink sm:text-3xl">
            {headings[mode].title}
          </h1>
          <p className="text-sm leading-relaxed text-store-muted">
            {headings[mode].subtitle}
          </p>
        </div>

        <form onSubmit={submit} className="space-y-4">
          {mode === 'register' && (
            <>
              <label className="store-label">
                Họ và tên
                <input name="fullName" autoComplete="name" className={fieldClass} required maxLength={100} />
              </label>
              <label className="store-label">
                Số điện thoại (không bắt buộc)
                <input name="phone" type="tel" autoComplete="tel" className={fieldClass} maxLength={20} />
              </label>
            </>
          )}

          {mode !== 'reset' && (
            <label className="store-label">
              Email
              <input name="email" type="email" autoComplete="email" className={fieldClass} required maxLength={254} />
            </label>
          )}

          {(mode === 'login' || mode === 'register') && (
            <label className="store-label">
              Mật khẩu
              <PasswordInput
                name="password"
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                required
                minLength={mode === 'register' ? 8 : undefined}
              />
            </label>
          )}

          {mode === 'reset' && (
            <>
              <label className="store-label">
                Mã khôi phục
                <input
                  name="token"
                  value={resetToken}
                  onChange={(e) => setResetToken(e.target.value)}
                  className={`${fieldClass} font-mono text-xs`}
                  required
                  minLength={32}
                  maxLength={128}
                />
              </label>
              <label className="store-label">
                Mật khẩu mới (ít nhất 8 ký tự)
                <PasswordInput name="newPassword" autoComplete="new-password" required minLength={8} />
              </label>
              <label className="store-label">
                Nhập lại mật khẩu mới
                <PasswordInput name="confirmPassword" autoComplete="new-password" required minLength={8} />
              </label>
            </>
          )}

          {info && (
            <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-900">
              {info}
            </p>
          )}
          {error && (
            <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-store-error">
              {error}
            </p>
          )}
          <button className={`${buttonClass} w-full`} disabled={busy}>
            {busy ? 'Đang xử lý…' : headings[mode].submitLabel}
          </button>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-store-border pt-4 text-sm text-store-muted">
          <div>
            {mode === 'register' ? 'Đã có tài khoản?' : mode === 'login' ? 'Chưa có tài khoản?' : 'Quay lại?'}{' '}
            <button
              type="button"
              className="font-semibold text-store-primary underline-offset-4 hover:underline"
              onClick={() => {
                setMode(mode === 'login' ? 'register' : 'login');
                setError('');
                setInfo('');
              }}
              disabled={busy}
            >
              {mode === 'login' ? 'Đăng ký' : 'Đăng nhập'}
            </button>
          </div>
          {mode === 'login' && (
            <button
              type="button"
              className="text-sm font-medium text-store-muted underline-offset-4 hover:text-store-primary hover:underline"
              onClick={() => { setMode('forgot'); setError(''); setInfo(''); }}
              disabled={busy}
            >
              Quên mật khẩu?
            </button>
          )}
        </div>
      </section>
    </div>
  );
}

function PasswordForm({ onChanged }: { onChanged: () => void }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const newPassword = fields.get('newPassword');
    setError('');
    if (newPassword !== fields.get('confirmPassword')) {
      setError('Mật khẩu nhập lại chưa khớp.');
      return;
    }
    setBusy(true);
    try {
      await fetchWithSession('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword: fields.get('currentPassword'), newPassword }),
      });
      form.reset();
      showToast('Đã cập nhật mật khẩu. Vui lòng đăng nhập lại.', 'success');
      onChanged();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không thể cập nhật mật khẩu. Vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
      <section className={sectionClass}>
        <div className="space-y-1">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-store-ink">
            <Lock className="h-5 w-5 text-store-primary" aria-hidden="true" />
            Đổi mật khẩu đăng nhập
          </h2>
          <p className="text-sm text-store-muted">
            Sử dụng mật khẩu tối thiểu 8 ký tự kết hợp chữ hoa, chữ thường và số để bảo vệ tài khoản.
          </p>
        </div>
        <form onSubmit={submit} className="grid max-w-lg gap-4">
          <label className="store-label">
            Mật khẩu hiện tại
            <PasswordInput name="currentPassword" autoComplete="current-password" required />
          </label>
          <label className="store-label">
            Mật khẩu mới (ít nhất 8 ký tự)
            <PasswordInput name="newPassword" autoComplete="new-password" minLength={8} required />
          </label>
          <label className="store-label">
            Nhập lại mật khẩu mới
            <PasswordInput name="confirmPassword" autoComplete="new-password" minLength={8} required />
          </label>
          {error && (
            <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-store-error">
              {error}
            </p>
          )}
          <div className="pt-1">
            <button className={buttonClass} disabled={busy}>
              {busy ? 'Đang lưu…' : 'Cập nhật mật khẩu'}
            </button>
          </div>
        </form>
      </section>

      <aside className="store-panel-subtle space-y-4 p-5 sm:p-6">
        <div className="flex items-center gap-2 text-sm font-semibold text-store-ink">
          <ShieldCheck className="h-4 w-4 text-store-primary" aria-hidden="true" />
          Bảo vệ tài khoản của bạn
        </div>
        <ul className="space-y-2.5 text-sm leading-relaxed text-store-muted">
          <li className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-store-primary" aria-hidden="true" />
            <span>Sau khi đổi mật khẩu, toàn bộ phiên đăng nhập trên các thiết bị khác sẽ tự động đăng xuất.</span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-store-primary" aria-hidden="true" />
            <span>Không dùng chung mật khẩu TechStore với email hoặc tài khoản ngân hàng.</span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-store-primary" aria-hidden="true" />
            <span>Nếu quên mật khẩu, bạn có thể yêu cầu liên kết khôi phục (hiệu lực 15 phút) tại trang đăng nhập.</span>
          </li>
        </ul>
      </aside>
    </div>
  );
}

function AddressBook({
  addresses,
  loading,
  error,
  onReload,
}: {
  addresses: Address[];
  loading: boolean;
  error: string;
  onReload: () => Promise<void>;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const [deletingAddress, setDeletingAddress] = useState<Address | null>(null);
  const [form, setForm] = useState<AddressInput>(EMPTY_ADDRESS);
  const [actionError, setActionError] = useState('');
  const [busy, setBusy] = useState(false);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (editing === null) return;
    setBusy(true);
    setActionError('');
    try {
      const path = editing ? `/auth/addresses/${editing}` : '/auth/addresses';
      const payload: AddressInput = {
        recipientName: form.recipientName,
        phone: form.phone,
        provinceName: form.provinceName,
        provinceId: form.provinceId ?? 0,
        districtName: form.districtName,
        districtId: form.districtId ?? 0,
        wardName: form.wardName,
        wardCode: form.wardCode ?? '',
        detailAddress: form.detailAddress,
        isDefault: form.isDefault,
      };
      await fetchWithSession(path, {
        method: editing ? 'PATCH' : 'POST',
        body: JSON.stringify(payload),
      });
      setEditing(null);
      showToast(editing ? 'Đã cập nhật địa chỉ giao hàng.' : 'Đã thêm địa chỉ giao hàng.', 'success');
      await onReload();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Không thể lưu địa chỉ.');
    } finally {
      setBusy(false);
    }
  }

  async function setAsDefault(address: Address) {
    setBusy(true);
    setActionError('');
    try {
      await fetchWithSession(`/auth/addresses/${address.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          recipientName: address.recipientName,
          phone: address.phone,
          provinceName: address.provinceName,
          provinceId: address.provinceId ?? 0,
          districtName: address.districtName,
          districtId: address.districtId ?? 0,
          wardName: address.wardName,
          wardCode: address.wardCode ?? '',
          detailAddress: address.detailAddress,
          isDefault: true,
        }),
      });
      showToast('Đã đặt làm địa chỉ mặc định.', 'success');
      await onReload();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Không thể cập nhật địa chỉ mặc định.');
    } finally {
      setBusy(false);
    }
  }

  async function confirmRemove(id: string) {
    setDeletingAddress(null);
    setBusy(true);
    setActionError('');
    try {
      await fetchWithSession(`/auth/addresses/${id}`, { method: 'DELETE' });
      showToast('Đã xóa địa chỉ khỏi sổ địa chỉ.', 'info');
      await onReload();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Không thể xóa địa chỉ.');
    } finally {
      setBusy(false);
    }
  }

  const displayError = actionError || error;

  return (
    <section className={sectionClass}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold text-store-ink">
            <MapPin className="h-5 w-5 text-store-primary" aria-hidden="true" />
            {editing === null
              ? `Địa chỉ giao hàng đã lưu (${addresses.length})`
              : editing
                ? 'Cập nhật địa chỉ giao hàng'
                : 'Thêm địa chỉ giao hàng mới'}
          </h2>
          <p className="mt-0.5 text-sm text-store-muted">
            Địa chỉ mặc định sẽ được điền sẵn ở bước thanh toán và tính phí vận chuyển chính xác.
          </p>
        </div>
        {editing === null && (
          <button
            type="button"
            className={`${buttonClass} min-h-10 gap-1.5 px-4 py-2 text-sm`}
            onClick={() => {
              setActionError('');
              setEditing('');
              setForm({ ...EMPTY_ADDRESS, isDefault: addresses.length === 0 });
            }}
            disabled={busy}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Thêm địa chỉ mới
          </button>
        )}
      </div>

      {displayError && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-store-error">
          <span>{displayError}</span>
          {editing === null && (
            <button type="button" onClick={() => void onReload()} className="font-semibold underline">
              Tải lại
            </button>
          )}
        </div>
      )}

      {editing !== null ? (
        <form onSubmit={save} className="space-y-4 rounded-xl border border-store-border bg-store-surface/60 p-4 sm:p-5">
          <AddressFields prefix="account" value={form} onChange={setForm} />
          <label className="flex min-h-10 cursor-pointer items-center gap-2.5 text-sm text-store-ink">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-store-border-strong accent-store-primary"
              checked={form.isDefault}
              onChange={(event) => setForm({ ...form, isDefault: event.target.checked })}
            />
            Đặt làm địa chỉ mặc định
          </label>
          <div className="flex flex-wrap gap-2.5 pt-1">
            <button className={buttonClass} disabled={busy}>
              {busy ? 'Đang lưu…' : 'Lưu địa chỉ'}
            </button>
            <button
              type="button"
              className={secondaryButton}
              disabled={busy}
              onClick={() => {
                setActionError('');
                setEditing(null);
              }}
            >
              Hủy
            </button>
          </div>
        </form>
      ) : loading ? (
        <div className="grid gap-4 md:grid-cols-2" role="status" aria-label="Đang tải địa chỉ">
          <div className="h-32 rounded-xl bg-store-subtle motion-safe:animate-pulse" />
          <div className="h-32 rounded-xl bg-store-subtle motion-safe:animate-pulse" />
        </div>
      ) : addresses.length === 0 ? (
        !displayError && (
          <div className="store-panel-subtle flex flex-col items-start justify-between gap-3 p-5 sm:flex-row sm:items-center">
            <p className="text-sm text-store-muted">
              Bạn chưa lưu địa chỉ giao hàng nào. Thêm địa chỉ để thanh toán nhanh hơn trong các lần đặt hàng tới.
            </p>
            <button
              type="button"
              className={`${secondaryButton} shrink-0`}
              onClick={() => {
                setEditing('');
                setForm({ ...EMPTY_ADDRESS, isDefault: true });
              }}
            >
              Thêm địa chỉ đầu tiên
            </button>
          </div>
        )
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {addresses.map((address) => (
            <li
              key={address.id}
              className={`flex flex-col justify-between rounded-xl border p-4 transition-colors ${
                address.isDefault
                  ? 'border-store-primary/40 bg-store-secondary/35'
                  : 'border-store-border bg-store-panel hover:border-store-border-strong'
              }`}
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <strong className="font-semibold text-store-ink">{address.recipientName}</strong>
                    <span className="text-store-muted tabular-nums">· {address.phone}</span>
                  </div>
                  {address.isDefault && <StatusBadge tone="sage">Mặc định</StatusBadge>}
                </div>
                <p className="mt-2 text-sm leading-relaxed text-store-muted">
                  {formatFullAddress(address)}
                </p>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-store-border/80 pt-3">
                <button
                  type="button"
                  className="store-button-secondary min-h-9 px-3 py-1.5 text-xs"
                  disabled={busy}
                  onClick={() => {
                    setActionError('');
                    setEditing(address.id);
                    setForm(address);
                  }}
                >
                  Sửa
                </button>
                {!address.isDefault && (
                  <button
                    type="button"
                    className="store-button-soft min-h-9 px-3 py-1.5 text-xs"
                    disabled={busy}
                    onClick={() => void setAsDefault(address)}
                  >
                    Đặt mặc định
                  </button>
                )}
                <button
                  type="button"
                  className="store-button-ghost ml-auto min-h-9 gap-1.5 px-2.5 py-1.5 text-xs text-store-error hover:bg-red-50 hover:text-store-error"
                  disabled={busy}
                  onClick={() => setDeletingAddress(address)}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Xóa
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {deletingAddress && (
        <ConfirmDialog
          danger
          title="Xóa địa chỉ giao hàng?"
          description={`Xóa địa chỉ của ${deletingAddress.recipientName} (${deletingAddress.phone}) khỏi sổ địa chỉ?`}
          onCancel={() => setDeletingAddress(null)}
          onConfirm={() => void confirmRemove(deletingAddress.id)}
        />
      )}
    </section>
  );
}

export default function AccountPage() {
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [verifying, setVerifying] = useState(true);
  const [verificationError, setVerificationError] = useState(false);
  const [initialMode, setInitialMode] = useState<AuthMode>('login');
  const [initialResetToken, setInitialResetToken] = useState('');
  const [activeTab, setActiveTab] = useState<AccountTab>('overview');
  const [notice, setNotice] = useState('');
  const [revision, setRevision] = useState(0);

  // Customer workspace summary data
  const [orders, setOrders] = useState<BuyerOrder[]>([]);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [favoriteCount, setFavoriteCount] = useState(0);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [addressesError, setAddressesError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams(window.location.search);
    const modeParam = params.get('mode');
    if (modeParam === 'register' || modeParam === 'forgot' || modeParam === 'reset') {
      setInitialMode(modeParam);
    } else {
      setInitialMode('login');
    }
    const tabParam = params.get('tab');
    if (tabParam === 'addresses' || tabParam === 'security' || tabParam === 'overview') {
      setActiveTab(tabParam);
    }
    setInitialResetToken(params.get('token') ?? '');
    setVerificationError(false);
    if (!getToken()) {
      setVerifying(true);
      hydrateSession(controller.signal)
        .then((profile) => {
          if (!controller.signal.aborted) setUser(profile);
        })
        .catch(() => {
          if (!controller.signal.aborted) setUser(null);
        })
        .finally(() => {
          if (!controller.signal.aborted) setVerifying(false);
        });
    } else {
      setVerifying(true);
      fetchWithSession<SessionUser>('/auth/profile', { signal: controller.signal })
        .then((profile) => { if (!controller.signal.aborted) setUser(profile); })
        .catch((error: unknown) => {
          if (!controller.signal.aborted) {
            setUser(null);
            setVerificationError(!(error instanceof ApiError && error.status === 401));
          }
        })
        .finally(() => { if (!controller.signal.aborted) setVerifying(false); });
    }
    const expired = () => {
      if (!getToken()) {
        controller.abort();
        setUser(null);
        setVerificationError(false);
        setVerifying(false);
      }
    };
    window.addEventListener(SESSION_EVENT, expired);
    window.addEventListener('storage', expired);
    return () => {
      window.removeEventListener(SESSION_EVENT, expired);
      window.removeEventListener('storage', expired);
      controller.abort();
    };
  }, [revision]);

  const loadAddresses = useCallback(async () => {
    setAddressesError('');
    try {
      const list = await fetchWithSession<Address[]>('/auth/addresses');
      setAddresses(list);
    } catch (err) {
      setAddressesError(err instanceof ApiError ? err.message : 'Không thể tải sổ địa chỉ.');
    }
  }, []);

  useEffect(() => {
    if (!user || user.role !== 'CUSTOMER') return;
    let active = true;
    setSummaryLoading(true);
    setAddressesError('');
    Promise.allSettled([
      fetchWithSession<BuyerOrder[]>('/orders/mine'),
      fetchWithSession<Address[]>('/auth/addresses'),
      getFavorites(),
    ]).then(([ordersRes, addressesRes, favsRes]) => {
      if (!active) return;
      if (ordersRes.status === 'fulfilled') setOrders(ordersRes.value);
      if (addressesRes.status === 'fulfilled') setAddresses(addressesRes.value);
      else {
        setAddressesError(
          addressesRes.reason instanceof ApiError ? addressesRes.reason.message : 'Không thể tải sổ địa chỉ.',
        );
      }
      if (favsRes.status === 'fulfilled') setFavoriteCount(favsRes.value.length);
      setSummaryLoading(false);
    });
    return () => {
      active = false;
    };
  }, [user]);

  if (verifying) return <StoreSkeleton label="Đang xác thực tài khoản…" className="max-w-md" />;
  if (verificationError) {
    return (
      <div className="mx-auto max-w-md px-4 py-10 sm:py-16">
        <section className={sectionClass}>
          <h1 className="text-2xl font-bold text-store-ink">Chưa thể xác thực tài khoản</h1>
          <p role="alert" className="text-sm leading-relaxed text-store-muted">
            Hệ thống tạm thời chưa phản hồi. Kiểm tra kết nối mạng và thử lại.
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={buttonClass} onClick={() => setRevision((value) => value + 1)}>
              Thử lại
            </button>
            <button
              type="button"
              className={secondaryButton}
              onClick={() => { clearSession(true); setVerificationError(false); }}
            >
              Đăng xuất
            </button>
          </div>
        </section>
      </div>
    );
  }
  if (!user) {
    return (
      <div className="px-4 py-10 sm:py-16">
        {notice && (
          <p role="status" className="mx-auto mb-4 max-w-md rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">
            {notice}
          </p>
        )}
        <AuthForm initialMode={initialMode} initialResetToken={initialResetToken} onAuthenticated={setUser} />
      </div>
    );
  }

  const isBuyer = user.role === 'CUSTOMER';
  const currentTab: AccountTab = !isBuyer && activeTab === 'addresses' ? 'overview' : activeTab;

  const recentOrders = orders.slice(0, 3);
  const completedCount = orders.filter((o) => o.status === 'COMPLETED').length;
  const unpaidOnlineCount = orders.filter(isUnpaidOnlineOrder).length;
  const inProgressCount = orders.filter((o) =>
    ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPING'].includes(o.status),
  ).length;
  const defaultAddress = addresses.find((a) => a.isDefault) ?? addresses[0] ?? null;

  const tabMeta: Record<AccountTab, { kicker: string; title: string; subtitle: string; crumb?: string }> = {
    overview: {
      kicker: isBuyer ? 'Trung tâm tài khoản' : 'Tài khoản nội bộ',
      title: isBuyer ? `Xin chào, ${user.fullName || 'bạn'}` : 'Hồ sơ quản trị',
      subtitle: isBuyer
        ? 'Theo dõi nhanh đơn hàng gần đây, địa chỉ giao hàng và sản phẩm bạn đã lưu.'
        : 'Tài khoản nội bộ dùng để quản trị hệ thống và vận hành đơn hàng tại TechStore.',
    },
    addresses: {
      kicker: 'Trung tâm tài khoản',
      title: 'Sổ địa chỉ giao hàng',
      subtitle: 'Thêm, chỉnh sửa hoặc chọn địa chỉ nhận hàng mặc định cho các đơn hàng tiếp theo.',
      crumb: 'Sổ địa chỉ',
    },
    security: {
      kicker: 'Trung tâm tài khoản',
      title: 'Bảo mật & Mật khẩu',
      subtitle: 'Cập nhật mật khẩu định kỳ để giữ an toàn cho tài khoản của bạn.',
      crumb: 'Bảo mật & Mật khẩu',
    },
  };

  function handleLogout() {
    clearSession(true);
    setUser(null);
    showToast('Bạn đã đăng xuất.', 'info');
    router.replace('/tai-khoan');
  }

  const navItemClass = (active: boolean) =>
    `flex items-center justify-between gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
      active
        ? 'bg-store-secondary text-store-primary font-semibold'
        : 'text-store-ink/85 hover:bg-store-subtle hover:text-store-ink'
    }`;

  return (
    <div className="mx-auto max-w-[1400px] space-y-6 px-4 py-7 sm:px-6 md:py-10">
      <Breadcrumb
        items={
          tabMeta[currentTab].crumb
            ? [
                { label: 'Trang chủ', href: '/' },
                { label: 'Tài khoản' },
                { label: tabMeta[currentTab].crumb! },
              ]
            : [{ label: 'Trang chủ', href: '/' }, { label: 'Tài khoản' }]
        }
      />

      <div className="grid items-start gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
        {/* Left Account Sidebar */}
        <aside className="store-panel overflow-hidden lg:sticky lg:top-24">
          <div className="flex items-center gap-3.5 border-b border-store-border bg-store-subtle/60 p-5">
            <div
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-store-primary text-sm font-bold tracking-wide text-white"
              aria-hidden="true"
            >
              {initialsFor(user.fullName, user.email)}
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <p className="truncate text-sm font-bold text-store-ink">{user.fullName || user.email}</p>
              <p className="truncate text-xs text-store-muted">{user.email}</p>
              <div className="pt-0.5">
                <StatusBadge tone={isBuyer ? 'sage' : 'accent'}>{ROLE_LABELS[user.role]}</StatusBadge>
              </div>
            </div>
          </div>

          <nav
            aria-label="Điều hướng tài khoản"
            className="flex flex-col gap-1 p-2.5"
          >
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              className={`${navItemClass(currentTab === 'overview')} w-full`}
            >
              <span className="flex items-center gap-2.5">
                <LayoutDashboard className="h-4 w-4 shrink-0" aria-hidden="true" />
                Tổng quan
              </span>
            </button>

            {isBuyer ? (
              <>
                <Link href="/tai-khoan/don-hang" className={`${navItemClass(false)} w-full`}>
                  <span className="flex items-center gap-2.5">
                    <Package className="h-4 w-4 shrink-0 text-store-primary" aria-hidden="true" />
                    Đơn hàng của tôi
                  </span>
                  {!summaryLoading && (
                    <span className="rounded-full bg-store-subtle px-2 py-0.5 text-xs font-semibold tabular-nums text-store-muted">
                      {orders.length}
                    </span>
                  )}
                </Link>

                <button
                  type="button"
                  onClick={() => setActiveTab('addresses')}
                  className={`${navItemClass(currentTab === 'addresses')} w-full`}
                >
                  <span className="flex items-center gap-2.5">
                    <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                    Sổ địa chỉ
                  </span>
                  {!summaryLoading && (
                    <span className="rounded-full bg-store-subtle px-2 py-0.5 text-xs font-semibold tabular-nums text-store-muted">
                      {addresses.length}
                    </span>
                  )}
                </button>

                <Link href="/yeu-thich" className={`${navItemClass(false)} w-full`}>
                  <span className="flex items-center gap-2.5">
                    <Heart className="h-4 w-4 shrink-0 text-store-primary" aria-hidden="true" />
                    Sản phẩm yêu thích
                  </span>
                  {!summaryLoading && (
                    <span className="rounded-full bg-store-subtle px-2 py-0.5 text-xs font-semibold tabular-nums text-store-muted">
                      {favoriteCount}
                    </span>
                  )}
                </Link>
              </>
            ) : (
              <>
                {user.role === 'ADMIN' && (
                  <Link href="/admin" className={`${navItemClass(false)} w-full`}>
                    <span className="flex items-center gap-2.5">
                      <ShieldCheck className="h-4 w-4 shrink-0 text-store-primary" aria-hidden="true" />
                      Trang quản trị
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-store-muted" aria-hidden="true" />
                  </Link>
                )}
                <Link href="/portal" className={`${navItemClass(false)} w-full`}>
                  <span className="flex items-center gap-2.5">
                    <Package className="h-4 w-4 shrink-0 text-store-primary" aria-hidden="true" />
                    Trang vận hành
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-store-muted" aria-hidden="true" />
                </Link>
              </>
            )}

            <button
              type="button"
              onClick={() => setActiveTab('security')}
              className={`${navItemClass(currentTab === 'security')} w-full`}
            >
              <span className="flex items-center gap-2.5">
                <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                Bảo mật & Mật khẩu
              </span>
            </button>
          </nav>

          <div className="border-t border-store-border p-2.5">
            <button
              type="button"
              onClick={handleLogout}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-store-muted transition-colors hover:bg-red-50 hover:text-store-error"
            >
              <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
              Đăng xuất
            </button>
          </div>
        </aside>

        {/* Right Main Workspace */}
        <div className="min-w-0 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-store-border pb-4">
            <div className="space-y-1">
              <p className="store-kicker">{tabMeta[currentTab].kicker}</p>
              <h1 className="text-2xl font-bold tracking-tight text-store-ink sm:text-3xl">
                {tabMeta[currentTab].title}
              </h1>
              <p className="text-sm text-store-muted">{tabMeta[currentTab].subtitle}</p>
            </div>
            {currentTab === 'overview' && isBuyer && (
              <Link href="/products" className={`${secondaryButton} min-h-10 gap-2 px-4 py-2 text-sm`}>
                <ShoppingBag className="h-4 w-4 text-store-primary" aria-hidden="true" />
                Tiếp tục mua sắm
              </Link>
            )}
            {currentTab === 'overview' && !isBuyer && (
              <Link
                href={user.role === 'ADMIN' ? '/admin' : '/portal'}
                className={`${buttonClass} min-h-10 gap-2 px-4 py-2 text-sm`}
              >
                {user.role === 'ADMIN' ? 'Mở trang quản trị' : 'Mở trang vận hành'}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            )}
          </div>

          {currentTab === 'overview' && isBuyer && (
            <>
              {/* KPI Summary Strip */}
              <div className="grid gap-4 sm:grid-cols-3">
                <Link
                  href="/tai-khoan/don-hang"
                  className="store-panel group flex flex-col justify-between gap-3 p-5 transition-colors hover:border-store-primary/40"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-store-muted">
                      Tổng đơn hàng
                    </span>
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-store-secondary text-store-primary">
                      <Package className="h-4 w-4" aria-hidden="true" />
                    </span>
                  </div>
                  <div>
                    <p className="text-3xl font-bold tabular-nums text-store-ink">
                      {summaryLoading ? '—' : orders.length}
                    </p>
                    <p className="mt-1 text-xs text-store-muted">
                      {summaryLoading
                        ? 'Đang tải…'
                        : completedCount > 0
                          ? `${completedCount} đơn đã giao thành công`
                          : 'Xem toàn bộ lịch sử mua sắm'}
                    </p>
                  </div>
                </Link>

                <Link
                  href={unpaidOnlineCount > 0 ? '/tai-khoan/don-hang?filter=unpaid' : '/tai-khoan/don-hang?filter=active'}
                  className="store-panel group flex flex-col justify-between gap-3 p-5 transition-colors hover:border-store-primary/40"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-store-muted">
                      Đang xử lý / Chờ TT
                    </span>
                    <span
                      className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                        unpaidOnlineCount > 0
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-store-secondary text-store-primary'
                      }`}
                    >
                      {unpaidOnlineCount > 0 ? (
                        <QrCode className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Clock className="h-4 w-4" aria-hidden="true" />
                      )}
                    </span>
                  </div>
                  <div>
                    <p className="text-3xl font-bold tabular-nums text-store-ink">
                      {summaryLoading ? '—' : inProgressCount}
                    </p>
                    <p className="mt-1 text-xs text-store-muted">
                      {summaryLoading ? (
                        'Đang tải…'
                      ) : unpaidOnlineCount > 0 ? (
                        <span className="font-medium text-amber-800">
                          {unpaidOnlineCount} đơn chờ chuyển khoản / QR
                        </span>
                      ) : (
                        'Không có đơn chờ thanh toán'
                      )}
                    </p>
                  </div>
                </Link>

                <Link
                  href="/yeu-thich"
                  className="store-panel group flex flex-col justify-between gap-3 p-5 transition-colors hover:border-store-primary/40"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-store-muted">
                      Sản phẩm yêu thích
                    </span>
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-store-secondary text-store-primary">
                      <Heart className="h-4 w-4" aria-hidden="true" />
                    </span>
                  </div>
                  <div>
                    <p className="text-3xl font-bold tabular-nums text-store-ink">
                      {summaryLoading ? '—' : favoriteCount}
                    </p>
                    <p className="mt-1 text-xs text-store-muted">
                      {summaryLoading ? 'Đang tải…' : 'Mở danh sách đã lưu để xem giá & tồn kho'}
                    </p>
                  </div>
                </Link>
              </div>

              {/* Recent Orders Panel */}
              <section className="store-panel overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-store-border px-5 py-4 sm:px-6">
                  <div>
                    <h2 className="text-base font-semibold text-store-ink">Đơn hàng gần đây</h2>
                    <p className="text-xs text-store-muted">
                      3 đơn hàng mới nhất và trạng thái thanh toán của bạn.
                    </p>
                  </div>
                  <Link
                    href="/tai-khoan/don-hang"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-store-primary hover:underline underline-offset-4"
                  >
                    Xem tất cả
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>

                {summaryLoading ? (
                  <div className="space-y-3 p-5 sm:p-6">
                    <div className="h-16 rounded-xl bg-store-subtle motion-safe:animate-pulse" />
                    <div className="h-16 rounded-xl bg-store-subtle motion-safe:animate-pulse" />
                  </div>
                ) : recentOrders.length === 0 ? (
                  <div className="flex flex-col items-start justify-between gap-3 p-5 sm:flex-row sm:items-center sm:p-6">
                    <div>
                      <p className="text-sm font-medium text-store-ink">Bạn chưa có đơn hàng nào</p>
                      <p className="mt-0.5 text-sm text-store-muted">
                        Khám phá danh mục thiết bị gia dụng chính hãng và đặt đơn đầu tiên của bạn.
                      </p>
                    </div>
                    <Link href="/products" className={`${buttonClass} min-h-10 shrink-0 px-4 py-2 text-sm`}>
                      Khám phá sản phẩm
                    </Link>
                  </div>
                ) : (
                  <ul className="divide-y divide-store-border">
                    {recentOrders.map((order) => {
                      const firstItem = order.items[0];
                      const extraCount = Math.max(0, order.items.length - 1);
                      const needsPayment = isUnpaidOnlineOrder(order);
                      return (
                        <li
                          key={order.id}
                          className="flex flex-col justify-between gap-3 px-5 py-4 transition-colors hover:bg-store-surface/70 sm:flex-row sm:items-center sm:px-6"
                        >
                          <div className="min-w-0 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-sm font-semibold text-store-ink">
                                {order.orderCode}
                              </span>
                              <StatusBadge tone={statusTone(order.status)}>
                                {ORDER_STATUS[order.status] ?? order.status}
                              </StatusBadge>
                              <StatusBadge tone={statusTone(order.paymentStatus)}>
                                {PAYMENT_STATUS[order.paymentStatus] ?? order.paymentStatus}
                              </StatusBadge>
                            </div>
                            <p className="truncate text-sm text-store-ink">
                              {firstItem ? (
                                <>
                                  {firstItem.productName}
                                  <span className="text-store-muted"> ×{firstItem.quantity}</span>
                                  {extraCount > 0 && (
                                    <span className="text-store-muted"> · +{extraCount} sản phẩm khác</span>
                                  )}
                                </>
                              ) : (
                                'Đơn hàng TechStore'
                              )}
                            </p>
                            <p className="text-xs text-store-muted">{formatDate(order.createdAt)}</p>
                          </div>

                          <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 sm:justify-end">
                            <p className="text-base font-bold tabular-nums text-store-ink">
                              {formatPrice(order.finalAmount)}
                            </p>
                            {needsPayment ? (
                              <Link
                                href={`/checkout/success?orderCode=${encodeURIComponent(order.orderCode)}`}
                                className="store-button-primary min-h-9 gap-1.5 px-3.5 py-1.5 text-xs"
                              >
                                <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                                {order.paymentProvider === 'BANK_TRANSFER' ? 'Thanh toán / QR' : 'Thanh toán ngay'}
                              </Link>
                            ) : (
                              <Link
                                href={`/checkout/success?orderCode=${encodeURIComponent(order.orderCode)}`}
                                className="store-button-secondary min-h-9 gap-1 px-3 py-1.5 text-xs"
                              >
                                Chi tiết
                                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                              </Link>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              {/* Profile & Default Address 2-column Row */}
              <div className="grid gap-5 md:grid-cols-2">
                <section className="store-panel flex flex-col justify-between gap-4 p-5 sm:p-6">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="flex items-center gap-2 text-base font-semibold text-store-ink">
                        <User className="h-4 w-4 text-store-primary" aria-hidden="true" />
                        Thông tin cá nhân
                      </h2>
                      <StatusBadge tone="sage">{ROLE_LABELS[user.role]}</StatusBadge>
                    </div>
                    <dl className="grid gap-2.5 text-sm">
                      <div className="flex items-baseline justify-between gap-4 border-b border-store-border/70 pb-2">
                        <dt className="text-store-muted">Họ và tên</dt>
                        <dd className="text-right font-medium text-store-ink">{user.fullName || 'Chưa cập nhật'}</dd>
                      </div>
                      <div className="flex items-baseline justify-between gap-4 border-b border-store-border/70 pb-2">
                        <dt className="text-store-muted">Email</dt>
                        <dd className="truncate text-right font-medium text-store-ink">{user.email}</dd>
                      </div>
                      <div className="flex items-baseline justify-between gap-4">
                        <dt className="text-store-muted">Số điện thoại</dt>
                        <dd className="text-right font-medium tabular-nums text-store-ink">
                          {user.phone || defaultAddress?.phone || 'Chưa cập nhật'}
                        </dd>
                      </div>
                    </dl>
                  </div>
                  <div className="border-t border-store-border pt-3.5">
                    <button
                      type="button"
                      onClick={() => setActiveTab('security')}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-store-primary hover:underline underline-offset-4"
                    >
                      Đổi mật khẩu tài khoản
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </section>

                <section className="store-panel flex flex-col justify-between gap-4 p-5 sm:p-6">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="flex items-center gap-2 text-base font-semibold text-store-ink">
                        <MapPin className="h-4 w-4 text-store-primary" aria-hidden="true" />
                        Địa chỉ giao hàng mặc định
                      </h2>
                      {defaultAddress?.isDefault && <StatusBadge tone="sage">Mặc định</StatusBadge>}
                    </div>

                    {summaryLoading ? (
                      <div className="h-20 rounded-xl bg-store-subtle motion-safe:animate-pulse" />
                    ) : defaultAddress ? (
                      <div className="rounded-xl border border-store-border bg-store-surface/70 p-4 text-sm">
                        <p className="font-semibold text-store-ink">
                          {defaultAddress.recipientName}{' '}
                          <span className="font-normal tabular-nums text-store-muted">· {defaultAddress.phone}</span>
                        </p>
                        <p className="mt-1.5 leading-relaxed text-store-muted">
                          {formatFullAddress(defaultAddress)}
                        </p>
                      </div>
                    ) : (
                      <p className="rounded-xl border border-dashed border-store-border-strong bg-store-surface/50 p-4 text-sm text-store-muted">
                        Chưa có địa chỉ giao hàng đã lưu. Thêm địa chỉ để thanh toán nhanh hơn.
                      </p>
                    )}
                  </div>

                  <div className="border-t border-store-border pt-3.5">
                    <button
                      type="button"
                      onClick={() => setActiveTab('addresses')}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-store-primary hover:underline underline-offset-4"
                    >
                      Quản lý sổ địa chỉ ({addresses.length})
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </section>
              </div>
            </>
          )}

          {currentTab === 'overview' && !isBuyer && (
            <div className="grid gap-5 md:grid-cols-2">
              <section className="store-panel space-y-4 p-5 sm:p-6">
                <h2 className="flex items-center gap-2 text-base font-semibold text-store-ink">
                  <User className="h-4 w-4 text-store-primary" aria-hidden="true" />
                  Thông tin tài khoản nội bộ
                </h2>
                <dl className="grid gap-2.5 text-sm">
                  <div className="flex items-baseline justify-between gap-4 border-b border-store-border/70 pb-2">
                    <dt className="text-store-muted">Họ và tên</dt>
                    <dd className="text-right font-medium text-store-ink">{user.fullName || '—'}</dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-4 border-b border-store-border/70 pb-2">
                    <dt className="text-store-muted">Email</dt>
                    <dd className="text-right font-medium text-store-ink">{user.email}</dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-4">
                    <dt className="text-store-muted">Vai trò</dt>
                    <dd className="text-right">
                      <StatusBadge tone="accent">{ROLE_LABELS[user.role]}</StatusBadge>
                    </dd>
                  </div>
                </dl>
              </section>

              <section className="store-panel flex flex-col justify-between gap-4 p-5 sm:p-6">
                <div className="space-y-2">
                  <h2 className="flex items-center gap-2 text-base font-semibold text-store-ink">
                    <ShieldCheck className="h-4 w-4 text-store-primary" aria-hidden="true" />
                    Chế độ Xem trước cửa hàng
                  </h2>
                  <p className="text-sm leading-relaxed text-store-muted">
                    Tài khoản {ROLE_LABELS[user.role]} không thể đặt hàng, thêm giỏ hàng hay gửi đánh giá trên cửa hàng
                    để đảm bảo dữ liệu doanh thu luôn tách biệt.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  {user.role === 'ADMIN' && (
                    <Link href="/admin" className={`${buttonClass} min-h-10 gap-1.5 px-4 py-2 text-sm`}>
                      Trang quản trị <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  )}
                  <Link href="/portal" className={`${secondaryButton} min-h-10 gap-1.5 px-4 py-2 text-sm`}>
                    Trang vận hành <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </section>
            </div>
          )}

          {currentTab === 'addresses' && isBuyer && (
            <AddressBook
              addresses={addresses}
              loading={summaryLoading}
              error={addressesError}
              onReload={loadAddresses}
            />
          )}

          {currentTab === 'security' && (
            <PasswordForm
              onChanged={() => {
                setNotice('Mật khẩu đã đổi. Đăng nhập lại để tiếp tục.');
                clearSession(true);
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
