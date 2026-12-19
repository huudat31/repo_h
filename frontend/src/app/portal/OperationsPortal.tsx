'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  Boxes,
  ChevronRight,
  ClipboardList,
  History,
  LayoutDashboard,
  LifeBuoy,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Shield,
  Store,
  Tag,
  Users,
  X,
} from 'lucide-react';
import ConfirmDialog from '@/components/ConfirmDialog';
import { showToast } from '@/components/ui/ToastProvider';
import { ApiError } from '@/lib/api';
import { fetchWithSession, getToken, hydrateSession, SESSION_EVENT, type SessionUser } from '@/lib/session';
import { DotBadge } from './components/Primitives';
import AuditLogsView from './views/AuditLogsView';
import CatalogPromotionsView from './views/CatalogPromotionsView';
import OrdersView from './views/OrdersView';
import { OverviewView, ReportsView } from './views/OverviewReportsViews';
import ProductsView from './views/ProductsView';
import SupportView from './views/SupportView';
import UsersView from './views/UsersView';
import { initials, statusLabel, toError, type Action, type Tab } from './types';
import styles from './portal.module.css';

type NavItem = { id: Tab; label: string; icon: typeof Boxes; admin?: boolean };

const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: 'Tổng quan',
    items: [
      { id: 'overview', label: 'Bảng điều khiển', icon: LayoutDashboard },
      { id: 'reports', label: 'Báo cáo doanh thu', icon: BarChart3, admin: true },
    ],
  },
  {
    label: 'Bán hàng',
    items: [
      { id: 'orders', label: 'Đơn hàng', icon: ClipboardList },
      { id: 'support', label: 'Hỗ trợ & Đánh giá', icon: LifeBuoy },
    ],
  },
  {
    label: 'Sản phẩm & Ưu đãi',
    items: [
      { id: 'inventory', label: 'Sản phẩm & Kho', icon: Boxes },
      { id: 'promotions', label: 'Danh mục & Ưu đãi', icon: Tag, admin: true },
    ],
  },
  {
    label: 'Hệ thống',
    items: [
      { id: 'users', label: 'Tài khoản', icon: Users, admin: true },
      { id: 'audit', label: 'Nhật ký hệ thống', icon: History, admin: true },
    ],
  },
];

const TAB_META: Record<Tab, { title: string; subtitle: string }> = {
  overview: {
    title: 'Bảng điều khiển',
    subtitle: 'Tổng quan tiến độ đơn hàng cần xử lý và các mã SKU chạm ngưỡng tồn kho.',
  },
  reports: {
    title: 'Báo cáo doanh thu',
    subtitle: 'Theo dõi doanh thu ghi nhận, sản phẩm bán chạy và công nợ cần đối soát theo kỳ.',
  },
  orders: {
    title: 'Quản lý đơn hàng',
    subtitle: 'Tiếp nhận, đóng gói, giao hàng, đối soát thanh toán, hoàn tiền và đổi trả.',
  },
  inventory: {
    title: 'Sản phẩm & Kho hàng',
    subtitle: 'Thêm, sửa, xóa sản phẩm, quản lý biến thể SKU và ghi sổ nhập / kiểm kê tồn kho.',
  },
  promotions: {
    title: 'Danh mục & Ưu đãi',
    subtitle: 'Quản lý danh mục, thương hiệu, mã giảm giá (coupon), Flash sale và dịch vụ đi kèm.',
  },
  support: {
    title: 'Hỗ trợ & Đánh giá',
    subtitle: 'Xử lý yêu cầu bảo hành điện tử và phản hồi / kiểm duyệt đánh giá sản phẩm.',
  },
  users: {
    title: 'Quản lý tài khoản',
    subtitle: 'Tạo mới, chỉnh sửa thông tin, đặt lại mật khẩu, phân quyền và quản lý người dùng.',
  },
  audit: {
    title: 'Nhật ký hệ thống',
    subtitle: 'Theo dõi lịch sử thao tác quản trị (thêm, sửa, xóa, nhập kho) kèm người thực hiện và địa chỉ IP.',
  },
};

function confirmation(
  path: string,
  method: 'POST' | 'PATCH' | 'DELETE',
  data?: Record<string, unknown>,
  confirmText?: string,
): { description: string; danger: boolean } | undefined {
  if (method === 'DELETE') {
    return {
      description: confirmText || 'Thao tác này sẽ xóa vĩnh viễn bản ghi đã chọn. Bạn có chắc muốn tiếp tục?',
      danger: true,
    };
  }
  if (data?.status === 'CANCELLED') {
    return { description: 'Đơn hàng sẽ bị hủy và số lượng giữ cho đơn có thể được hoàn lại kho.', danger: true };
  }
  if (path.endsWith('/confirm-refund')) {
    return { description: 'Xác nhận khoản hoàn tiền đã được đối soát trước khi cập nhật trạng thái đơn.', danger: true };
  }
  if (path === '/operations/inventory/adjust') {
    return { description: 'Số lượng tồn kho khả dụng sẽ được cập nhật theo chứng từ vừa nhập.', danger: false };
  }
  if (path.startsWith('/operations/users/') && method === 'PATCH') {
    return {
      description: 'Cập nhật thông tin, mật khẩu hoặc quyền truy cập của tài khoản này?',
      danger: data?.isActive === false,
    };
  }
  return undefined;
}

export default function OperationsPortal({ adminOnly = false }: { adminOnly?: boolean }) {
  const [user, setUser] = useState<SessionUser | null>();
  const [tab, setTab] = useState<Tab>(adminOnly ? 'reports' : 'overview');
  const [revision, setRevision] = useState(0);
  const [notice, setNotice] = useState<{ text: string; error?: boolean }>();
  const [saving, setSaving] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [authRevision, setAuthRevision] = useState(0);
  const [authError, setAuthError] = useState(false);
  const [pending, setPending] = useState<{
    path: string;
    method: 'POST' | 'PATCH' | 'DELETE';
    body?: Record<string, unknown>;
    description: string;
    danger: boolean;
    onDone?: () => void;
  }>();

  const refresh = () => setRevision((count) => count + 1);

  useEffect(() => {
    const controller = new AbortController();
    setAuthError(false);
    if (!getToken()) {
      setUser(undefined);
      hydrateSession(controller.signal).then(
        (profile) => {
          if (!controller.signal.aborted) setUser(profile);
        },
        (error: unknown) => {
          if (controller.signal.aborted) return;
          setAuthError(!(error instanceof ApiError && error.status === 401));
          setUser(null);
        },
      );
    } else {
      setUser(undefined);
      fetchWithSession<SessionUser>('/auth/profile', { signal: controller.signal }).then(
        (profile) => {
          if (!controller.signal.aborted) setUser(profile);
        },
        (error: unknown) => {
          if (controller.signal.aborted) return;
          setAuthError(!(error instanceof ApiError && error.status === 401));
          setUser(null);
        },
      );
    }
    const expired = () => {
      if (!getToken()) {
        controller.abort();
        setUser(null);
      }
    };
    window.addEventListener(SESSION_EVENT, expired);
    window.addEventListener('storage', expired);
    return () => {
      window.removeEventListener(SESSION_EVENT, expired);
      window.removeEventListener('storage', expired);
      controller.abort();
    };
  }, [authRevision]);

  const execute: Action = (path, method, data, _confirmText, onDone) => {
    if (saving) return;
    setSaving(true);
    setNotice(undefined);
    fetchWithSession(path, {
      method,
      ...(data !== undefined ? { body: JSON.stringify(data) } : {}),
    })
      .then(() => {
        const text = method === 'DELETE' ? 'Đã xóa thành công.' : 'Đã lưu thay đổi.';
        setNotice({ text });
        showToast(text, 'success');
        onDone?.();
        refresh();
      })
      .catch((error: unknown) => {
        const msg = toError(error);
        setNotice({ error: true, text: msg });
        showToast(msg, 'error');
      })
      .finally(() => setSaving(false));
  };

  const save: Action = (path, method, body, confirmText, onDone) => {
    const confirmInfo = confirmation(path, method, body, confirmText);
    if (confirmInfo) setPending({ path, method, body, ...confirmInfo, onDone });
    else execute(path, method, body, undefined, onDone);
  };

  const next = adminOnly ? '/admin' : '/portal';

  if (user === undefined) {
    return (
      <div className={styles.gateWrap}>
        <div className={styles.gateCard} role="status">
          <span className={styles.gateIcon}>
            <Shield size={20} aria-hidden />
          </span>
          <h1>Đang kiểm tra quyền truy cập…</h1>
          <p>Vui lòng chờ hệ thống xác thực phiên quản trị của bạn.</p>
        </div>
      </div>
    );
  }

  if (authError) {
    return (
      <div className={styles.gateWrap}>
        <div className={styles.gateCard}>
          <span className={styles.gateIcon} style={{ background: '#fef2f2', color: '#dc2626' }}>
            <AlertTriangle size={20} aria-hidden />
          </span>
          <h1>Chưa thể xác thực phiên làm việc</h1>
          <p role="alert">Máy chủ tạm thời chưa phản hồi. Kiểm tra kết nối và thử lại.</p>
          <div className={styles.gateActions}>
            <button type="button" className={styles.btnPrimary} onClick={() => setAuthRevision((v) => v + 1)}>
              Thử lại
            </button>
            <Link href="/" className={styles.btnSecondary}>Về cửa hàng</Link>
          </div>
        </div>
      </div>
    );
  }

  if (!user || user.role === 'CUSTOMER' || (adminOnly && user.role !== 'ADMIN')) {
    const isStaffAtAdminGate = adminOnly && user?.role === 'STAFF';
    return (
      <div className={styles.gateWrap}>
        <div className={styles.gateCard}>
          <span className={styles.gateIcon}>
            <Shield size={20} aria-hidden />
          </span>
          <h1>{adminOnly ? 'Khu vực quản trị TechStore' : 'Khu vực vận hành TechStore'}</h1>
          <p>
            {isStaffAtAdminGate
              ? 'Tài khoản Nhân viên không có quyền truy cập trang Quản trị hệ thống. Bạn có thể quay về trang vận hành hoặc đổi sang tài khoản Admin.'
              : `Đăng nhập bằng tài khoản được cấp quyền (${adminOnly ? 'Admin' : 'Admin / Nhân viên'}) để truy cập bảng điều khiển.`}
          </p>
          <div className={styles.gateActions}>
            {isStaffAtAdminGate ? (
              <>
                <Link href="/portal" className={styles.btnPrimary}>
                  Về trang vận hành
                  <ArrowUpRight size={15} aria-hidden />
                </Link>
                <Link href={`/tai-khoan?next=${next}`} className={styles.btnSecondary}>
                  Đổi tài khoản
                </Link>
              </>
            ) : (
              <Link href={`/tai-khoan?next=${next}`} className={styles.btnPrimary}>
                Đăng nhập ngay
                <ArrowUpRight size={15} aria-hidden />
              </Link>
            )}
            <Link href="/" className={styles.btnSecondary}>Về cửa hàng</Link>
          </div>
        </div>
      </div>
    );
  }

  const isAdmin = user.role === 'ADMIN';
  const meta = TAB_META[tab];

  return (
    <div className={`${styles.shell} ${collapsed ? styles.shellCollapsed : ''}`}>
      <div
        className={`${styles.sidebarBackdrop} ${drawerOpen ? styles.sidebarBackdropVisible : ''}`}
        onClick={() => setDrawerOpen(false)}
        aria-hidden="true"
      />

      <aside className={`${styles.sidebar} ${collapsed ? styles.sidebarCollapsed : ''} ${drawerOpen ? styles.sidebarOpen : ''}`}>
        <div className={styles.sidebarTop}>
          <div className={styles.brand}>
            <span className={styles.brandMark}>
              <Boxes size={16} aria-hidden />
            </span>
            <div className={styles.brandMeta}>
              <strong>TechStore</strong>
              <span className={styles.brandTag}>{isAdmin ? 'Admin' : 'Staff'}</span>
            </div>
          </div>
          <button
            type="button"
            className={`${styles.iconBtn} ${styles.collapseBtn}`}
            onClick={() => setCollapsed((v) => !v)}
            aria-label={collapsed ? 'Mở rộng menu bên' : 'Thu gọn menu bên'}
            title={collapsed ? 'Mở rộng menu' : 'Thu gọn menu'}
          >
            {collapsed ? <PanelLeftOpen size={16} aria-hidden /> : <PanelLeftClose size={16} aria-hidden />}
          </button>
          <button
            type="button"
            className={`${styles.iconBtn} ${styles.drawerCloseBtn}`}
            onClick={() => setDrawerOpen(false)}
            aria-label="Đóng menu"
          >
            <X size={16} aria-hidden />
          </button>
        </div>

        <nav className={styles.navScroll} aria-label="Điều hướng quản trị">
          {NAV_GROUPS.map((group) => {
            const visibleItems = group.items.filter((item) => !item.admin || isAdmin);
            if (!visibleItems.length) return null;
            return (
              <div key={group.label} className={styles.navGroup}>
                <span className={styles.navGroupLabel}>{group.label}</span>
                {visibleItems.map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    className={styles.navItem}
                    title={collapsed ? label : undefined}
                    aria-current={id === tab ? 'page' : undefined}
                    onClick={() => {
                      setTab(id);
                      setNotice(undefined);
                      setDrawerOpen(false);
                    }}
                  >
                    <Icon size={16} aria-hidden />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            );
          })}
        </nav>

        <div className={styles.sidebarFooter}>
          <div className={styles.operatorRow}>
            <span className={styles.avatar} aria-hidden="true">{initials(user.fullName)}</span>
            <div className={styles.operatorInfo}>
              <strong>{user.fullName}</strong>
              <small>{user.email}</small>
            </div>
          </div>
          <div className={styles.footerLinks}>
            <Link href="/" className={styles.footerLink}>
              <Store size={13} aria-hidden />
              Cửa hàng
            </Link>
            <Link href="/tai-khoan" className={styles.footerLink}>
              Tài khoản
              <ArrowUpRight size={12} aria-hidden />
            </Link>
          </div>
        </div>
      </aside>

      <div className={styles.mainCol}>
        <header className={styles.topbar}>
          <div className={styles.topbarLeft}>
            <button
              type="button"
              className={styles.mobileMenuBtn}
              onClick={() => setDrawerOpen(true)}
              aria-label="Mở menu"
            >
              <Menu size={15} aria-hidden />
              Menu
            </button>
            <nav aria-label="Đường dẫn" className={styles.breadcrumb}>
              <Link href="/">TechStore</Link>
              <ChevronRight size={13} aria-hidden />
              <span>{adminOnly ? 'Quản trị' : 'Vận hành'}</span>
              <ChevronRight size={13} aria-hidden />
              <span className={styles.breadcrumbCurrent}>{meta.title}</span>
            </nav>
          </div>

          <div className={styles.topbarRight}>
            <span className={styles.topbarRole}>
              <DotBadge kind={isAdmin ? 'accent' : 'info'}>{statusLabel(user.role)}</DotBadge>
            </span>
            <button
              type="button"
              className={`${styles.btnSecondary} ${styles.btnSm}`}
              onClick={refresh}
              aria-label="Làm mới dữ liệu"
              title="Làm mới dữ liệu"
            >
              <RefreshCw size={13} aria-hidden />
              <span className={styles.topbarLabel}>Làm mới</span>
            </button>
            <Link
              href="/"
              className={`${styles.btnGhost} ${styles.btnSm}`}
              aria-label="Về cửa hàng"
              title="Về cửa hàng"
            >
              <span className={styles.topbarLabel}>Về cửa hàng</span>
              <ArrowUpRight size={13} aria-hidden />
            </Link>
          </div>
        </header>

        <div className={styles.canvas}>
          <div className={styles.pageHeader}>
            <div>
              <h1>{meta.title}</h1>
              <p>{meta.subtitle}</p>
            </div>
          </div>

          {pending && (
            <ConfirmDialog
              danger={pending.danger}
              title={pending.danger ? 'Xác nhận thao tác nguy hiểm' : 'Xác nhận thay đổi'}
              description={pending.description}
              onCancel={() => setPending(undefined)}
              onConfirm={() => {
                const action = pending;
                setPending(undefined);
                execute(action.path, action.method, action.body, undefined, action.onDone);
              }}
            />
          )}

          {notice && (
            <div className={notice.error ? styles.bannerError : styles.bannerSuccess} role={notice.error ? 'alert' : 'status'}>
              <span>{notice.text}</span>
              <button
                type="button"
                className={styles.iconBtn}
                onClick={() => setNotice(undefined)}
                aria-label="Đóng thông báo"
              >
                <X size={14} aria-hidden />
              </button>
            </div>
          )}

          <fieldset className={styles.screen} disabled={saving} aria-busy={saving}>
            {tab === 'overview' && (
              <OverviewView revision={revision} retry={refresh} onNavigateInventory={() => setTab('inventory')} />
            )}
            {tab === 'reports' && isAdmin && <ReportsView revision={revision} />}
            {tab === 'orders' && <OrdersView revision={revision} save={save} />}
            {tab === 'inventory' && <ProductsView revision={revision} save={save} isAdmin={isAdmin} />}
            {tab === 'promotions' && isAdmin && <CatalogPromotionsView revision={revision} save={save} />}
            {tab === 'support' && <SupportView revision={revision} save={save} isAdmin={isAdmin} />}
            {tab === 'users' && isAdmin && <UsersView revision={revision} save={save} />}
            {tab === 'audit' && isAdmin && <AuditLogsView revision={revision} />}
          </fieldset>
        </div>
      </div>
    </div>
  );
}
