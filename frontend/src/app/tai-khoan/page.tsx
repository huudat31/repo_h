'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Heart, LogOut, MapPin, Package, ShieldCheck, Trash2 } from 'lucide-react';
import AddressFields, { buttonClass, EMPTY_ADDRESS, fieldClass } from '@/components/AddressFields';
import ConfirmDialog from '@/components/ConfirmDialog';
import { StoreSkeleton } from '@/components/StoreState';
import Breadcrumb from '@/components/ui/Breadcrumb';
import PasswordInput from '@/components/ui/PasswordInput';
import StatusBadge from '@/components/ui/StatusBadge';
import { showToast } from '@/components/ui/ToastProvider';
import { ApiError, fetchApi } from '@/lib/api';
import type { Address, AddressFields as AddressInput } from '@/lib/orders';
import { clearSession, fetchWithSession, getToken, saveSession, SESSION_EVENT, type Session, type SessionUser } from '@/lib/session';

const secondaryButton = 'store-button-secondary';
const sectionClass = 'store-panel space-y-5 p-5 sm:p-7';

const ROLE_LABELS: Record<SessionUser['role'], string> = {
  CUSTOMER: 'Khách hàng',
  STAFF: 'Nhân viên vận hành',
  ADMIN: 'Quản trị viên',
};

function AuthForm({ initialRegister, onAuthenticated }: { initialRegister: boolean; onAuthenticated: (user: SessionUser) => void }) {
  const router = useRouter();
  const [register, setRegister] = useState(initialRegister);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      const session = await fetchApi<Session>(register ? '/auth/register' : '/auth/login', {
        method: 'POST',
        body: JSON.stringify(Object.fromEntries(fields)),
      });
      saveSession(session);
      onAuthenticated(session.user);
      showToast(register ? 'Tạo tài khoản thành công.' : 'Đăng nhập thành công.', 'success');
      const next = new URLSearchParams(window.location.search).get('next');
      const allowed = session.user.role === 'ADMIN' ? ['/admin', '/portal'] : session.user.role === 'STAFF' ? ['/portal'] : ['/checkout', '/yeu-thich', '/tai-khoan/don-hang'];
      if (next && allowed.includes(next)) router.replace(next);
      else router.replace(session.user.role === 'CUSTOMER' ? '/tai-khoan' : '/portal');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không thể kết nối. Vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-md space-y-4">
      <section className={sectionClass}>
        <div className="space-y-1.5">
          <p className="store-kicker">Tài khoản TechStore</p>
          <h1 className="text-2xl font-bold tracking-tight text-store-ink sm:text-3xl">
            {register ? 'Tạo tài khoản' : 'Đăng nhập'}
          </h1>
          <p className="text-sm leading-relaxed text-store-muted">
            {register
              ? 'Lưu sổ địa chỉ, theo dõi đơn hàng và quản lý sản phẩm yêu thích.'
              : 'Đăng nhập để quản lý đơn hàng, địa chỉ giao hàng hoặc truy cập trang vận hành.'}
          </p>
        </div>

        <form onSubmit={submit} className="space-y-4">
          {register && (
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
          <label className="store-label">
            Email
            <input name="email" type="email" autoComplete="email" className={fieldClass} required maxLength={254} />
          </label>
          <label className="store-label">
            Mật khẩu
            <PasswordInput
              name="password"
              autoComplete={register ? 'new-password' : 'current-password'}
              required
              minLength={register ? 8 : undefined}
            />
          </label>
          {error && (
            <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-store-error">
              {error}
            </p>
          )}
          <button className={`${buttonClass} w-full`} disabled={busy}>
            {busy ? 'Đang xử lý…' : register ? 'Đăng ký' : 'Đăng nhập'}
          </button>
        </form>

        <div className="border-t border-store-border pt-4 text-sm text-store-muted">
          {register ? 'Đã có tài khoản?' : 'Chưa có tài khoản?'}{' '}
          <button
            type="button"
            className="font-semibold text-store-primary underline-offset-4 hover:underline"
            onClick={() => { setRegister(!register); setError(''); }}
            disabled={busy}
          >
            {register ? 'Đăng nhập' : 'Đăng ký'}
          </button>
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
    <section className={sectionClass}>
      <div className="space-y-1">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-store-ink">
          <ShieldCheck className="h-5 w-5 text-store-primary" aria-hidden="true" />
          Đổi mật khẩu
        </h2>
        <p className="text-sm text-store-muted">Sử dụng mật khẩu tối thiểu 8 ký tự để bảo vệ tài khoản.</p>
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
        <button className={`${buttonClass} justify-self-start`} disabled={busy}>
          {busy ? 'Đang lưu…' : 'Cập nhật mật khẩu'}
        </button>
      </form>
    </section>
  );
}

function AddressBook() {
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [deletingAddress, setDeletingAddress] = useState<Address | null>(null);
  const [form, setForm] = useState<AddressInput>(EMPTY_ADDRESS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function load() {
    setLoading(true);
    setError('');
    try {
      setAddresses(await fetchWithSession<Address[]>('/auth/addresses'));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không thể tải sổ địa chỉ.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (editing === null) return;
    setBusy(true);
    setError('');
    try {
      const path = editing ? `/auth/addresses/${editing}` : '/auth/addresses';
      const { recipientName, phone, provinceName, districtName, wardName, detailAddress, isDefault } = form;
      await fetchWithSession(path, {
        method: editing ? 'PATCH' : 'POST',
        body: JSON.stringify({ recipientName, phone, provinceName, districtName, wardName, detailAddress, isDefault }),
      });
      setEditing(null);
      showToast(editing ? 'Đã cập nhật địa chỉ giao hàng.' : 'Đã thêm địa chỉ giao hàng.', 'success');
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không thể lưu địa chỉ.');
    } finally {
      setBusy(false);
    }
  }

  async function confirmRemove(id: string) {
    setDeletingAddress(null);
    setBusy(true);
    setError('');
    try {
      await fetchWithSession(`/auth/addresses/${id}`, { method: 'DELETE' });
      showToast('Đã xóa địa chỉ khỏi sổ địa chỉ.', 'info');
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không thể xóa địa chỉ.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={sectionClass}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-store-ink">
          <MapPin className="h-5 w-5 text-store-primary" aria-hidden="true" />
          Sổ địa chỉ
        </h2>
        {editing === null && (
          <button
            type="button"
            className={secondaryButton}
            onClick={() => { setEditing(''); setForm(EMPTY_ADDRESS); }}
            disabled={busy}
          >
            Thêm địa chỉ
          </button>
        )}
      </div>

      {error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-store-error">
          <span>{error}</span>
          {editing === null && (
            <button type="button" onClick={load} className="font-semibold underline">
              Tải lại
            </button>
          )}
        </div>
      )}

      {editing !== null ? (
        <form onSubmit={save} className="space-y-4">
          <AddressFields prefix="account" value={form} onChange={setForm} />
          <label className="flex min-h-10 items-center gap-2.5 text-sm text-store-ink">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-store-border-strong accent-store-primary"
              checked={form.isDefault}
              onChange={(event) => setForm({ ...form, isDefault: event.target.checked })}
            />
            Đặt làm địa chỉ mặc định
          </label>
          <div className="flex flex-wrap gap-2">
            <button className={buttonClass} disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu địa chỉ'}</button>
            <button type="button" className={secondaryButton} disabled={busy} onClick={() => setEditing(null)}>Hủy</button>
          </div>
        </form>
      ) : loading ? (
        <div className="space-y-3" role="status" aria-label="Đang tải địa chỉ">
          <div className="h-24 rounded-xl bg-store-subtle motion-safe:animate-pulse" />
          <div className="h-24 rounded-xl bg-store-subtle motion-safe:animate-pulse" />
        </div>
      ) : addresses.length === 0 ? (
        !error && (
          <div className="store-panel-subtle p-5 text-sm text-store-muted">
            Chưa có địa chỉ giao hàng đã lưu. Thêm địa chỉ để thanh toán nhanh hơn.
          </div>
        )
      ) : (
        <ul className="grid gap-3">
          {addresses.map((address) => (
            <li key={address.id} className="rounded-xl border border-store-border bg-store-bg/60 p-4 transition-colors hover:border-store-border-strong">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <strong className="font-semibold text-store-ink">{address.recipientName}</strong>
                <span className="text-store-muted tabular-nums">{address.phone}</span>
                {address.isDefault && <StatusBadge tone="sage">Mặc định</StatusBadge>}
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-store-muted">
                {[address.detailAddress, address.wardName, address.districtName, address.provinceName].filter(Boolean).join(', ')}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  className="store-button-secondary min-h-9 px-3 py-1.5 text-xs"
                  disabled={busy}
                  onClick={() => { setEditing(address.id); setForm(address); }}
                >
                  Sửa
                </button>
                <button
                  type="button"
                  className="store-button-ghost min-h-9 gap-1.5 px-3 py-1.5 text-xs text-store-error hover:bg-red-50 hover:text-store-error"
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
  const [initialRegister, setInitialRegister] = useState(false);
  const [notice, setNotice] = useState('');
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setInitialRegister(new URLSearchParams(window.location.search).get('mode') === 'register');
    setVerificationError(false);
    if (!getToken()) {
      setUser(null);
      setVerifying(false);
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
            <button type="button" className={buttonClass} onClick={() => setRevision((value) => value + 1)}>Thử lại</button>
            <button type="button" className={secondaryButton} onClick={() => { clearSession(); setVerificationError(false); }}>Đăng xuất</button>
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
        <AuthForm initialRegister={initialRegister} onAuthenticated={setUser} />
      </div>
    );
  }

  const isBuyer = user.role === 'CUSTOMER';
  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6 md:py-12">
      <Breadcrumb items={[{ label: 'Trang chủ', href: '/' }, { label: 'Tài khoản' }]} />

      <div className="store-panel flex flex-wrap items-center justify-between gap-4 p-5 sm:p-7">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-store-ink sm:text-3xl">Tài khoản</h1>
            <StatusBadge tone={isBuyer ? 'sage' : 'accent'}>{ROLE_LABELS[user.role]}</StatusBadge>
          </div>
          <p className="text-sm text-store-muted">
            {user.fullName || user.email} · {user.email}
          </p>
        </div>
        <button
          type="button"
          className={`${secondaryButton} gap-2`}
          onClick={() => {
            clearSession();
            setUser(null);
            showToast('Bạn đã đăng xuất.', 'info');
            router.replace('/tai-khoan');
          }}
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Đăng xuất
        </button>
      </div>

      <nav className="flex flex-wrap gap-3" aria-label="Tiện ích tài khoản">
        {isBuyer ? (
          <>
            <Link className={`${secondaryButton} gap-2`} href="/tai-khoan/don-hang">
              <Package className="h-4 w-4 text-store-primary" aria-hidden="true" />
              Đơn hàng của tôi
            </Link>
            <Link className={`${secondaryButton} gap-2`} href="/yeu-thich">
              <Heart className="h-4 w-4 text-store-primary" aria-hidden="true" />
              Sản phẩm yêu thích
            </Link>
          </>
        ) : (
          <>
            <Link className={`${buttonClass} gap-2`} href="/portal">
              Mở trang vận hành <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            {user.role === 'ADMIN' && (
              <Link className={`${secondaryButton} gap-2`} href="/admin">
                Mở trang quản trị <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            )}
          </>
        )}
      </nav>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        {isBuyer && <AddressBook />}
        <PasswordForm
          onChanged={() => {
            setNotice('Mật khẩu đã đổi. Đăng nhập lại để tiếp tục.');
            clearSession();
          }}
        />
      </div>
    </div>
  );
}
