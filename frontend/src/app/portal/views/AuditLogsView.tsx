'use client';

import { useState } from 'react';
import {
  localTime,
  useResource,
  type AuditLog,
  type BadgeKind,
  type Paged,
} from '../types';
import { DotBadge, EmptyState, PaginationBar, Result, SearchInput } from '../components/Primitives';
import styles from '../portal.module.css';

const RESOURCE_FILTERS = [
  { id: '', label: 'Tất cả' },
  { id: 'order', label: 'Đơn hàng' },
  { id: 'warranty', label: 'Bảo hành' },
  { id: 'product', label: 'Sản phẩm' },
  { id: 'variant', label: 'Biến thể' },
  { id: 'inventory', label: 'Kho' },
  { id: 'user', label: 'Tài khoản' },
  { id: 'category', label: 'Danh mục' },
  { id: 'brand', label: 'Thương hiệu' },
  { id: 'voucher', label: 'Coupon' },
  { id: 'flash_sale', label: 'Flash sale' },
  { id: 'addon', label: 'Dịch vụ' },
  { id: 'review', label: 'Đánh giá' },
];

function actionTone(action: string): BadgeKind {
  if (action === 'CREATE' || action === 'CONFIRM_PAYMENT' || action === 'RESPOND' || action === 'REPLY') return 'success';
  if (action === 'DELETE' || action === 'CONFIRM_REFUND') return 'danger';
  if (action === 'ADJUST' || action === 'RETURN') return 'warning';
  return 'accent';
}

export default function AuditLogsView({ revision }: { revision: number }) {
  const [page, setPage] = useState(1);
  const [resource, setResource] = useState('');
  const [search, setSearch] = useState('');

  const query = new URLSearchParams({
    page: String(page),
    ...(resource ? { resource } : {}),
    ...(search.trim() ? { search: search.trim() } : {}),
  });
  const result = useResource<Paged<AuditLog>>('/operations/audit-logs?' + query.toString(), revision);

  return (
    <div className={styles.card}>
      <div className={styles.toolbar}>
        <div className={styles.toolbarGroup}>
          <SearchInput
            value={search}
            placeholder="Tìm theo email người thao tác, nội dung..."
            onChange={(val) => {
              setSearch(val);
              setPage(1);
            }}
          />
          <div className={styles.pillBar} role="group" aria-label="Lọc loại đối tượng">
            {RESOURCE_FILTERS.map((item) => (
              <button
                key={item.id || 'all'}
                type="button"
                className={`${styles.pillBtn} ${resource === item.id ? styles.pillBtnActive : ''}`}
                onClick={() => {
                  setResource(item.id);
                  setPage(1);
                }}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <Result result={result}>
        {({ items, total, limit }) =>
          items.length ? (
            <>
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Thời điểm</th>
                      <th>Người thực hiện</th>
                      <th>Hành động</th>
                      <th>Nội dung thao tác</th>
                      <th>IP</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((log) => (
                      <tr key={log.id}>
                        <td style={{ whiteSpace: 'nowrap', fontSize: 12.5 }}>{localTime(log.createdAt)}</td>
                        <td className={styles.mono}>{log.actorEmail}</td>
                        <td>
                          <DotBadge kind={actionTone(log.action)}>
                            {log.action} · {log.resource}
                          </DotBadge>
                        </td>
                        <td style={{ fontSize: 13 }}>{log.summary}</td>
                        <td className={styles.mono}>{log.ip ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <PaginationBar page={page} total={total} limit={limit} onChange={setPage} />
            </>
          ) : (
            <EmptyState
              title="Chưa có nhật ký thao tác"
              description="Mọi thao tác thêm, sửa, xóa và nhập kho của Quản trị viên / Nhân viên sẽ được tự động ghi lại tại đây."
            />
          )
        }
      </Result>
    </div>
  );
}
