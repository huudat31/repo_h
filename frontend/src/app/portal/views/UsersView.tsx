'use client';

import { useState } from 'react';
import { Edit3, Plus, ShoppingBag, Trash2, UserCog } from 'lucide-react';
import PasswordInput from '@/components/ui/PasswordInput';
import { formatPrice } from '@/lib/formatters';
import {
  badgeKindFor,
  fieldValue,
  formValues,
  initials,
  localTime,
  statusLabel,
  useResource,
  type Action,
  type Paged,
  type StaffUser,
  type UserOrderRow,
} from '../types';
import { DotBadge, EmptyState, Field, PaginationBar, Result, SearchInput, SlideDrawer } from '../components/Primitives';
import styles from '../portal.module.css';

const ROLE_FILTERS = [
  { id: '', label: 'Tất cả' },
  { id: 'CUSTOMER', label: 'Khách hàng' },
  { id: 'STAFF', label: 'Nhân viên' },
  { id: 'ADMIN', label: 'Quản trị viên' },
];

export default function UsersView({ revision, save }: { revision: number; save: Action }) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [drawerMode, setDrawerMode] = useState<'closed' | 'create' | 'edit'>('closed');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [drawerTab, setDrawerTab] = useState<'profile' | 'orders'>('profile');

  const query = new URLSearchParams({
    page: String(page),
    ...(search.trim() ? { search: search.trim() } : {}),
    ...(roleFilter ? { role: roleFilter } : {}),
  });
  const result = useResource<Paged<StaffUser>>('/operations/users?' + query.toString(), revision);
  const selectedUser = result?.data?.items.find((u) => u.id === selectedId) ?? null;

  const closeDrawer = () => {
    setDrawerMode('closed');
    setSelectedId(null);
    setDrawerTab('profile');
  };

  return (
    <>
      <div className={styles.card}>
        <div className={styles.toolbar}>
          <div className={styles.toolbarGroup}>
            <SearchInput
              value={search}
              placeholder="Tìm theo họ tên, email hoặc SĐT..."
              onChange={(val) => {
                setSearch(val);
                setPage(1);
              }}
            />
            <div className={styles.pillBar} role="group" aria-label="Lọc vai trò tài khoản">
              {ROLE_FILTERS.map((item) => (
                <button
                  key={item.id || 'all'}
                  type="button"
                  className={`${styles.pillBtn} ${roleFilter === item.id ? styles.pillBtnActive : ''}`}
                  onClick={() => {
                    setRoleFilter(item.id);
                    setPage(1);
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          <button
            type="button"
            className={styles.btnPrimary}
            onClick={() => {
              setSelectedId(null);
              setDrawerMode('create');
            }}
          >
            <Plus size={15} aria-hidden />
            Tạo tài khoản
          </button>
        </div>

        <Result result={result}>
          {({ items, total, limit }) =>
            items.length ? (
              <>
                <div className={styles.tableWrap}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Người dùng</th>
                        <th>Điện thoại</th>
                        <th>Vai trò</th>
                        <th className={styles.colNum}>Đơn / Chi tiêu</th>
                        <th>Trạng thái</th>
                        <th className={styles.colActions}>Thao tác</th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((account) => (
                        <tr key={account.id}>
                          <td>
                            <div className={styles.cellPrimary}>
                              <span
                                className={`${styles.avatar} ${account.role === 'CUSTOMER' ? styles.avatarMuted : ''}`}
                                aria-hidden="true"
                              >
                                {initials(account.fullName)}
                              </span>
                              <div className={styles.cellStack}>
                                <span className={styles.cellTitle}>{account.fullName}</span>
                                <span className={styles.cellSub}>{account.email}</span>
                              </div>
                            </div>
                          </td>
                          <td className={styles.mono}>{account.phone ?? '—'}</td>
                          <td>
                            <DotBadge kind={badgeKindFor(account.role)}>{statusLabel(account.role)}</DotBadge>
                          </td>
                          <td className={styles.colNum}>
                            {account.orderCount ? (
                              <div className={styles.cellStack} style={{ alignItems: 'flex-end' }}>
                                <span className={styles.priceMain}>{formatPrice(account.totalSpent ?? 0)}</span>
                                <span className={styles.cellSub}>{account.orderCount} đơn</span>
                              </div>
                            ) : (
                              <span className={styles.cellSub}>0 đơn</span>
                            )}
                          </td>
                          <td>
                            <DotBadge kind={account.isActive ? 'success' : 'danger'}>
                              {account.isActive ? 'Hoạt động' : 'Đã khóa'}
                            </DotBadge>
                          </td>
                          <td className={styles.colActions}>
                            <div className={styles.rowActions}>
                              <button
                                type="button"
                                className={`${styles.btnSecondary} ${styles.btnSm}`}
                                onClick={() => {
                                  setSelectedId(account.id);
                                  setDrawerTab('profile');
                                  setDrawerMode('edit');
                                }}
                              >
                                <Edit3 size={13} aria-hidden />
                                {account.role === 'ADMIN' ? 'Chi tiết' : 'Sửa'}
                              </button>
                              {account.role !== 'ADMIN' && (
                                <button
                                  type="button"
                                  className={`${styles.btnDanger} ${styles.btnSm} ${styles.btnIconOnly}`}
                                  aria-label={`Xóa ${account.email}`}
                                  title="Xóa tài khoản"
                                  onClick={() =>
                                    save(
                                      '/operations/users/' + account.id,
                                      'DELETE',
                                      undefined,
                                      `Xóa vĩnh viễn tài khoản ${account.email}? Hệ thống sẽ chặn nếu tài khoản đã phát sinh đơn hàng hoặc yêu cầu bảo hành.`,
                                    )
                                  }
                                >
                                  <Trash2 size={13} aria-hidden />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <PaginationBar page={page} total={total} limit={limit} onChange={setPage} />
              </>
            ) : (
              <EmptyState title="Không tìm thấy tài khoản" description="Thử thay đổi bộ lọc vai trò hoặc từ khóa tìm kiếm." />
            )
          }
        </Result>
      </div>

      {/* Create User Drawer */}
      <SlideDrawer
        open={drawerMode === 'create'}
        title="Tạo tài khoản mới"
        subtitle="Cấp tài khoản cho nhân viên vận hành hoặc khách hàng."
        onClose={closeDrawer}
      >
        <form
          className={styles.formGrid}
          onSubmit={(event) => {
            const data = formValues(event);
            save(
              '/operations/users',
              'POST',
              {
                fullName: fieldValue(data, 'fullName'),
                email: fieldValue(data, 'email'),
                phone: fieldValue(data, 'phone') || undefined,
                password: String(data.get('password')),
                role: fieldValue(data, 'role'),
              },
              undefined,
              closeDrawer,
            );
          }}
        >
          <Field label="Họ và tên" span2>
            <input name="fullName" autoComplete="off" maxLength={120} required placeholder="VD: Nguyễn Minh Khôi" />
          </Field>
          <Field label="Email đăng nhập" span2>
            <input name="email" type="email" maxLength={254} required placeholder="nhanvien@techstore.vn" />
          </Field>
          <Field label="Số điện thoại">
            <input name="phone" maxLength={20} placeholder="0901234567" />
          </Field>
          <Field label="Vai trò">
            <select name="role" defaultValue="STAFF">
              <option value="STAFF">Nhân viên vận hành</option>
              <option value="CUSTOMER">Khách hàng</option>
            </select>
          </Field>
          <Field label="Mật khẩu ban đầu (tối thiểu 10 ký tự)" span2>
            <PasswordInput name="password" autoComplete="new-password" minLength={10} required className="!min-h-[36px] !rounded-[8px]" />
          </Field>
          <div className={styles.formSpan2} style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, paddingTop: 6 }}>
            <button type="button" className={styles.btnSecondary} onClick={closeDrawer}>Hủy</button>
            <button className={styles.btnPrimary}>Tạo tài khoản</button>
          </div>
        </form>
      </SlideDrawer>

      {/* Edit User Drawer */}
      <SlideDrawer
        open={drawerMode === 'edit' && Boolean(selectedUser)}
        title={selectedUser?.fullName ?? ''}
        subtitle={selectedUser ? `${selectedUser.email} · ${statusLabel(selectedUser.role)}` : undefined}
        onClose={closeDrawer}
        tabs={
          <>
            <button
              type="button"
              role="tab"
              className={styles.subTabBtn}
              aria-selected={drawerTab === 'profile'}
              onClick={() => setDrawerTab('profile')}
            >
              <UserCog size={13} aria-hidden />
              Thông tin & Phân quyền
            </button>
            <button
              type="button"
              role="tab"
              className={styles.subTabBtn}
              aria-selected={drawerTab === 'orders'}
              onClick={() => setDrawerTab('orders')}
            >
              <ShoppingBag size={13} aria-hidden />
              Lịch sử đơn hàng
              <span className={styles.subTabCount}>{selectedUser?.orderCount ?? 0}</span>
            </button>
          </>
        }
      >
        {selectedUser && drawerTab === 'profile' && (
          selectedUser.role === 'ADMIN' ? (
            <div className={styles.sectionBox}>
              <p style={{ fontSize: 13.5, color: 'var(--ink-secondary)' }}>
                Tài khoản Quản trị viên được bảo vệ để tránh khóa quyền hệ thống. Bạn chỉ có thể xem lịch sử đơn hàng của tài khoản này.
              </p>
            </div>
          ) : (
            <form
              key={selectedUser.id + '-' + revision}
              className={styles.formGrid}
              onSubmit={(event) => {
                const data = formValues(event);
                const newPassword = String(data.get('password') ?? '');
                save('/operations/users/' + selectedUser.id, 'PATCH', {
                  fullName: fieldValue(data, 'fullName'),
                  email: fieldValue(data, 'email'),
                  phone: fieldValue(data, 'phone') || null,
                  ...(newPassword ? { password: newPassword } : {}),
                  role: fieldValue(data, 'role'),
                  isActive: data.has('isActive'),
                });
              }}
            >
              <Field label="Họ và tên" span2>
                <input name="fullName" defaultValue={selectedUser.fullName} maxLength={120} required />
              </Field>
              <Field label="Email" span2>
                <input name="email" type="email" defaultValue={selectedUser.email} maxLength={254} required />
              </Field>
              <Field label="Số điện thoại">
                <input name="phone" defaultValue={selectedUser.phone ?? ''} maxLength={20} />
              </Field>
              <Field label="Vai trò">
                <select name="role" defaultValue={selectedUser.role}>
                  <option value="STAFF">Nhân viên vận hành</option>
                  <option value="CUSTOMER">Khách hàng</option>
                </select>
              </Field>
              <Field label="Đặt lại mật khẩu mới" hint="Để trống nếu giữ nguyên mật khẩu hiện tại." span2>
                <PasswordInput name="password" autoComplete="new-password" minLength={10} className="!min-h-[36px] !rounded-[8px]" />
              </Field>
              <label className={`${styles.checkRow} ${styles.formSpan2}`}>
                <input name="isActive" type="checkbox" defaultChecked={selectedUser.isActive} />
                Cho phép đăng nhập hệ thống
              </label>

              <div className={styles.formSpan2} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, paddingTop: 6 }}>
                <button
                  type="button"
                  className={styles.btnDanger}
                  onClick={() =>
                    save(
                      '/operations/users/' + selectedUser.id,
                      'DELETE',
                      undefined,
                      `Xóa vĩnh viễn tài khoản ${selectedUser.email}? Hệ thống sẽ chặn nếu tài khoản đã phát sinh đơn hàng hoặc yêu cầu bảo hành.`,
                      closeDrawer,
                    )
                  }
                >
                  <Trash2 size={14} aria-hidden />
                  Xóa tài khoản
                </button>
                <button className={styles.btnPrimary}>Lưu thay đổi</button>
              </div>
            </form>
          )
        )}

        {selectedUser && drawerTab === 'orders' && <UserOrdersTab userId={selectedUser.id} revision={revision} />}
      </SlideDrawer>
    </>
  );
}

function UserOrdersTab({ userId, revision }: { userId: string; revision: number }) {
  const result = useResource<UserOrderRow[]>(`/operations/users/${userId}/orders`, revision);
  return (
    <div className={styles.card}>
      <Result result={result}>
        {(rows) =>
          rows.length ? (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Mã đơn</th>
                    <th>Trạng thái</th>
                    <th className={styles.colNum}>Tổng tiền</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((order) => (
                    <tr key={order.id}>
                      <td>
                        <div className={styles.cellStack}>
                          <span className={styles.mono} style={{ fontWeight: 600 }}>{order.orderCode}</span>
                          <span className={styles.cellSub}>{localTime(order.createdAt)}</span>
                        </div>
                      </td>
                      <td>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                          <DotBadge kind={badgeKindFor(order.status)}>{statusLabel(order.status)}</DotBadge>
                          <DotBadge kind={badgeKindFor(order.paymentStatus)}>{statusLabel(order.paymentStatus)}</DotBadge>
                        </div>
                      </td>
                      <td className={styles.colNum}>
                        <span className={styles.priceMain}>{formatPrice(order.finalAmount)}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState title="Chưa có đơn hàng" description="Tài khoản này chưa phát sinh giao dịch nào." />
          )
        }
      </Result>
    </div>
  );
}
