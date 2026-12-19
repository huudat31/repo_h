'use client';

import { useState } from 'react';
import { ArrowRight, CheckCircle2, Download, Eye, MapPin, Package, Phone, RotateCcw, Truck, XCircle } from 'lucide-react';
import { formatPrice } from '@/lib/formatters';
import { downloadCsv } from '../csv';
import {
  badgeKindFor,
  fieldValue,
  formValues,
  localTime,
  NEXT_ORDER_STATUS,
  statusLabel,
  useResource,
  type Action,
  type Order,
  type Paged,
} from '../types';
import { DotBadge, EmptyState, Field, PaginationBar, Result, SearchInput, SlideDrawer } from '../components/Primitives';
import styles from '../portal.module.css';

const ORDER_FILTERS = [
  { id: '', label: 'Tất cả' },
  { id: 'PENDING', label: 'Đang chờ' },
  { id: 'CONFIRMED', label: 'Đã tiếp nhận' },
  { id: 'PROCESSING', label: 'Đóng gói' },
  { id: 'SHIPPING', label: 'Đang giao' },
  { id: 'COMPLETED', label: 'Đã giao' },
  { id: 'CANCELLED', label: 'Đã hủy' },
];

export default function OrdersView({ revision, save }: { revision: number; save: Action }) {
  const [filter, setFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const query = new URLSearchParams({
    page: String(page),
    ...(filter ? { status: filter } : {}),
    ...(search.trim() ? { search: search.trim() } : {}),
  });
  const result = useResource<Paged<Order>>('/operations/orders?' + query.toString(), revision);
  const selectedOrder = result?.data?.items.find((o) => o.id === selectedId) ?? null;

  return (
    <>
      <div className={styles.card}>
        <div className={styles.toolbar}>
          <div className={styles.toolbarGroup}>
            <SearchInput
              value={search}
              placeholder="Tìm mã đơn, tên khách hoặc SĐT..."
              onChange={(val) => {
                setSearch(val);
                setPage(1);
              }}
            />
            <div className={styles.pillBar} role="group" aria-label="Lọc trạng thái đơn hàng">
              {ORDER_FILTERS.map((item) => (
                <button
                  key={item.id || 'all'}
                  type="button"
                  className={`${styles.pillBtn} ${filter === item.id ? styles.pillBtnActive : ''}`}
                  onClick={() => {
                    setFilter(item.id);
                    setPage(1);
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          {Boolean(result?.data?.items.length) && (
            <button
              type="button"
              className={`${styles.btnSecondary} ${styles.btnSm}`}
              onClick={() => {
                const rows = (result?.data?.items ?? []).map((o) => [
                  o.orderCode,
                  o.recipientName,
                  o.recipientPhone,
                  statusLabel(o.paymentProvider),
                  statusLabel(o.paymentStatus),
                  statusLabel(o.status),
                  o.items.length,
                  o.finalAmount,
                  localTime(o.createdAt),
                ]);
                downloadCsv(
                  `don-hang-trang-${page}.csv`,
                  ['Mã đơn', 'Khách hàng', 'SĐT', 'Phương thức', 'Thanh toán', 'Trạng thái', 'Số SP', 'Tổng tiền (VND)', 'Thời điểm'],
                  rows,
                );
              }}
            >
              <Download size={13} aria-hidden />
              Xuất CSV
            </button>
          )}
        </div>

        <Result result={result}>
          {({ items, total, limit }) =>
            items.length ? (
              <>
                <div className={styles.tableWrap}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Mã đơn</th>
                        <th>Khách hàng</th>
                        <th>Thanh toán</th>
                        <th>Trạng thái</th>
                        <th>Thời điểm</th>
                        <th className={styles.colNum}>Tổng tiền</th>
                        <th className={styles.colActions}>Thao tác</th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((order) => (
                        <tr key={order.id}>
                          <td>
                            <div className={styles.cellStack}>
                              <span className={styles.mono} style={{ fontWeight: 600, color: 'var(--ink)' }}>
                                {order.orderCode}
                              </span>
                              <span className={styles.cellSub}>{order.items.length} sản phẩm</span>
                            </div>
                          </td>
                          <td>
                            <div className={styles.cellStack}>
                              <span className={styles.cellTitle}>{order.recipientName}</span>
                              <span className={styles.cellSub}>{order.recipientPhone}</span>
                            </div>
                          </td>
                          <td>
                            <div className={styles.cellStack} style={{ gap: 4, alignItems: 'flex-start' }}>
                              <DotBadge kind={badgeKindFor(order.paymentStatus)}>
                                {statusLabel(order.paymentProvider)} · {statusLabel(order.paymentStatus)}
                              </DotBadge>
                            </div>
                          </td>
                          <td>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                              <DotBadge kind={badgeKindFor(order.status)}>{statusLabel(order.status)}</DotBadge>
                              {order.returnRequest && (
                                <DotBadge kind={badgeKindFor(order.returnRequest.status)}>
                                  Trả hàng: {statusLabel(order.returnRequest.status)}
                                </DotBadge>
                              )}
                            </div>
                          </td>
                          <td style={{ whiteSpace: 'nowrap', fontSize: 12.5 }}>{localTime(order.createdAt)}</td>
                          <td className={styles.colNum}>
                            <span className={styles.priceMain}>{formatPrice(order.finalAmount)}</span>
                          </td>
                          <td className={styles.colActions}>
                            <button
                              type="button"
                              className={`${styles.btnSecondary} ${styles.btnSm}`}
                              onClick={() => setSelectedId(order.id)}
                            >
                              <Eye size={13} aria-hidden />
                              Xử lý
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <PaginationBar page={page} total={total} limit={limit} onChange={setPage} />
              </>
            ) : (
              <EmptyState title="Không tìm thấy đơn hàng" description="Thử đổi bộ lọc trạng thái hoặc từ khóa tìm kiếm." />
            )
          }
        </Result>
      </div>

      <SlideDrawer
        open={Boolean(selectedOrder)}
        title={selectedOrder ? `Đơn hàng ${selectedOrder.orderCode}` : ''}
        subtitle={selectedOrder ? `Đặt lúc ${localTime(selectedOrder.createdAt)} · ${formatPrice(selectedOrder.finalAmount)}` : undefined}
        onClose={() => setSelectedId(null)}
      >
        {selectedOrder && <OrderDrawerContent order={selectedOrder} save={save} />}
      </SlideDrawer>
    </>
  );
}

function OrderDrawerContent({ order, save }: { order: Order; save: Action }) {
  const next = NEXT_ORDER_STATUS[order.status];
  const needsPayment = order.paymentStatus === 'PENDING' && ['COD', 'BANK_TRANSFER'].includes(order.paymentProvider) && order.status !== 'CANCELLED';
  const canConfirmCod = needsPayment && order.paymentProvider === 'COD' && ['SHIPPING', 'COMPLETED'].includes(order.status);
  const canConfirmBankTransfer = needsPayment && order.paymentProvider === 'BANK_TRANSFER';
  const canConfirmRefund =
    order.paymentStatus === 'SUCCESS' && (order.status === 'CANCELLED' || order.returnRequest?.status === 'APPROVED');
  const address = [
    order.shippingAddress?.detailAddress,
    order.shippingAddress?.wardName,
    order.shippingAddress?.districtName,
    order.shippingAddress?.provinceName,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        <DotBadge kind={badgeKindFor(order.status)}>{statusLabel(order.status)}</DotBadge>
        <DotBadge kind={badgeKindFor(order.paymentStatus)}>
          {statusLabel(order.paymentProvider)} · {statusLabel(order.paymentStatus)}
        </DotBadge>
        {order.returnRequest && (
          <DotBadge kind={badgeKindFor(order.returnRequest.status)}>
            Đổi trả: {statusLabel(order.returnRequest.status)}
          </DotBadge>
        )}
      </div>

      <section className={styles.sectionBox}>
        <div className={styles.sectionBoxTitle}>
          <span>Thông tin giao nhận</span>
        </div>
        <div className={styles.infoList}>
          <div className={styles.infoItem}>
            <span>Người nhận</span>
            <strong>{order.recipientName}</strong>
          </div>
          <div className={styles.infoItem}>
            <span>Điện thoại</span>
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <Phone size={12} aria-hidden />
              {order.recipientPhone}
            </strong>
          </div>
          {address && (
            <div className={`${styles.infoItem} ${styles.formSpan2}`}>
              <span>Địa chỉ giao hàng</span>
              <strong style={{ display: 'inline-flex', alignItems: 'flex-start', gap: 5, fontWeight: 500 }}>
                <MapPin size={13} style={{ marginTop: 3, flexShrink: 0 }} aria-hidden />
                {address}
              </strong>
            </div>
          )}
          {order.notes && (
            <div className={`${styles.infoItem} ${styles.formSpan2}`}>
              <span>Ghi chú khách hàng</span>
              <strong style={{ fontWeight: 500 }}>{order.notes}</strong>
            </div>
          )}
          {order.shippingTrackingCode && (
            <div className={`${styles.infoItem} ${styles.formSpan2}`}>
              <span>Vận đơn ({order.shippingCarrier ?? 'Vận chuyển'})</span>
              <strong className={styles.mono}>{order.shippingTrackingCode}</strong>
            </div>
          )}
        </div>
      </section>

      <section className={styles.sectionBox}>
        <div className={styles.sectionBoxTitle}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Package size={14} aria-hidden />
            Sản phẩm trong đơn ({order.items.length})
          </span>
          <strong style={{ color: 'var(--ink)' }}>{formatPrice(order.finalAmount)}</strong>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {order.items.map((item) => (
            <div
              key={item.id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 10,
                padding: '8px 10px',
                borderRadius: 8,
                background: '#ffffff',
                border: '1px solid var(--border)',
              }}
            >
              <div className={styles.cellStack}>
                <span style={{ fontWeight: 600, fontSize: 13 }}>{item.productName}</span>
                <span className={styles.mono}>{item.sku}</span>
              </div>
              <strong style={{ fontSize: 13, whiteSpace: 'nowrap' }}>× {item.quantity}</strong>
            </div>
          ))}
        </div>
      </section>

      {(next || ['PENDING', 'CONFIRMED', 'PROCESSING'].includes(order.status) || canConfirmCod || (needsPayment && order.paymentProvider === 'COD')) && (
        <section className={styles.sectionBox}>
          <div className={styles.sectionBoxTitle}>Thao tác xử lý đơn</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {next && (
              <button
                type="button"
                className={styles.btnPrimary}
                onClick={() => save(`/orders/${order.id}/status`, 'PATCH', { status: next })}
              >
                Chuyển sang: {statusLabel(next)}
                <ArrowRight size={14} aria-hidden />
              </button>
            )}
            {canConfirmCod && (
              <button
                type="button"
                className={styles.btnSecondary}
                onClick={() => save(`/orders/${order.id}/confirm-payment`, 'POST', {})}
              >
                <CheckCircle2 size={14} aria-hidden />
                Xác nhận đã thu COD
              </button>
            )}
            {['PENDING', 'CONFIRMED', 'PROCESSING'].includes(order.status) && (
              <button
                type="button"
                className={styles.btnDanger}
                onClick={() => save(`/orders/${order.id}/status`, 'PATCH', { status: 'CANCELLED' })}
              >
                <XCircle size={14} aria-hidden />
                Hủy đơn hàng
              </button>
            )}
          </div>
          {needsPayment && order.paymentProvider === 'COD' && !canConfirmCod && (
            <p className={styles.fieldHint}>Chuyển đơn sang trạng thái Đang giao hoặc Đã giao trước khi xác nhận đã thu tiền COD.</p>
          )}
        </section>
      )}

      {canConfirmBankTransfer && (
        <section className={styles.sectionBox}>
          <div className={styles.sectionBoxTitle}>Đối soát chuyển khoản ngân hàng</div>
          <form
            className={styles.formGrid}
            onSubmit={(event) => {
              const data = formValues(event);
              save(`/orders/${order.id}/confirm-payment`, 'POST', { reference: fieldValue(data, 'reference') });
            }}
          >
            <Field label="Mã đối soát / sao kê ngân hàng" hint="Tối thiểu 3 ký tự, không trùng với giao dịch của đơn hàng khác." span2>
              <input name="reference" required minLength={3} maxLength={100} placeholder="VD: FT26121700888" />
            </Field>
            <div className={styles.formSpan2}>
              <button className={styles.btnPrimary}>
                <CheckCircle2 size={14} aria-hidden />
                Xác nhận đã nhận chuyển khoản
              </button>
            </div>
          </form>
        </section>
      )}

      {order.status === 'PROCESSING' && !order.shippingTrackingCode && (
        <section className={styles.sectionBox}>
          <div className={styles.sectionBoxTitle}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Truck size={14} aria-hidden />
              Tạo vận đơn vận chuyển
            </span>
          </div>
          <form
            className={styles.formGrid}
            onSubmit={(event) => {
              const data = formValues(event);
              save('/shipping/create-order', 'POST', {
                orderId: order.id,
                carrier: fieldValue(data, 'carrier'),
              });
            }}
          >
            <Field label="Đơn vị vận chuyển" span2>
              <select name="carrier" defaultValue="GHN">
                <option value="GHN">Giao Hàng Nhanh (GHN)</option>
                <option value="GHTK">Giao Hàng Tiết Kiệm (GHTK)</option>
              </select>
            </Field>
            <div className={styles.formSpan2}>
              <button className={styles.btnSecondary}>
                <Truck size={14} aria-hidden />
                Tạo vận đơn ngay
              </button>
            </div>
          </form>
        </section>
      )}

      {order.returnRequest && (
        <section className={styles.sectionBox}>
          <div className={styles.sectionBoxTitle}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <RotateCcw size={14} aria-hidden />
              Yêu cầu đổi trả ({statusLabel(order.returnRequest.status)})
            </span>
          </div>
          <p style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>Lý do: {order.returnRequest.reason}</p>
          {order.returnRequest.decisionNote && (
            <p style={{ fontSize: 12.5, color: 'var(--muted)' }}>Ghi chú xử lý: {order.returnRequest.decisionNote}</p>
          )}
          {order.returnRequest.status === 'REQUESTED' && (
            <form
              className={styles.formGrid}
              onSubmit={(event) => {
                const data = formValues(event);
                const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
                const decision = submitter?.value === 'REJECTED' ? 'REJECTED' : 'APPROVED';
                save(`/orders/${order.id}/return`, 'PATCH', {
                  status: decision,
                  note: fieldValue(data, 'note'),
                  ...(decision === 'APPROVED' ? { restock: data.has('restock') } : {}),
                });
              }}
            >
              <Field label="Ghi chú duyệt / từ chối" span2>
                <input name="note" maxLength={500} placeholder="Nhập lý do phản hồi cho khách..." />
              </Field>
              <label className={`${styles.checkRow} ${styles.formSpan2}`}>
                <input type="checkbox" name="restock" defaultChecked />
                <span>Hoàn tồn kho về kho bán sau khi duyệt trả hàng</span>
              </label>
              <div className={styles.formSpan2} style={{ display: 'flex', gap: 8 }}>
                <button className={styles.btnPrimary} value="APPROVED">Duyệt trả hàng</button>
                <button className={styles.btnDanger} value="REJECTED">Từ chối</button>
              </div>
            </form>
          )}
        </section>
      )}

      {canConfirmRefund && (
        <section className={styles.sectionBox}>
          <div className={styles.sectionBoxTitle}>Đối soát hoàn tiền</div>
          <form
            className={styles.formGrid}
            onSubmit={(event) => {
              const data = formValues(event);
              save(`/orders/${order.id}/confirm-refund`, 'POST', { reference: fieldValue(data, 'reference') });
            }}
          >
            <Field label="Mã giao dịch hoàn tiền" hint="Tối thiểu 3 ký tự." span2>
              <input name="reference" required minLength={3} maxLength={100} placeholder="VD: FT26121700912" />
            </Field>
            <div className={styles.formSpan2}>
              <button className={styles.btnDanger}>Xác nhận đã hoàn tiền</button>
            </div>
          </form>
        </section>
      )}

      {order.statusEvents && order.statusEvents.length > 0 && (
        <section className={styles.sectionBox}>
          <div className={styles.sectionBoxTitle}>Lịch sử trạng thái</div>
          <div className={styles.timeline}>
            {order.statusEvents.map((ev) => (
              <div key={ev.id} className={styles.timelineItem}>
                <strong>{statusLabel(ev.status)}</strong>
                {ev.note && <span style={{ color: 'var(--ink-secondary)' }}> — {ev.note}</span>}
                <small>{localTime(ev.createdAt)}</small>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
