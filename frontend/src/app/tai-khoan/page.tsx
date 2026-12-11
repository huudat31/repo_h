'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Heart, MapPin, Package, ShieldCheck } from 'lucide-react';
import AddressFields, { buttonClass, EMPTY_ADDRESS, fieldClass } from '@/components/AddressFields';
import { StoreSkeleton } from '@/components/StoreState';
import { ApiError, fetchApi } from '@/lib/api';
import type { Address, AddressFields as AddressInput } from '@/lib/orders';
import { clearSession, fetchWithSession, getToken, saveSession, SESSION_EVENT, type Session, type SessionUser } from '@/lib/session';

const secondaryButton = 'store-button-secondary';
const sectionClass = 'store-panel space-y-5 p-5 sm:p-7';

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
    <div className="mx-auto w-full max-w-md">
      <section className={sectionClass}>
        <h1 className="text-2xl font-bold text-slate-900">{register ? 'Tạo tài khoản' : 'Đăng nhập'}</h1>
        <form onSubmit={submit} className="space-y-4">
          {register && (
            <>
              <label className="block space-y-1 text-sm font-medium">
                Họ và tên
                <input name="fullName" autoComplete="name" className={fieldClass} required maxLength={100} />
              </label>
              <label className="block space-y-1 text-sm font-medium">
                Số điện thoại (không bắt buộc)
                <input name="phone" type="tel" autoComplete="tel" className={fieldClass} maxLength={20} />
              </label>
            </>
          )}
          <label className="block space-y-1 text-sm font-medium">
            Email
            <input name="email" type="email" autoComplete="email" className={fieldClass} required maxLength={254} />
          </label>
          <label className="block space-y-1 text-sm font-medium">
            Mật khẩu
            <input name="password" type="password" autoComplete={register ? 'new-password' : 'current-password'} className={fieldClass} required minLength={register ? 8 : undefined} />
          </label>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          <button className={`${buttonClass} w-full`} disabled={busy}>{busy ? 'Đang xử lý…' : register ? 'Đăng ký' : 'Đăng nhập'}</button>
        </form>
        <p className="text-sm text-slate-600">
          {register ? 'Đã có tài khoản?' : 'Chưa có tài khoản?'}{' '}
          <button className="font-semibold text-blue-700 hover:underline" onClick={() => { setRegister(!register); setError(''); }} disabled={busy}>
            {register ? 'Đăng nhập' : 'Đăng ký'}
          </button>
        </p>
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
      onChanged();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không thể cập nhật mật khẩu. Vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={sectionClass}>
      <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900"><ShieldCheck className="h-5 w-5 text-blue-700" /> Đổi mật khẩu</h2>
      <form onSubmit={submit} className="grid max-w-lg gap-4">
        <label className="space-y-1 text-sm font-medium">
          Mật khẩu hiện tại
          <input name="currentPassword" type="password" autoComplete="current-password" className={fieldClass} required />
        </label>
        <label className="space-y-1 text-sm font-medium">
          Mật khẩu mới (ít nhất 8 ký tự)
          <input name="newPassword" type="password" autoComplete="new-password" className={fieldClass} minLength={8} required />
        </label>
        <label className="space-y-1 text-sm font-medium">
          Nhập lại mật khẩu mới
          <input name="confirmPassword" type="password" autoComplete="new-password" className={fieldClass} minLength={8} required />
        </label>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <button className={`${buttonClass} justify-self-start`} disabled={busy}>{busy ? 'Đang lưu…' : 'Cập nhật mật khẩu'}</button>
      </form>
    </section>
  );
}

function AddressBook() {
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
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
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không thể lưu địa chỉ.');
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (!window.confirm('Xóa địa chỉ này khỏi sổ địa chỉ?')) return;
    setBusy(true);
    setError('');
    try {
      await fetchWithSession(`/auth/addresses/${id}`, { method: 'DELETE' });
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
        <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900"><MapPin className="h-5 w-5 text-blue-700" /> Sổ địa chỉ</h2>
        {editing === null && (
          <button className={secondaryButton} onClick={() => { setEditing(''); setForm(EMPTY_ADDRESS); }} disabled={busy}>Thêm địa chỉ</button>
        )}
      </div>
      {error && <p role="alert" className="text-sm text-red-700">{error}{editing === null && <button onClick={load} className="ml-2 underline">Tải lại</button>}</p>}
      {editing !== null ? (
        <form onSubmit={save} className="space-y-4">
          <AddressFields prefix="account" value={form} onChange={setForm} />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.isDefault} onChange={(event) => setForm({ ...form, isDefault: event.target.checked })} /> Đặt làm địa chỉ mặc định</label>
          <div className="flex gap-2">
            <button className={buttonClass} disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu địa chỉ'}</button>
            <button type="button" className={secondaryButton} disabled={busy} onClick={() => setEditing(null)}>Hủy</button>
          </div>
        </form>
      ) : loading ? (
        <p role="status" className="text-sm text-slate-600">Đang tải địa chỉ…</p>
      ) : addresses.length === 0 ? (
        !error && <p className="text-sm text-slate-600">Chưa có địa chỉ giao hàng đã lưu.</p>
      ) : (
        <ul className="grid gap-3">
          {addresses.map((address) => (
            <li key={address.id} className="rounded-xl border border-slate-200 p-4">
              <div className="flex flex-wrap gap-2 text-sm">
                <strong>{address.recipientName}</strong>
                <span className="text-slate-600">{address.phone}</span>
                {address.isDefault && <span className="rounded bg-blue-50 px-2 text-xs leading-5 text-blue-800">Mặc định</span>}
              </div>
              <p className="mt-1 text-sm text-slate-600">{[address.detailAddress, address.wardName, address.districtName, address.provinceName].filter(Boolean).join(', ')}</p>
              <div className="mt-3 flex gap-2">
                <button className={secondaryButton} disabled={busy} onClick={() => { setEditing(address.id); setForm(address); }}>Sửa</button>
                <button className={secondaryButton} disabled={busy} onClick={() => remove(address.id)}>Xóa</button>
              </div>
            </li>
          ))}
        </ul>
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
      <div className="mx-auto max-w-md px-4 py-10">
        <section className={sectionClass}>
          <h1 className="text-2xl font-bold">Chưa thể xác thực tài khoản</h1>
          <p role="alert" className="text-sm text-store-muted">Kiểm tra kết nối và thử lại.</p>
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
        {notice && <p role="status" className="mx-auto mb-3 max-w-md rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">{notice}</p>}
        <AuthForm initialRegister={initialRegister} onAuthenticated={setUser} />
      </div>
    );
  }

  const isBuyer = user.role === 'CUSTOMER';
  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 md:py-12">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">Tài khoản</h1>
          <p className="mt-1 text-sm text-slate-600">{user.fullName || user.email} · {user.email}</p>
        </div>
        <button className={secondaryButton} onClick={() => { clearSession(); setUser(null); router.replace('/tai-khoan'); }}>Đăng xuất</button>
      </div>
      <nav className="flex flex-wrap gap-3" aria-label="Tiện ích tài khoản">
        {isBuyer ? (
          <>
            <Link className={`${secondaryButton} flex items-center gap-2`} href="/tai-khoan/don-hang"><Package className="h-4 w-4" /> Đơn hàng của tôi</Link>
            <Link className={`${secondaryButton} flex items-center gap-2`} href="/yeu-thich"><Heart className="h-4 w-4" /> Sản phẩm yêu thích</Link>
          </>
        ) : (
          <Link className={`${buttonClass} gap-2`} href="/portal">Mở trang vận hành <ArrowRight className="h-4 w-4" /></Link>
        )}
      </nav>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        {isBuyer && <AddressBook />}
        <PasswordForm onChanged={() => { setNotice("Mật khẩu đã đổi. Đăng nhập lại để tiếp tục."); clearSession(); }} />
      </div>
    </div>
  );
}
