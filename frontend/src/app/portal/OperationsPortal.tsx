'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Boxes,
  ChevronRight,
  ClipboardList,
  Clock,
  LayoutDashboard,
  LifeBuoy,
  Menu,
  Package,
  PackageCheck,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Shield,
  Tag,
  TrendingUp,
  Truck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import ConfirmDialog from '@/components/ConfirmDialog';
import { StoreSkeleton } from '@/components/StoreState';
import PasswordInput from '@/components/ui/PasswordInput';
import StatusBadge, { statusTone, type BadgeTone } from '@/components/ui/StatusBadge';
import { showToast } from '@/components/ui/ToastProvider';
import { ApiError } from '@/lib/api';
import { WARRANTY_REQUEST_STATUS } from '@/lib/orders';
import { fetchWithSession, getToken, SESSION_EVENT, type SessionUser } from '@/lib/session';
import { formatPrice } from '@/lib/formatters';
import styles from './portal.module.css';

type Tab = 'overview' | 'orders' | 'inventory' | 'support' | 'reports' | 'users' | 'promotions';
type Notice = { text: string; error?: boolean };
type StockRow = { productId: string; variantId?: string; name: string; sku: string; stock: number; threshold: number };
type Overview = { orders: Record<string, number>; lowStock: StockRow[]; inventory: { products: number; units: number } };
type Product = { id: string; sku: string; name: string; price: number; stock: number; lowStockThreshold: number; powerWatts?: number | null; description?: string; model3dUrl?: string | null; images: string[]; isPublished: boolean; variants: { id: string; name: string; sku: string; stock: number; price: number }[] };
type StockMovement = { id: string; variantId?: string; quantity: number; kind: string; reason?: string; createdAt: string };
type Order = {
  id: string; orderCode: string; recipientName: string; finalAmount: number; status: string; paymentProvider: string; paymentStatus: string; createdAt: string;
  recipientPhone: string;
  notes?: string;
  shippingAddress?: { detailAddress?: string; wardName?: string; districtName?: string; provinceName?: string };
  items: { id: string; productName: string; quantity: number; sku: string }[];
  statusEvents?: { id: string; status: string; note?: string; createdAt: string }[];
  returnRequest?: { reason: string; status: string; decisionNote?: string };
};
type Paged<T> = { items: T[]; total: number; page: number; limit: number };
type Review = { id: string; authorName: string; rating: number; product: { name: string }; comment: string; staffReply?: string };
type Warranty = { id: string; productName: string; orderCode: string; message: string; status: string; response?: string };
type Reports = {
  summary: { revenue: number; orders: number; receivables: number; growthPercent: number | null };
  series: { date: string; revenue: number }[];
  bestSellers: { name: string; sku: string; quantity: number; revenue: number }[];
  debts: { orderCode: string; customerName: string; method: string; total: number; paid: number; due: number }[];
};
type StaffUser = {
  id: string;
  fullName: string;
  email: string;
  phone?: string | null;
  role: 'ADMIN' | 'STAFF' | 'CUSTOMER';
  isActive: boolean;
  orderCount?: number;
  totalSpent?: number;
};
type UserOrderRow = {
  id: string;
  orderCode: string;
  status: string;
  paymentStatus: string;
  paymentProvider: string;
  finalAmount: number;
  createdAt: string;
  _count?: { items: number };
};
type Category = { id: string; name: string; slug: string; parentId: string | null; description?: string };
type Voucher = { id: string; code: string; title: string; discountType: string; discountValue: number; validFrom: string; validTo: string; minOrderValue: number; usageLimit: number; isActive: boolean };
type Sale = { id: string; productId: string; product: { name: string; sku: string }; salePrice: number; startsAt: string; endsAt: string; quantityLimit?: number; soldCount: number; isActive: boolean };
type Action = (path: string, method: 'POST' | 'PATCH', body: Record<string, unknown>) => void;

function confirmation(path: string, method: 'POST' | 'PATCH', data: Record<string, unknown>): { description: string; danger: boolean } | undefined {
  if (data.status === 'CANCELLED') {
    return { description: 'Đơn hàng sẽ bị hủy. Số lượng giữ cho đơn có thể được trả về kho.', danger: true };
  }
  if (path.endsWith('/confirm-refund')) {
    return { description: 'Xác nhận khoản hoàn tiền đã được đối soát trước khi cập nhật trạng thái đơn.', danger: true };
  }
  if (path === '/operations/inventory/adjust') {
    return { description: 'Số lượng khả dụng trong kho sẽ được cập nhật theo chứng từ vừa nhập.', danger: false };
  }
  if (path.startsWith('/operations/users/') && method === 'PATCH') {
    return { description: 'Thay đổi quyền hoặc trạng thái đăng nhập của tài khoản này?', danger: data.isActive === false };
  }
  return undefined;
}

const tabs: { id: Tab; label: string; icon: typeof Boxes; admin?: boolean }[] = [
  { id: 'overview', label: 'Tổng quan', icon: LayoutDashboard },
  { id: 'orders', label: 'Đơn hàng', icon: ClipboardList },
  { id: 'inventory', label: 'Kho & sản phẩm', icon: Boxes },
  { id: 'support', label: 'Hỗ trợ khách hàng', icon: LifeBuoy },
  { id: 'reports', label: 'Báo cáo', icon: PackageCheck, admin: true },
  { id: 'users', label: 'Tài khoản', icon: Users, admin: true },
  { id: 'promotions', label: 'Danh mục & ưu đãi', icon: Tag, admin: true },
];

const tabDescriptions: Record<Tab, string> = {
  overview: 'Theo dõi công việc cần xử lý và tồn kho chạm ngưỡng cảnh báo.',
  orders: 'Xử lý giao hàng, đối soát thu tiền, hoàn tiền và đổi trả.',
  inventory: 'Chỉnh thông tin sản phẩm, cập nhật tồn kho và xem lịch sử chứng từ.',
  support: 'Phản hồi đánh giá sản phẩm và xử lý yêu cầu bảo hành của khách.',
  reports: 'Theo dõi doanh thu ghi nhận, công nợ và sản phẩm bán chạy theo kỳ.',
  users: 'Tạo tài khoản nhân viên, phân quyền và quản lý trạng thái truy cập.',
  promotions: 'Quản lý danh mục sản phẩm, mã giảm giá (coupon) và Flash sale.',
};

const labels: Record<string, string> = {
  PENDING: 'Đang chờ', CONFIRMED: 'Đã tiếp nhận', PROCESSING: 'Đóng gói', SHIPPING: 'Đang giao',
  COMPLETED: 'Đã giao', CANCELLED: 'Đã hủy', SUCCESS: 'Đã thu tiền', FAILED: 'Thất bại',
  REFUNDED: 'Đã hoàn tiền', COD: 'COD', BANK_TRANSFER: 'Chuyển khoản', MOMO: 'Ví MoMo', VNPAY: 'VNPAY',
  ...WARRANTY_REQUEST_STATUS, REQUESTED: 'Chờ duyệt',
  SALE: 'Giữ tồn cho đơn', RESTOCK: 'Nhập lại', RECEIPT: 'Nhập kho', COUNT: 'Kiểm kê',
  APPROVED: 'Đã duyệt', REJECTED: 'Từ chối', CUSTOMER: 'Khách hàng', STAFF: 'Nhân viên', ADMIN: 'Quản trị viên',
};
const nextStatus: Record<string, string> = { PENDING: 'CONFIRMED', CONFIRMED: 'PROCESSING', PROCESSING: 'SHIPPING', SHIPPING: 'COMPLETED' };

function status(value: string) { return labels[value] ?? value; }
function localTime(value: string) {
  return new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'short', timeStyle: 'short' }).format(new Date(value));
}
function defaultPeriod() {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  return { from: today.slice(0, 7) + '-01', to: today };
}
function formValues(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
  return new FormData(event.currentTarget);
}
function value(data: FormData, name: string) { return String(data.get(name) ?? '').trim(); }
function timeInput(raw: string) { return new Date(raw + ':00+07:00').toISOString(); }
function toTimeInput(raw: string) { return new Date(Date.parse(raw) + 7 * 3600 * 1000).toISOString().slice(0, 16); }
function toError(error: unknown) { return error instanceof Error ? error.message : 'Không thể kết nối. Vui lòng thử lại.'; }
function initials(name?: string) {
  if (!name) return 'TS';
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? '') + (parts[parts.length - 1]?.[0] ?? '')).toUpperCase() || 'TS';
}
function Badge({ children, tone = 'sage' }: { children: ReactNode; tone?: BadgeTone }) {
  return <StatusBadge tone={tone}>{children}</StatusBadge>;
}
function Empty({ children }: { children: ReactNode }) { return <div className={styles.empty}>{children}</div>; }
function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className={styles.field}>{label}{children}</label>;
}
function Table({ columns, numericColumns = [], children }: { columns: string[]; numericColumns?: number[]; children: ReactNode }) {
  return (
    <div className={styles.tableScroll}>
      <table>
        <thead>
          <tr>
            {columns.map((column, idx) => (
              <th key={column} scope="col" className={numericColumns.includes(idx) ? styles.num : undefined}>
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

function useResource<T>(path: string, revision: number) {
  const [result, setResult] = useState<{ path: string; revision: number; data?: T; error?: string }>();
  useEffect(() => {
    let current = true;
    fetchWithSession<T>(path).then(
      (data) => { if (current) setResult({ path, revision, data }); },
      (error: unknown) => { if (current) setResult({ path, revision, error: toError(error) }); },
    );
    return () => { current = false; };
  }, [path, revision]);
  return result?.path === path ? result : undefined;
}

function Result<T>({ result, children, retry }: { result?: { data?: T; error?: string }; children: (data: T) => ReactNode; retry?: () => void }) {
  if (!result) return <p className={styles.feedback} role="status">Đang tải dữ liệu…</p>;
  if (result.error) return <div className={styles.error} role="alert">{result.error} {retry && <button type="button" onClick={retry}>Thử lại</button>}</div>;
  return <>{result.data !== undefined && children(result.data)}</>;
}

export default function OperationsPortal({ adminOnly = false }: { adminOnly?: boolean }) {
  const [user, setUser] = useState<SessionUser | null>();
  const [tab, setTab] = useState<Tab>(adminOnly ? 'reports' : 'overview');
  const [revision, setRevision] = useState(0);
  const [notice, setNotice] = useState<Notice>();
  const [saving, setSaving] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const refresh = () => setRevision((count) => count + 1);
  const [authRevision, setAuthRevision] = useState(0);
  const [authError, setAuthError] = useState(false);
  const [pending, setPending] = useState<{ path: string; method: 'POST' | 'PATCH'; body: Record<string, unknown>; description: string; danger: boolean }>();

  useEffect(() => {
    const controller = new AbortController();
    setAuthError(false);
    if (!getToken()) setUser(null);
    else {
      setUser(undefined);
      fetchWithSession<SessionUser>('/auth/profile', { signal: controller.signal }).then(
        (profile) => { if (!controller.signal.aborted) setUser(profile); },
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

  const execute: Action = (path, method, data) => {
    if (saving) return;
    setSaving(true);
    setNotice(undefined);
    fetchWithSession(path, { method, body: JSON.stringify(data) }).then(() => {
      setNotice({ text: 'Đã lưu thay đổi.' });
      showToast('Đã lưu thay đổi.', 'success');
      refresh();
    }).catch((error: unknown) => {
      const msg = toError(error);
      setNotice({ error: true, text: msg });
      showToast(msg, 'error');
    }).finally(() => setSaving(false));
  };

  const save: Action = (path, method, body) => {
    const confirmInfo = confirmation(path, method, body);
    if (confirmInfo) setPending({ path, method, body, ...confirmInfo });
    else execute(path, method, body);
  };

  const next = adminOnly ? '/admin' : '/portal';
  if (user === undefined) return <StoreSkeleton label="Đang kiểm tra quyền truy cập…" />;
  if (authError) {
    return (
      <div className={styles.gate}>
        <span className={styles.gateIcon}><AlertTriangle size={24} aria-hidden="true" /></span>
        <h1>Chưa thể xác thực quyền truy cập</h1>
        <p role="alert">Hệ thống tạm thời chưa phản hồi. Vui lòng kiểm tra kết nối và thử lại.</p>
        <button type="button" className={styles.primary} onClick={() => setAuthRevision((value) => value + 1)}>Thử lại</button>
      </div>
    );
  }
  if (!user || user.role === 'CUSTOMER' || (adminOnly && user.role !== 'ADMIN')) {
    return (
      <div className={styles.gate}>
        <span className={styles.gateIcon}><Shield size={24} aria-hidden="true" /></span>
        <h1>Khu vực vận hành</h1>
        <p>Đăng nhập bằng tài khoản được cấp quyền để tiếp tục.</p>
        <Link href={`/tai-khoan?next=${next}`} className={styles.primary}>
          Đến trang tài khoản <ArrowUpRight size={16} aria-hidden="true" />
        </Link>
      </div>
    );
  }

  const currentTab = tabs.find((item) => item.id === tab);
  const visibleTabs = tabs.filter((item) => !item.admin || user.role === 'ADMIN');

  return (
    <div className={`${styles.workspace} ${collapsed ? styles.workspaceCollapsed : ''}`}>
      <div
        className={`${styles.sidebarBackdrop} ${drawerOpen ? styles.sidebarBackdropVisible : ''}`}
        onClick={() => setDrawerOpen(false)}
        aria-hidden="true"
      />

      <aside className={`${styles.sidebar} ${collapsed ? styles.sidebarCollapsed : ''} ${drawerOpen ? styles.sidebarOpen : ''}`}>
        <div className={styles.sidebarHeader}>
          <div className={styles.brand}>
            <span className={styles.brandIcon}>
              <Boxes size={18} aria-hidden="true" />
              <span className={styles.brandDot} aria-hidden="true" />
            </span>
            <div className={styles.brandText}>
              <strong>TechStore</strong>
              <small>{adminOnly ? 'Quản trị cửa hàng' : 'Vận hành cửa hàng'}</small>
            </div>
          </div>
          <button
            type="button"
            className={styles.collapseBtn}
            onClick={() => setCollapsed((prev) => !prev)}
            aria-label={collapsed ? 'Mở rộng menu bên' : 'Thu gọn menu bên'}
            title={collapsed ? 'Mở rộng menu' : 'Thu gọn menu'}
          >
            {collapsed ? <PanelLeftOpen size={17} aria-hidden="true" /> : <PanelLeftClose size={17} aria-hidden="true" />}
          </button>
          <button
            type="button"
            className={styles.drawerCloseBtn}
            onClick={() => setDrawerOpen(false)}
            aria-label="Đóng menu điều hướng"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <nav className={styles.nav} aria-label="Điều hướng vận hành">
          {visibleTabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              title={collapsed ? label : undefined}
              aria-current={id === tab ? 'page' : undefined}
              onClick={() => {
                setTab(id);
                setNotice(undefined);
                setDrawerOpen(false);
              }}
            >
              <Icon size={18} aria-hidden="true" />
              <span>{label}</span>
              {id === tab && <ChevronRight size={15} className={styles.navChevron} aria-hidden="true" />}
            </button>
          ))}
        </nav>

        <div className={styles.operator}>
          <span className={styles.avatar} aria-hidden="true">{initials(user.fullName)}</span>
          <div className={styles.operatorDetails}>
            <strong>{user.fullName}</strong>
            <small>{status(user.role)}</small>
            <Link href="/tai-khoan">Tài khoản <ArrowUpRight size={13} aria-hidden="true" /></Link>
          </div>
        </div>
      </aside>

      <section className={styles.content}>
        <div className={styles.topbar}>
          <div className={styles.topbarLeft}>
            <button
              type="button"
              className={styles.mobileMenuBtn}
              onClick={() => setDrawerOpen(true)}
              aria-label="Mở menu điều hướng"
            >
              <Menu size={17} aria-hidden="true" />
              <span>Menu</span>
            </button>
            <nav aria-label="Đường dẫn quản trị" className={styles.breadcrumb}>
              <Link href="/">Cửa hàng</Link>
              <ChevronRight size={14} aria-hidden="true" />
              <span>{adminOnly ? 'Quản trị' : 'Vận hành'}</span>
              <ChevronRight size={14} aria-hidden="true" />
              <span className={styles.breadcrumbCurrent}>{currentTab?.label}</span>
            </nav>
          </div>

          <div className={styles.topbarRight}>
            <Badge tone={user.role === 'ADMIN' ? 'accent' : 'sage'}>{status(user.role)}</Badge>
            <button type="button" className={styles.secondary} onClick={refresh}>
              <RefreshCw size={15} aria-hidden="true" />
              Làm mới
            </button>
          </div>
        </div>

        <div className={styles.pageHeading}>
          <div>
            <h1>{currentTab?.label}</h1>
            <p>{tabDescriptions[tab]}</p>
          </div>
        </div>

        {pending && (
          <ConfirmDialog
            danger={pending.danger}
            title="Xác nhận thay đổi"
            description={pending.description}
            onCancel={() => setPending(undefined)}
            onConfirm={() => { execute(pending.path, pending.method, pending.body); setPending(undefined); }}
          />
        )}
        {notice && <div className={notice.error ? styles.error : styles.success} role={notice.error ? 'alert' : 'status'}>{notice.text}</div>}
        <fieldset className={styles.screen} disabled={saving} aria-busy={saving}>
          {tab === 'overview' && <OverviewView revision={revision} retry={refresh} />}
          {tab === 'orders' && <OrdersView revision={revision} save={save} />}
          {tab === 'inventory' && <InventoryView revision={revision} save={save} />}
          {tab === 'support' && <SupportView revision={revision} save={save} />}
          {tab === 'reports' && user.role === 'ADMIN' && <ReportsView revision={revision} />}
          {tab === 'users' && user.role === 'ADMIN' && <UsersView revision={revision} save={save} />}
          {tab === 'promotions' && user.role === 'ADMIN' && <PromotionsView revision={revision} save={save} />}
        </fieldset>
      </section>
    </div>
  );
}

function OverviewView({ revision, retry }: { revision: number; retry: () => void }) {
  const result = useResource<Overview>('/operations/overview', revision);
  return <Result result={result} retry={retry}>{({ orders, inventory, lowStock }) => <>
    <div className={styles.metrics}>
      <Metric title="Chờ tiếp nhận" value={orders.pending ?? 0} icon={Clock} />
      <Metric title="Đang xử lý" value={orders.processing ?? 0} icon={Package} />
      <Metric title="Đang giao" value={orders.shipping ?? 0} icon={Truck} />
      <Metric title="Sản phẩm trong kho" value={inventory.products} detail={`${inventory.units} đơn vị tồn`} icon={Boxes} />
    </div>
    <article className={styles.panel}>
      <h2>Cảnh báo tồn kho</h2>
      {lowStock.length ? (
        <Table columns={['Sản phẩm', 'SKU', 'Tồn khả dụng', 'Ngưỡng cảnh báo']} numericColumns={[2, 3]}>
          {lowStock.map((row) => (
            <tr key={row.variantId ?? row.productId}>
              <td><strong>{row.name}</strong></td>
              <td className={styles.mono}>{row.sku}</td>
              <td className={styles.num}><Badge tone={row.stock === 0 ? 'danger' : 'warning'}>{row.stock}</Badge></td>
              <td className={styles.num}>{row.threshold}</td>
            </tr>
          ))}
        </Table>
      ) : <Empty>Không có sản phẩm chạm ngưỡng cảnh báo.</Empty>}
    </article>
  </>}</Result>;
}

function Metric({ title, value, detail, icon: Icon }: { title: string; value: string | number; detail?: string; icon?: typeof Boxes }) {
  return (
    <div className={styles.metric}>
      <div className={styles.metricHead}>
        <span>{title}</span>
        {Icon && <span className={styles.metricIcon} aria-hidden="true"><Icon size={16} /></span>}
      </div>
      <strong>{value}</strong>
      {detail && <small>{detail}</small>}
    </div>
  );
}

function SearchList({ label, onChange }: { label: string; onChange: (value: string) => void }) {
  return (
    <form
      role="search"
      className={styles.inlineForm}
      onSubmit={(event) => {
        onChange(value(formValues(event), 'search'));
      }}
    >
      <Field label={label}><input type="search" name="search" maxLength={150} /></Field>
      <button className={styles.secondary}>Tìm</button>
    </form>
  );
}

function OrdersView({ revision, save }: { revision: number; save: Action }) {
  const [filter, setFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const result = useResource<Paged<Order>>('/operations/orders?' + new URLSearchParams({ page: String(page), ...(filter ? { status: filter } : {}), ...(search ? { search } : {}) }), revision);
  return <>
    <div className={styles.toolbarCard}>
      <SearchList label="Tìm mã đơn hoặc tên khách" onChange={(query) => { setSearch(query); setPage(1); }} />
      <div className={styles.toolbar}>
        <Field label="Trạng thái đơn">
          <select value={filter} onChange={(event) => { setFilter(event.target.value); setPage(1); }}>
            <option value="">Tất cả</option>
            {['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPING', 'COMPLETED', 'CANCELLED'].map((id) => (
              <option key={id} value={id}>{status(id)}</option>
            ))}
          </select>
        </Field>
      </div>
    </div>
    <Result result={result}>{({ items, total, limit }) => <>
      {!items.length ? <Empty>Không có đơn hàng phù hợp.</Empty> : items.map((order) => <OrderCard key={order.id} order={order} save={save} />)}
      <Pagination page={page} total={total} limit={limit} onChange={setPage} />
    </>}</Result>
  </>;
}

function OrderCard({ order, save }: { order: Order; save: Action }) {
  const path = '/orders/' + order.id;
  const destination = order.shippingAddress;
  const address = [destination?.detailAddress, destination?.wardName, destination?.districtName, destination?.provinceName].filter(Boolean).join(', ');
  const canCancel = ['PENDING', 'CONFIRMED', 'PROCESSING'].includes(order.status) && order.paymentStatus !== 'SUCCESS';
  const canAdvance = nextStatus[order.status] && (order.paymentStatus === 'SUCCESS' ||
    (order.paymentProvider === 'COD' && order.paymentStatus !== 'REFUNDED'));
  const canCollect = order.paymentStatus === 'PENDING' && (
    (order.paymentProvider === 'BANK_TRANSFER' && order.status !== 'CANCELLED') ||
    (order.paymentProvider === 'COD' && ['SHIPPING', 'COMPLETED'].includes(order.status)));
  const canRefund = order.paymentStatus === 'SUCCESS' && (order.returnRequest?.status === 'APPROVED' || ['PENDING', 'CONFIRMED', 'PROCESSING', 'CANCELLED'].includes(order.status));
  return (
    <details className={styles.record}>
      <summary>
        <span>
          <strong className={styles.mono}>{order.orderCode}</strong>
          <small>{order.recipientName} · {localTime(order.createdAt)}</small>
        </span>
        <Badge tone={statusTone(order.status)}>{status(order.status)}</Badge>
        <strong>{formatPrice(order.finalAmount)}</strong>
      </summary>
      <div className={styles.details}>
        <div className={styles.metaRow}>
          <Badge tone="neutral">{status(order.paymentProvider)}</Badge>
          <Badge tone={statusTone(order.paymentStatus)}>{status(order.paymentStatus)}</Badge>
        </div>
        <address className={styles.destination}>
          <strong>{order.recipientName}</strong>
          {order.recipientPhone && <a href={'tel:' + order.recipientPhone}>{order.recipientPhone}</a>}
          {address && <span>{address}</span>}
          {order.notes && <span>Ghi chú giao hàng · {order.notes}</span>}
        </address>
        <ul className={styles.itemList}>
          {order.items.map((item) => (
            <li key={item.id}>
              <strong>{item.productName}</strong> · <span className={styles.mono}>{item.sku}</span> × {item.quantity}
            </li>
          ))}
        </ul>
        {order.statusEvents?.length ? (
          <ol className={styles.timeline}>
            {order.statusEvents.map((event) => (
              <li key={event.id}>
                <strong>{status(event.status)}</strong> · {localTime(event.createdAt)}{event.note ? ' · ' + event.note : ''}
              </li>
            ))}
          </ol>
        ) : null}
        <div className={styles.actions}>
          {canAdvance && (
            <button type="button" className={styles.primary} onClick={() => save(path + '/status', 'PATCH', { status: nextStatus[order.status] })}>
              {status(nextStatus[order.status])}
            </button>
          )}
        </div>
        {canCancel && (
          <details className={styles.subpanel}>
            <summary>Hủy đơn hàng</summary>
            <form
              className={styles.inlineForm}
              onSubmit={(event) => {
                const data = formValues(event);
                save(path + '/status', 'PATCH', { status: 'CANCELLED', note: value(data, 'note') });
              }}
            >
              <Field label="Lý do hủy"><input name="note" required maxLength={500} /></Field>
              <button className={styles.danger}>Xác nhận hủy đơn</button>
            </form>
          </details>
        )}
        {canCollect && (
          <form
            className={styles.inlineForm}
            onSubmit={(event) => {
              const data = formValues(event);
              save(path + '/confirm-payment', 'POST', { reference: value(data, 'reference') });
            }}
          >
            <Field label="Mã đối soát thu tiền"><input name="reference" required maxLength={100} /></Field>
            <button className={styles.secondary}>Xác nhận đã thu</button>
          </form>
        )}
        {order.returnRequest && (
          <section className={styles.subpanel}>
            <h3 className={styles.metaRow}>
              Đổi trả <Badge tone={statusTone(order.returnRequest.status)}>{status(order.returnRequest.status)}</Badge>
            </h3>
            <p>{order.returnRequest.reason}</p>
            {order.returnRequest.decisionNote && <p>{order.returnRequest.decisionNote}</p>}
            {order.returnRequest.status === 'REQUESTED' && (
              <form
                className={styles.inlineForm}
                onSubmit={(event) => {
                  const data = formValues(event);
                  save(path + '/return', 'PATCH', { status: value(data, 'status'), note: value(data, 'note'), restock: data.has('restock') });
                }}
              >
                <Field label="Quyết định">
                  <select name="status">
                    <option value="APPROVED">Duyệt đổi trả</option>
                    <option value="REJECTED">Từ chối</option>
                  </select>
                </Field>
                <Field label="Ghi chú"><input name="note" required maxLength={1000} /></Field>
                <label className={styles.check}><input name="restock" type="checkbox" /> Hàng đạt kiểm tra, nhập lại kho</label>
                <button className={styles.secondary}>Lưu quyết định</button>
              </form>
            )}
          </section>
        )}
        {canRefund && (
          <form
            className={styles.inlineForm}
            onSubmit={(event) => {
              const data = formValues(event);
              save(path + '/confirm-refund', 'POST', { reference: value(data, 'reference') });
            }}
          >
            <Field label="Mã giao dịch hoàn tiền đã đối soát"><input name="reference" required maxLength={100} /></Field>
            <button className={styles.danger}>Xác nhận hoàn tiền</button>
          </form>
        )}
      </div>
    </details>
  );
}

function Pagination({ page, total, limit, onChange }: { page: number; total: number; limit: number; onChange: (page: number) => void }) {
  const pages = Math.ceil(total / limit);
  return pages > 1 ? (
    <div className={styles.pagination}>
      <button type="button" disabled={page <= 1} onClick={() => onChange(page - 1)}>Trang trước</button>
      <span>Trang {page} / {pages}</span>
      <button type="button" disabled={page >= pages} onClick={() => onChange(page + 1)}>Trang sau</button>
    </div>
  ) : null;
}

function CreateProduct({ revision, save }: { revision: number; save: Action }) {
  const [open, setOpen] = useState(false);
  return (
    <details className={styles.record} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>
        <span>
          <strong>Thêm sản phẩm mới</strong>
          <small>Tạo sản phẩm và cấu hình phiên bản SKU</small>
        </span>
        <Badge tone="sage">Tạo mới</Badge>
      </summary>
      {open && <NewProductForm revision={revision} save={save} />}
    </details>
  );
}

function NewProductForm({ revision, save }: { revision: number; save: Action }) {
  const categories = useResource<{ id: string; name: string }[]>('/categories', revision);
  const brands = useResource<{ id: string; name: string }[]>('/brands', revision);
  const [variantKeys, setVariantKeys] = useState<number[]>([]);
  const [nextVariant, setNextVariant] = useState(0);
  const [validation, setValidation] = useState('');
  const categoryRows = categories?.data ?? [];

  function submit(event: FormEvent<HTMLFormElement>) {
    const data = formValues(event);
    const images = value(data, 'images').split('\n').map((item) => item.trim()).filter(Boolean);
    if (images.length > 12) {
      setValidation('Có thể thêm tối đa 12 ảnh cho mỗi sản phẩm.');
      return;
    }
    const sku = value(data, 'sku');
    const variants = variantKeys.map((key) => ({
      name: value(data, 'variantName' + key),
      sku: value(data, 'variantSku' + key),
      price: Number(data.get('variantPrice' + key)),
      stock: Number(data.get('variantStock' + key) || 0),
    }));
    const skus = [sku, ...variants.map((variant) => variant.sku)].map((entry) => entry.toUpperCase());
    if (new Set(skus).size !== skus.length) {
      setValidation('Mỗi sản phẩm và phiên bản cần có SKU riêng.');
      return;
    }
    setValidation('');
    save('/operations/products', 'POST', {
      name: value(data, 'name'),
      slug: value(data, 'slug'),
      sku,
      categoryId: value(data, 'categoryId'),
      brandId: value(data, 'brandId') || undefined,
      price: Number(data.get('price')),
      stock: variants.length ? 0 : Number(data.get('stock') || 0),
      warrantyMonths: value(data, 'warrantyMonths') ? Number(data.get('warrantyMonths')) : undefined,
      powerWatts: value(data, 'powerWatts') ? Number(data.get('powerWatts')) : undefined,
      description: value(data, 'description'),
      model3dUrl: value(data, 'model3dUrl') || undefined,
      isPublished: data.has('isPublished'),
      images,
      ...(variants.length ? { variants } : {}),
    });
  }

  return (
    <form className={`${styles.details} ${styles.form}`} onSubmit={submit}>
      <Field label="Tên sản phẩm"><input name="name" required maxLength={180} /></Field>
      <Field label="Đường dẫn"><input name="slug" pattern="[a-z0-9]+(?:-[a-z0-9]+)*" maxLength={100} placeholder="noi-chien-5-lit" required /></Field>
      <Field label="SKU"><input name="sku" pattern="[a-zA-Z0-9][a-zA-Z0-9._\-]{0,63}" maxLength={64} required /></Field>
      <Field label="Danh mục">
        <select name="categoryId" required>
          <option value="">Chọn danh mục</option>
          {categoryRows.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
        </select>
      </Field>
      <Field label="Thương hiệu">
        <select name="brandId">
          <option value="">Chưa chọn</option>
          {brands?.data?.map((brand) => <option key={brand.id} value={brand.id}>{brand.name}</option>)}
        </select>
      </Field>
      {categories?.error && <p role="alert" className={styles.error}>Chưa tải được danh mục. Chọn Làm mới để thử lại.</p>}
      {brands?.error && <p role="status" className={styles.feedback}>Chưa tải được thương hiệu.</p>}
      <Field label="Giá bán (₫)"><input name="price" type="number" min={1} max={10000000000} required /></Field>
      {!variantKeys.length && <Field label="Tồn kho ban đầu"><input name="stock" type="number" min={0} max={1000000} defaultValue={0} /></Field>}
      <Field label="Bảo hành (tháng)"><input name="warrantyMonths" type="number" min={0} max={120} /></Field>
      <Field label="Công suất (W)"><input name="powerWatts" type="number" min={1} max={100000} /></Field>
      <Field label="Mô tả"><textarea name="description" maxLength={5000} /></Field>
      <Field label="Link ảnh, mỗi dòng một ảnh"><textarea name="images" /></Field>
      <Field label="Link mô hình 3D (.glb hoặc .gltf)"><input name="model3dUrl" maxLength={2048} /></Field>
      <fieldset className={styles.variants}>
        <legend>Phiên bản sản phẩm</legend>
        {variantKeys.map((key) => (
          <div key={key} className={styles.inlineForm}>
            <Field label="Tên phiên bản"><input name={`variantName${key}`} required maxLength={120} /></Field>
            <Field label="SKU phiên bản"><input name={`variantSku${key}`} required maxLength={64} pattern="[a-zA-Z0-9][a-zA-Z0-9._\-]{0,63}" /></Field>
            <Field label="Giá phiên bản (₫)"><input name={`variantPrice${key}`} type="number" min={1} max={10000000000} required /></Field>
            <Field label="Tồn kho phiên bản"><input name={`variantStock${key}`} type="number" min={0} max={1000000} defaultValue={0} /></Field>
            <button type="button" className={styles.danger} onClick={() => setVariantKeys(variantKeys.filter((item) => item !== key))}>Bỏ phiên bản</button>
          </div>
        ))}
        <button type="button" className={styles.secondary} disabled={variantKeys.length >= 40} onClick={() => { setVariantKeys([...variantKeys, nextVariant]); setNextVariant(nextVariant + 1); }}>
          Thêm phiên bản
        </button>
      </fieldset>
      <label className={styles.check}><input name="isPublished" type="checkbox" /> Hiển thị trên cửa hàng</label>
      {validation && <p role="alert" className={styles.error}>{validation}</p>}
      <button className={styles.primary} disabled={!categoryRows.length}>Tạo sản phẩm</button>
    </form>
  );
}

function InventoryView({ revision, save }: { revision: number; save: Action }) {
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<string>();
  const [search, setSearch] = useState('');
  const result = useResource<Paged<Product>>('/operations/inventory?' + new URLSearchParams({ page: String(page), ...(search ? { search } : {}) }), revision);
  return <>
    <CreateProduct revision={revision} save={save} />
    <div className={styles.toolbarCard}>
      <SearchList label="Tìm tên hoặc SKU" onChange={(query) => { setSearch(query); setPage(1); }} />
    </div>
    <Result result={result}>{({ items, total, limit }) => <>
      {!items.length && <Empty>Chưa có sản phẩm trong kho.</Empty>}
      {items.map((product) => (
        <details
          key={product.id}
          className={styles.record}
          open={open === product.id}
          onToggle={(event) => {
            const expanded = event.currentTarget.open;
            setOpen((selected) => expanded ? product.id : selected === product.id ? undefined : selected);
          }}
        >
          <summary>
            <span>
              <strong>{product.name}</strong>
              <small className={styles.mono}>{product.sku} · Tồn {product.variants.length ? product.variants.reduce((sum, v) => sum + v.stock, 0) : product.stock}</small>
            </span>
            <Badge tone={product.isPublished ? 'success' : 'neutral'}>{product.isPublished ? 'Đang bán' : 'Đã ẩn'}</Badge>
            <strong>{formatPrice(product.price)}</strong>
          </summary>
          <div className={styles.details}>
            <form
              className={styles.form}
              onSubmit={(event) => {
                const data = formValues(event);
                save('/operations/products/' + product.id, 'PATCH', {
                  name: value(data, 'name'), description: value(data, 'description'), price: Number(data.get('price')),
                  lowStockThreshold: Number(data.get('threshold')), powerWatts: value(data, 'powerWatts') ? Number(data.get('powerWatts')) : null, images: value(data, 'images').split('\n').map((item) => item.trim()).filter(Boolean),
                  isPublished: data.has('isPublished'), model3dUrl: value(data, 'model3dUrl') || null,
                });
              }}
            >
              <h3>Thông tin sản phẩm</h3>
              <Field label="Tên sản phẩm"><input name="name" defaultValue={product.name} required /></Field>
              <Field label="Giá bán (₫)"><input name="price" type="number" min="1" step="1" defaultValue={product.price} required /></Field>
              <Field label="Ngưỡng cảnh báo"><input name="threshold" type="number" min="0" step="1" defaultValue={product.lowStockThreshold} required /></Field>
              <Field label="Công suất (W)"><input name="powerWatts" type="number" min="1" step="1" max="100000" defaultValue={product.powerWatts ?? undefined} /></Field>
              <Field label="Mô tả"><textarea name="description" maxLength={5000} defaultValue={product.description ?? ''} /></Field>
              <Field label="Link ảnh, mỗi dòng một ảnh"><textarea name="images" defaultValue={product.images.join('\n')} /></Field>
              <Field label="Link mô hình 3D (.glb hoặc .gltf)"><input name="model3dUrl" defaultValue={product.model3dUrl ?? ''} maxLength={2048} /></Field>
              <label className={styles.check}><input name="isPublished" type="checkbox" defaultChecked={product.isPublished} /> Hiển thị trên cửa hàng</label>
              <button className={styles.primary}>Lưu sản phẩm</button>
            </form>
            <form
              className={`${styles.subpanel} ${styles.form}`}
              onSubmit={(event) => {
                const data = formValues(event);
                save('/operations/inventory/adjust', 'POST', {
                  productId: product.id, variantId: value(data, 'variantId') || undefined,
                  kind: value(data, 'kind'), quantity: Number(data.get('quantity')), reason: value(data, 'reason'),
                });
              }}
            >
              <h3>Cập nhật tồn kho</h3>
              <Field label="SKU">
                <select name="variantId">
                  {!product.variants.length && <option value="">{product.sku} · tồn {product.stock}</option>}
                  {product.variants.map((variant) => (
                    <option key={variant.id} value={variant.id}>{variant.sku} · {variant.name} · tồn {variant.stock}</option>
                  ))}
                </select>
              </Field>
              <Field label="Nghiệp vụ">
                <select name="kind">
                  <option value="RECEIPT">Nhập hàng</option>
                  <option value="COUNT">Kiểm kê</option>
                </select>
              </Field>
              <Field label="Số lượng nhập hoặc số thực đếm"><input type="number" min="0" step="1" name="quantity" required /></Field>
              <Field label="Lý do / chứng từ"><input name="reason" required maxLength={300} /></Field>
              <button className={styles.secondary}>Ghi sổ kho</button>
            </form>
            {product.variants.length > 0 && (
              <section className={styles.subpanel}>
                <h3>Giá theo SKU</h3>
                {product.variants.map((variant) => (
                  <form
                    key={variant.id}
                    className={styles.inlineForm}
                    onSubmit={(event) => {
                      const data = formValues(event);
                      save('/operations/products/' + product.id + '/variants/' + variant.id, 'PATCH', { price: Number(data.get('price')) });
                    }}
                  >
                    <Field label={variant.sku + ' · ' + variant.name}><input name="price" type="number" min="1" step="1" defaultValue={variant.price} required /></Field>
                    <button className={styles.secondary}>Lưu giá</button>
                  </form>
                ))}
              </section>
            )}
            {open === product.id && <StockHistory product={product} revision={revision} />}
          </div>
        </details>
      ))}
      <Pagination page={page} total={total} limit={limit} onChange={setPage} />
    </>}</Result>
  </>;
}

function StockHistory({ product, revision }: { product: Product; revision: number }) {
  const result = useResource<StockMovement[]>('/operations/products/' + product.id + '/stock-history', revision);
  return (
    <section className={styles.subpanel}>
      <h3>Lịch sử kho gần đây</h3>
      <Result result={result}>{(rows) => rows.length ? (
        <Table columns={['Thời điểm', 'SKU', 'Nghiệp vụ', 'Chênh lệch', 'Ghi chú']} numericColumns={[3]}>
          {rows.map((row) => (
            <tr key={row.id}>
              <td>{localTime(row.createdAt)}</td>
              <td className={styles.mono}>{product.variants.find((variant) => variant.id === row.variantId)?.sku ?? product.sku}</td>
              <td><Badge tone={statusTone(row.kind)}>{status(row.kind)}</Badge></td>
              <td className={styles.num}>{row.quantity > 0 ? '+' : ''}{row.quantity}</td>
              <td>{row.reason ?? '—'}</td>
            </tr>
          ))}
        </Table>
      ) : <Empty>Chưa có thay đổi tồn kho được ghi nhận.</Empty>}</Result>
    </section>
  );
}

function SupportView({ revision, save }: { revision: number; save: Action }) {
  const warranty = useResource<Warranty[]>('/warranty/staff/requests', revision);
  const reviews = useResource<Review[]>('/reviews/staff', revision);
  return (
    <div className={styles.columns}>
      <article className={styles.panel}>
        <h2>Yêu cầu bảo hành</h2>
        <Result result={warranty}>{(rows) => rows.length ? rows.map((row) => (
          <details key={row.id} className={styles.record}>
            <summary>
              <span><strong>{row.productName}</strong><small className={styles.mono}>{row.orderCode}</small></span>
              <Badge tone={statusTone(row.status)}>{status(row.status)}</Badge>
            </summary>
            <div className={styles.details}>
              <p>{row.message}</p>
              <form
                className={styles.form}
                onSubmit={(event) => {
                  const data = formValues(event);
                  save('/warranty/staff/requests/' + row.id, 'PATCH', { response: value(data, 'response'), status: value(data, 'status') });
                }}
              >
                <Field label="Trạng thái xử lý">
                  <select name="status" defaultValue={row.status === 'OPEN' ? 'IN_PROGRESS' : row.status}>
                    <option value="IN_PROGRESS">Đang xử lý</option>
                    <option value="RESOLVED">Đã xử lý</option>
                  </select>
                </Field>
                <Field label="Phản hồi khách hàng"><textarea name="response" defaultValue={row.response} required maxLength={2000} /></Field>
                <button className={styles.primary}>Gửi phản hồi</button>
              </form>
            </div>
          </details>
        )) : <Empty>Chưa có yêu cầu bảo hành.</Empty>}</Result>
      </article>

      <article className={styles.panel}>
        <h2>Đánh giá sản phẩm</h2>
        <Result result={reviews}>{(rows) => rows.length ? rows.map((row) => (
          <details key={row.id} className={styles.record}>
            <summary>
              <span><strong>{row.product.name}</strong><small>{row.authorName} · {row.rating}/5 sao</small></span>
              <Badge tone={row.staffReply ? 'success' : 'warning'}>{row.staffReply ? 'Đã trả lời' : 'Chưa trả lời'}</Badge>
            </summary>
            <div className={styles.details}>
              <p>{row.comment}</p>
              <form
                className={styles.form}
                onSubmit={(event) => {
                  const data = formValues(event);
                  save('/reviews/' + row.id + '/reply', 'PATCH', { message: value(data, 'message') });
                }}
              >
                <Field label="Phản hồi"><textarea name="message" defaultValue={row.staffReply} required maxLength={2000} /></Field>
                <button className={styles.primary}>Lưu phản hồi</button>
              </form>
            </div>
          </details>
        )) : <Empty>Chưa có đánh giá.</Empty>}</Result>
      </article>
    </div>
  );
}

function ReportsView({ revision }: { revision: number }) {
  const [period, setPeriod] = useState(defaultPeriod);
  const result = useResource<Reports>('/operations/reports?' + new URLSearchParams(period), revision);
  return <>
    <div className={styles.toolbarCard}>
      <form
        className={styles.inlineForm}
        onSubmit={(event) => {
          const data = formValues(event);
          setPeriod({ from: value(data, 'from'), to: value(data, 'to') });
        }}
      >
        <Field label="Từ ngày"><input name="from" type="date" defaultValue={period.from} required /></Field>
        <Field label="Đến ngày"><input name="to" type="date" defaultValue={period.to} required /></Field>
        <button className={styles.primary}>Xem báo cáo</button>
      </form>
    </div>
    <Result result={result}>{({ summary, series, bestSellers, debts }) => <>
      <div className={styles.metrics}>
        <Metric title="Doanh thu ghi nhận" value={formatPrice(summary.revenue)} detail="Trừ giá trị đơn trả đã duyệt" icon={Wallet} />
        <Metric title="Đơn đã giao" value={summary.orders} icon={PackageCheck} />
        <Metric title="Còn phải thu" value={formatPrice(summary.receivables)} icon={Clock} />
        <Metric title="Tăng trưởng doanh thu" value={summary.growthPercent == null ? '—' : summary.growthPercent.toLocaleString('vi-VN') + '%'} detail="So với kỳ liền trước" icon={TrendingUp} />
      </div>
      <article className={styles.panel}>
        <h2>Doanh thu theo ngày</h2>
        <RevenueChart series={series} />
      </article>
      <article className={styles.panel}>
        <h2>Sản phẩm bán chạy</h2>
        {bestSellers.length ? (
          <Table columns={['Sản phẩm', 'SKU', 'Số lượng ròng', 'Doanh thu']} numericColumns={[2, 3]}>
            {bestSellers.map((row) => (
              <tr key={row.sku}>
                <td><strong>{row.name}</strong></td>
                <td className={styles.mono}>{row.sku}</td>
                <td className={styles.num}>{row.quantity}</td>
                <td className={styles.num}><strong>{formatPrice(row.revenue)}</strong></td>
              </tr>
            ))}
          </Table>
        ) : <Empty>Chưa có sản phẩm bán trong kỳ.</Empty>}
      </article>
      <article className={styles.panel}>
        <h2>Đơn đã giao còn phải thu</h2>
        {debts.length ? (
          <Table columns={['Đơn', 'Khách hàng', 'Phương thức', 'Tổng tiền', 'Đã thu', 'Còn phải thu']} numericColumns={[3, 4, 5]}>
            {debts.map((row) => (
              <tr key={row.orderCode}>
                <td className={styles.mono}><strong>{row.orderCode}</strong></td>
                <td>{row.customerName}</td>
                <td><Badge tone="neutral">{status(row.method)}</Badge></td>
                <td className={styles.num}>{formatPrice(row.total)}</td>
                <td className={styles.num}>{formatPrice(row.paid)}</td>
                <td className={styles.num}><strong>{formatPrice(row.due)}</strong></td>
              </tr>
            ))}
          </Table>
        ) : <Empty>Chưa có công nợ trong kỳ.</Empty>}
      </article>
    </>}</Result>
  </>;
}

function RevenueChart({ series }: { series: Reports['series'] }) {
  if (!series.some((point) => point.revenue !== 0)) return <Empty>Chưa có doanh thu trong kỳ đã chọn.</Empty>;
  const max = Math.max(0, ...series.map((point) => point.revenue));
  const min = Math.min(0, ...series.map((point) => point.revenue));
  const span = max - min || 1;
  return (
    <div>
      <div className={styles.chartMeta}>
        <span>Mốc cao nhất: <strong>{formatPrice(max)}</strong></span>
        {min < 0 && <span>Điều chỉnh hoàn trả: <strong>{formatPrice(min)}</strong></span>}
      </div>
      <div className={styles.chartScroll} aria-label="Biểu đồ doanh thu từng ngày">
        <ol className={styles.chart}>
          {series.map((point) => (
            <li key={point.date} title={point.date + ' · ' + formatPrice(point.revenue)}>
              <div className={styles.barTrack}>
                <div className={styles.baseline} style={{ top: (max / span) * 100 + '%' }} />
                <div
                  className={point.revenue < 0 ? styles.negativeBar : styles.bar}
                  style={{
                    top: ((max - Math.max(point.revenue, 0)) / span) * 100 + '%',
                    height: (Math.abs(point.revenue) / span) * 100 + '%',
                  }}
                />
              </div>
              <time dateTime={point.date}>{point.date.slice(5).split('-').reverse().join('/')}</time>
              <span className="sr-only">{formatPrice(point.revenue)}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

function UsersView({ revision, save }: { revision: number; save: Action }) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [openUserId, setOpenUserId] = useState<string>();
  const result = useResource<Paged<StaffUser>>(
    '/operations/users?' + new URLSearchParams({ page: String(page), ...(search ? { search } : {}), ...(roleFilter ? { role: roleFilter } : {}) }),
    revision,
  );
  return <>
    <article className={styles.panel}>
      <h2>Tạo tài khoản</h2>
      <form
        className={styles.inlineForm}
        onSubmit={(event) => {
          const data = formValues(event);
          save('/operations/users', 'POST', { fullName: value(data, 'fullName'), email: value(data, 'email'), password: String(data.get('password')), role: value(data, 'role') });
        }}
      >
        <Field label="Họ và tên"><input name="fullName" autoComplete="off" required /></Field>
        <Field label="Email"><input name="email" type="email" required /></Field>
        <Field label="Mật khẩu ban đầu">
          <PasswordInput name="password" autoComplete="new-password" minLength={10} required className="!min-h-[2.55rem] !rounded-[0.5rem]" />
        </Field>
        <Field label="Vai trò">
          <select name="role">
            <option value="STAFF">Nhân viên</option>
            <option value="CUSTOMER">Khách hàng</option>
          </select>
        </Field>
        <button className={styles.primary}>Tạo tài khoản</button>
      </form>
    </article>

    <div className={styles.toolbarCard}>
      <SearchList label="Tìm tài khoản (tên, email, SĐT)" onChange={(query) => { setSearch(query); setPage(1); }} />
      <div className={styles.toolbar}>
        <Field label="Lọc vai trò">
          <select value={roleFilter} onChange={(event) => { setRoleFilter(event.target.value); setPage(1); }}>
            <option value="">Tất cả vai trò</option>
            <option value="CUSTOMER">Khách hàng</option>
            <option value="STAFF">Nhân viên</option>
            <option value="ADMIN">Quản trị viên</option>
          </select>
        </Field>
      </div>
    </div>

    <Result result={result}>{({ items, total, limit }) => <>
      {!items.length && <Empty>Chưa có tài khoản phù hợp.</Empty>}
      {items.map((account) => (
        <details
          key={account.id}
          className={styles.record}
          open={openUserId === account.id}
          onToggle={(event) => {
            const expanded = event.currentTarget.open;
            setOpenUserId((selected) => (expanded ? account.id : selected === account.id ? undefined : selected));
          }}
        >
          <summary>
            <span>
              <strong>{account.fullName}</strong>
              <small>
                {account.email}
                {account.phone ? ` · ${account.phone}` : ''}
                {typeof account.orderCount === 'number' && account.orderCount > 0
                  ? ` · ${account.orderCount} đơn (${formatPrice(account.totalSpent ?? 0)})`
                  : ''}
              </small>
            </span>
            <Badge tone={statusTone(account.role)}>{status(account.role)}</Badge>
            <Badge tone={account.isActive ? 'success' : 'danger'}>{account.isActive ? 'Hoạt động' : 'Đã khóa'}</Badge>
          </summary>
          <div className={styles.details}>
            {account.role !== 'ADMIN' && (
              <form
                className={styles.inlineForm}
                onSubmit={(event) => {
                  const data = formValues(event);
                  save('/operations/users/' + account.id, 'PATCH', { role: value(data, 'role'), isActive: data.has('isActive') });
                }}
              >
                <Field label="Vai trò">
                  <select name="role" defaultValue={account.role}>
                    <option value="STAFF">Nhân viên</option>
                    <option value="CUSTOMER">Khách hàng</option>
                  </select>
                </Field>
                <label className={styles.check}><input name="isActive" type="checkbox" defaultChecked={account.isActive} /> Cho phép đăng nhập</label>
                <button className={styles.secondary}>Lưu phân quyền</button>
              </form>
            )}
            {openUserId === account.id && <UserOrderHistory userId={account.id} revision={revision} />}
          </div>
        </details>
      ))}
      <Pagination page={page} total={total} limit={limit} onChange={setPage} />
    </>}</Result>
  </>;
}

function UserOrderHistory({ userId, revision }: { userId: string; revision: number }) {
  const result = useResource<UserOrderRow[]>('/operations/users/' + userId + '/orders', revision);
  return (
    <section className={styles.subpanel}>
      <h3>Lịch sử đơn hàng</h3>
      <Result result={result}>{(rows) => rows.length ? (
        <Table columns={['Mã đơn', 'Thời điểm', 'Trạng thái', 'Thanh toán', 'Tổng tiền']} numericColumns={[4]}>
          {rows.map((order) => (
            <tr key={order.id}>
              <td className={styles.mono}><strong>{order.orderCode}</strong></td>
              <td>{localTime(order.createdAt)}</td>
              <td><Badge tone={statusTone(order.status)}>{status(order.status)}</Badge></td>
              <td><Badge tone={statusTone(order.paymentStatus)}>{status(order.paymentStatus)}</Badge></td>
              <td className={styles.num}><strong>{formatPrice(order.finalAmount)}</strong></td>
            </tr>
          ))}
        </Table>
      ) : <Empty>Tài khoản này chưa phát sinh đơn hàng.</Empty>}</Result>
    </section>
  );
}

function PromotionsView({ revision, save }: { revision: number; save: Action }) {
  const categories = useResource<Category[]>('/operations/categories', revision);
  const vouchers = useResource<Voucher[]>('/operations/vouchers', revision);
  const sales = useResource<Sale[]>('/operations/flash-sales', revision);
  const catalog = useResource<Paged<Product>>('/operations/inventory?limit=100', revision);
  const [category, setCategory] = useState<Category>();
  const [voucher, setVoucher] = useState<Voucher>();
  const [sale, setSale] = useState<Sale>();
  return <>
    <article className={styles.panel}>
      <h2>Danh mục</h2>
      <Result result={categories}>{(rows) => <>
        <form
          key={(category?.id ?? 'new') + revision}
          className={styles.inlineForm}
          onSubmit={(event) => {
            const data = formValues(event);
            save('/operations/categories' + (category ? '/' + category.id : ''), category ? 'PATCH' : 'POST', {
              name: value(data, 'name'), slug: value(data, 'slug'), parentId: value(data, 'parentId') || null, description: value(data, 'description'),
            });
          }}
        >
          <Field label="Tên danh mục"><input name="name" defaultValue={category?.name} required /></Field>
          <Field label="Đường dẫn"><input name="slug" defaultValue={category?.slug} pattern="[a-z0-9]+(-[a-z0-9]+)*" placeholder="noi-chien" required /></Field>
          <Field label="Danh mục cha">
            <select name="parentId" defaultValue={category?.parentId ?? ''}>
              <option value="">Danh mục gốc</option>
              {rows.filter((row) => row.id !== category?.id).map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
            </select>
          </Field>
          <Field label="Mô tả"><input name="description" defaultValue={category?.description} /></Field>
          <button className={styles.primary}>{category ? 'Lưu danh mục' : 'Thêm danh mục'}</button>
          {category && <button type="button" className={styles.secondary} onClick={() => setCategory(undefined)}>Tạo mới</button>}
        </form>
        {rows.length ? (
          <Table columns={['Tên', 'Đường dẫn', 'Danh mục cha', 'Thao tác']}>
            {rows.map((row) => (
              <tr key={row.id}>
                <td><strong>{row.name}</strong></td>
                <td className={styles.mono}>{row.slug}</td>
                <td>{rows.find((parent) => parent.id === row.parentId)?.name ?? '—'}</td>
                <td><button className={styles.secondary} type="button" onClick={() => setCategory(row)}>Sửa</button></td>
              </tr>
            ))}
          </Table>
        ) : <Empty>Chưa có danh mục.</Empty>}
      </>}</Result>
    </article>

    <article className={styles.panel}>
      <h2>Coupon</h2>
      <form
        key={(voucher?.id ?? 'new') + revision}
        className={styles.inlineForm}
        onSubmit={(event) => {
          const data = formValues(event);
          save('/operations/vouchers' + (voucher ? '/' + voucher.id : ''), voucher ? 'PATCH' : 'POST', {
            code: value(data, 'code').toUpperCase(), title: value(data, 'title'), discountType: value(data, 'discountType'),
            discountValue: Number(data.get('discountValue')), minOrderValue: Number(data.get('minOrderValue')), usageLimit: Number(data.get('usageLimit')),
            validFrom: timeInput(value(data, 'validFrom')), validTo: timeInput(value(data, 'validTo')), isActive: data.has('isActive'),
          });
        }}
      >
        <Field label="Mã"><input name="code" defaultValue={voucher?.code} required /></Field>
        <Field label="Tên chương trình"><input name="title" defaultValue={voucher?.title} required /></Field>
        <Field label="Loại giảm">
          <select name="discountType" defaultValue={voucher?.discountType ?? 'FIXED'}>
            <option value="FIXED">Số tiền</option>
            <option value="PERCENT">Phần trăm</option>
          </select>
        </Field>
        <Field label="Giá trị giảm"><input name="discountValue" type="number" min="1" defaultValue={voucher?.discountValue} required /></Field>
        <Field label="Đơn tối thiểu"><input name="minOrderValue" type="number" min="0" defaultValue={voucher?.minOrderValue ?? 0} required /></Field>
        <Field label="Số lượt dùng"><input name="usageLimit" type="number" min="1" defaultValue={voucher?.usageLimit ?? 100} required /></Field>
        <Field label="Bắt đầu (giờ Việt Nam)"><input name="validFrom" type="datetime-local" defaultValue={voucher ? toTimeInput(voucher.validFrom) : undefined} required /></Field>
        <Field label="Kết thúc (giờ Việt Nam)"><input name="validTo" type="datetime-local" defaultValue={voucher ? toTimeInput(voucher.validTo) : undefined} required /></Field>
        <label className={styles.check}><input name="isActive" type="checkbox" defaultChecked={voucher?.isActive ?? true} /> Bật chương trình</label>
        <button className={styles.primary}>{voucher ? 'Lưu coupon' : 'Tạo coupon'}</button>
        {voucher && <button type="button" className={styles.secondary} onClick={() => setVoucher(undefined)}>Tạo mới</button>}
      </form>
      <Result result={vouchers}>{(rows) => rows.length ? (
        <Table columns={['Mã', 'Chương trình', 'Kết thúc', 'Kích hoạt', 'Thao tác']}>
          {rows.map((row) => (
            <tr key={row.id}>
              <td className={styles.mono}><strong>{row.code}</strong></td>
              <td>{row.title}</td>
              <td>{localTime(row.validTo)}</td>
              <td><Badge tone={row.isActive ? 'success' : 'neutral'}>{row.isActive ? 'Bật' : 'Tắt'}</Badge></td>
              <td><button className={styles.secondary} type="button" onClick={() => setVoucher(row)}>Sửa</button></td>
            </tr>
          ))}
        </Table>
      ) : <Empty>Chưa có coupon.</Empty>}</Result>
    </article>

    <article className={styles.panel}>
      <h2>Flash sale</h2>
      <Result result={catalog}>{({ items }) => items.length ? (
        <form
          key={(sale?.id ?? 'new') + revision}
          className={styles.inlineForm}
          onSubmit={(event) => {
            const data = formValues(event);
            save('/operations/flash-sales' + (sale ? '/' + sale.id : ''), sale ? 'PATCH' : 'POST', {
              productId: value(data, 'productId'), salePrice: Number(data.get('salePrice')), startsAt: timeInput(value(data, 'startsAt')),
              endsAt: timeInput(value(data, 'endsAt')), quantityLimit: value(data, 'quantityLimit') ? Number(data.get('quantityLimit')) : null,
              isActive: data.has('isActive'),
            });
          }}
        >
          <Field label="Sản phẩm">
            <select name="productId" defaultValue={sale?.productId ?? ''} required>
              <option value="" disabled>Chọn sản phẩm</option>
              {items.map((row) => <option key={row.id} value={row.id}>{row.sku} · {row.name}</option>)}
            </select>
          </Field>
          <Field label="Giá Flash sale (₫)"><input name="salePrice" type="number" min="1" defaultValue={sale?.salePrice} required /></Field>
          <Field label="Số suất (tùy chọn)"><input name="quantityLimit" type="number" min="1" defaultValue={sale?.quantityLimit ?? undefined} /></Field>
          <Field label="Bắt đầu (giờ Việt Nam)"><input name="startsAt" type="datetime-local" defaultValue={sale ? toTimeInput(sale.startsAt) : undefined} required /></Field>
          <Field label="Kết thúc (giờ Việt Nam)"><input name="endsAt" type="datetime-local" defaultValue={sale ? toTimeInput(sale.endsAt) : undefined} required /></Field>
          <label className={styles.check}><input name="isActive" type="checkbox" defaultChecked={sale?.isActive ?? true} /> Bật chương trình</label>
          <button className={styles.primary}>{sale ? 'Lưu Flash sale' : 'Tạo Flash sale'}</button>
          {sale && <button type="button" className={styles.secondary} onClick={() => setSale(undefined)}>Tạo mới</button>}
        </form>
      ) : <Empty>Chưa có sản phẩm để lập Flash sale.</Empty>}</Result>
      <Result result={sales}>{(rows) => rows.length ? (
        <Table columns={['Sản phẩm', 'Giá ưu đãi', 'Đã bán', 'Kết thúc', 'Thao tác']} numericColumns={[1, 2]}>
          {rows.map((row) => (
            <tr key={row.id}>
              <td><strong>{row.product.name}</strong></td>
              <td className={styles.num}><strong>{formatPrice(row.salePrice)}</strong></td>
              <td className={styles.num}>{row.soldCount}{row.quantityLimit ? '/' + row.quantityLimit : ''}</td>
              <td>{localTime(row.endsAt)}</td>
              <td><button className={styles.secondary} type="button" onClick={() => setSale(row)}>Sửa</button></td>
            </tr>
          ))}
        </Table>
      ) : <Empty>Chưa có Flash sale.</Empty>}</Result>
    </article>
  </>;
}
