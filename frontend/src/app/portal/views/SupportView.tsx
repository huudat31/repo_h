'use client';

import { useState } from 'react';
import { Award, Edit3, MessageSquare, Plus, ShieldCheck, Star, Trash2 } from 'lucide-react';
import { formatDateOnly } from '@/lib/formatters';
import {
  badgeKindFor,
  fieldValue,
  formValues,
  statusLabel,
  useResource,
  type Action,
  type CatalogOption,
  type Review,
  type Warranty,
  type WarrantyRecordRow,
} from '../types';
import { DotBadge, EmptyState, Field, Result, SearchInput, SlideDrawer } from '../components/Primitives';
import styles from '../portal.module.css';

function toDateInput(value?: string) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

const RECORD_STATUS_LABEL: Record<string, string> = {
  ACTIVE: 'Còn hiệu lực',
  REPAIRING: 'Đang sửa chữa',
  EXPIRED: 'Đã hết hạn',
};

function recordStatusTone(status: string) {
  if (status === 'ACTIVE') return 'success' as const;
  if (status === 'REPAIRING') return 'warning' as const;
  return 'neutral' as const;
}

export default function SupportView({
  revision,
  save,
  isAdmin,
}: {
  revision: number;
  save: Action;
  isAdmin: boolean;
}) {
  const [subTab, setSubTab] = useState<'warranty' | 'records' | 'reviews'>('warranty');
  const [recordSearch, setRecordSearch] = useState('');
  const [selectedWarrantyId, setSelectedWarrantyId] = useState<string | null>(null);
  const [selectedReviewId, setSelectedReviewId] = useState<string | null>(null);
  const [recordDrawerOpen, setRecordDrawerOpen] = useState(false);
  const [editRecord, setEditRecord] = useState<WarrantyRecordRow | null>(null);

  const warranty = useResource<Warranty[]>('/warranty/staff/requests', revision);
  const recordsQuery = recordSearch.trim() ? '?search=' + encodeURIComponent(recordSearch.trim()) : '';
  const records = useResource<WarrantyRecordRow[]>('/warranty/staff/records' + recordsQuery, revision);
  const catalogOptions = useResource<CatalogOption[]>('/operations/catalog-options', revision);
  const reviews = useResource<Review[]>('/reviews/staff', revision);

  const selectedWarranty = warranty?.data?.find((w) => w.id === selectedWarrantyId) ?? null;
  const selectedReview = reviews?.data?.find((r) => r.id === selectedReviewId) ?? null;

  const closeRecordDrawer = () => {
    setRecordDrawerOpen(false);
    setEditRecord(null);
  };

  return (
    <>
      <div className={styles.card}>
        <div style={{ padding: '0 16px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, borderBottom: '1px solid var(--border)', background: '#fcfcfd' }}>
          <div className={styles.subTabs} role="tablist" aria-label="Phân mục hỗ trợ khách hàng" style={{ borderBottom: 0 }}>
            <button
              type="button"
              role="tab"
              className={styles.subTabBtn}
              aria-selected={subTab === 'warranty'}
              onClick={() => setSubTab('warranty')}
            >
              <ShieldCheck size={14} aria-hidden />
              Yêu cầu bảo hành
              {warranty?.data && <span className={styles.subTabCount}>{warranty.data.length}</span>}
            </button>
            <button
              type="button"
              role="tab"
              className={styles.subTabBtn}
              aria-selected={subTab === 'records'}
              onClick={() => setSubTab('records')}
            >
              <Award size={14} aria-hidden />
              Phiếu bảo hành (Serial)
              {records?.data && <span className={styles.subTabCount}>{records.data.length}</span>}
            </button>
            <button
              type="button"
              role="tab"
              className={styles.subTabBtn}
              aria-selected={subTab === 'reviews'}
              onClick={() => setSubTab('reviews')}
            >
              <Star size={14} aria-hidden />
              Đánh giá sản phẩm
              {reviews?.data && <span className={styles.subTabCount}>{reviews.data.length}</span>}
            </button>
          </div>
          {subTab === 'records' && (
            <div style={{ padding: '6px 0' }}>
              <button
                type="button"
                className={`${styles.btnPrimary} ${styles.btnSm}`}
                onClick={() => {
                  setEditRecord(null);
                  setRecordDrawerOpen(true);
                }}
              >
                <Plus size={14} aria-hidden />
                Cấp phiếu bảo hành
              </button>
            </div>
          )}
        </div>

        {subTab === 'warranty' && (
          <Result result={warranty}>
            {(rows) =>
              rows.length ? (
                <div className={styles.tableWrap}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Sản phẩm / Mã đơn</th>
                        <th>Nội dung yêu cầu</th>
                        <th>Trạng thái</th>
                        <th className={styles.colActions}>Thao tác</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row) => (
                        <tr key={row.id}>
                          <td>
                            <div className={styles.cellStack}>
                              <span className={styles.cellTitle}>{row.productName}</span>
                              <span className={styles.mono}>{row.orderCode}</span>
                            </div>
                          </td>
                          <td style={{ maxWidth: 380 }}>
                            <div style={{ fontSize: 13 }}>{row.message}</div>
                            {row.response && <div className={styles.cellSub}>Phản hồi: {row.response}</div>}
                          </td>
                          <td>
                            <DotBadge kind={badgeKindFor(row.status)}>{statusLabel(row.status)}</DotBadge>
                          </td>
                          <td className={styles.colActions}>
                            <button
                              type="button"
                              className={`${styles.btnSecondary} ${styles.btnSm}`}
                              onClick={() => setSelectedWarrantyId(row.id)}
                            >
                              <MessageSquare size={13} aria-hidden />
                              Phản hồi
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState title="Chưa có yêu cầu bảo hành" description="Mọi yêu cầu hỗ trợ bảo hành từ khách hàng sẽ hiển thị tại đây." />
              )
            }
          </Result>
        )}

        {subTab === 'records' && (
          <>
            <div className={styles.toolbar}>
              <div className={styles.toolbarGroup}>
                <SearchInput
                  value={recordSearch}
                  placeholder="Tìm mã serial, SĐT, tên khách hoặc sản phẩm..."
                  onChange={setRecordSearch}
                />
              </div>
            </div>
            <Result result={records}>
              {(rows) =>
                rows.length ? (
                  <div className={styles.tableWrap}>
                    <table className={styles.table}>
                      <thead>
                        <tr>
                          <th>Serial / Sản phẩm</th>
                          <th>Khách hàng</th>
                          <th>Hiệu lực bảo hành</th>
                          <th>Trạng thái</th>
                          <th className={styles.colActions}>Thao tác</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((row) => (
                          <tr key={row.id}>
                            <td>
                              <div className={styles.cellStack}>
                                <span className={styles.mono} style={{ fontWeight: 600, color: 'var(--ink)' }}>
                                  {row.serialNumber}
                                </span>
                                <span className={styles.cellSub}>{row.product?.name ?? row.productId}</span>
                              </div>
                            </td>
                            <td>
                              <div className={styles.cellStack}>
                                <span className={styles.cellTitle}>{row.customerName}</span>
                                <span className={styles.cellSub}>{row.customerPhone}</span>
                              </div>
                            </td>
                            <td style={{ whiteSpace: 'nowrap', fontSize: 12.5 }}>
                              {formatDateOnly(row.startDate)} → <strong>{formatDateOnly(row.endDate)}</strong>
                            </td>
                            <td>
                              <DotBadge kind={recordStatusTone(row.status)}>
                                {RECORD_STATUS_LABEL[row.status] ?? row.status}
                              </DotBadge>
                            </td>
                            <td className={styles.colActions}>
                              <button
                                type="button"
                                className={`${styles.btnSecondary} ${styles.btnSm}`}
                                onClick={() => {
                                  setEditRecord(row);
                                  setRecordDrawerOpen(true);
                                }}
                              >
                                <Edit3 size={13} aria-hidden />
                                Sửa
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <EmptyState
                    title="Chưa có phiếu bảo hành điện tử"
                    description="Phiếu bảo hành tự động cấp khi đơn hoàn tất, hoặc bạn có thể bấm Cấp phiếu bảo hành thủ công."
                  />
                )
              }
            </Result>
          </>
        )}

        {subTab === 'reviews' && (
          <Result result={reviews}>
            {(rows) =>
              rows.length ? (
                <div className={styles.tableWrap}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Sản phẩm / Người gửi</th>
                        <th>Đánh giá</th>
                        <th>Trạng thái</th>
                        <th className={styles.colActions}>Thao tác</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row) => (
                        <tr key={row.id}>
                          <td>
                            <div className={styles.cellStack}>
                              <span className={styles.cellTitle}>{row.product.name}</span>
                              <span className={styles.cellSub}>{row.authorName} · {row.rating}/5 ★</span>
                            </div>
                          </td>
                          <td style={{ maxWidth: 400 }}>
                            <div style={{ fontSize: 13 }}>{row.comment}</div>
                            {row.staffReply && <div className={styles.cellSub}>Cửa hàng: {row.staffReply}</div>}
                          </td>
                          <td>
                            <DotBadge kind={row.staffReply ? 'success' : 'warning'}>
                              {row.staffReply ? 'Đã trả lời' : 'Chờ phản hồi'}
                            </DotBadge>
                          </td>
                          <td className={styles.colActions}>
                            <div className={styles.rowActions}>
                              <button
                                type="button"
                                className={`${styles.btnSecondary} ${styles.btnSm}`}
                                onClick={() => setSelectedReviewId(row.id)}
                              >
                                <MessageSquare size={13} aria-hidden />
                                Trả lời
                              </button>
                              {isAdmin && (
                                <button
                                  type="button"
                                  className={`${styles.btnDanger} ${styles.btnSm} ${styles.btnIconOnly}`}
                                  aria-label={`Xóa đánh giá của ${row.authorName}`}
                                  onClick={() =>
                                    save(
                                      '/operations/reviews/' + row.id,
                                      'DELETE',
                                      undefined,
                                      `Xóa vĩnh viễn đánh giá của "${row.authorName}" trên sản phẩm "${row.product.name}"?`,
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
              ) : (
                <EmptyState title="Chưa có đánh giá sản phẩm" />
              )
            }
          </Result>
        )}
      </div>

      {/* Warranty Request Drawer */}
      <SlideDrawer
        open={Boolean(selectedWarranty)}
        title={selectedWarranty?.productName ?? ''}
        subtitle={selectedWarranty ? `Đơn ${selectedWarranty.orderCode} · ${statusLabel(selectedWarranty.status)}` : undefined}
        onClose={() => setSelectedWarrantyId(null)}
      >
        {selectedWarranty && (
          <>
            <section className={styles.sectionBox}>
              <div className={styles.sectionBoxTitle}>Nội dung khách gửi</div>
              <p style={{ fontSize: 13.5, color: 'var(--ink)' }}>{selectedWarranty.message}</p>
            </section>
            <form
              key={selectedWarranty.id + '-' + revision}
              className={styles.formGrid}
              onSubmit={(event) => {
                const data = formValues(event);
                save(
                  '/warranty/staff/requests/' + selectedWarranty.id,
                  'PATCH',
                  { response: fieldValue(data, 'response'), status: fieldValue(data, 'status') },
                  undefined,
                  () => setSelectedWarrantyId(null),
                );
              }}
            >
              <Field label="Trạng thái xử lý" span2>
                <select name="status" defaultValue={selectedWarranty.status === 'OPEN' ? 'IN_PROGRESS' : selectedWarranty.status}>
                  <option value="IN_PROGRESS">Đang xử lý</option>
                  <option value="RESOLVED">Đã xử lý</option>
                </select>
              </Field>
              <Field label="Phản hồi gửi khách hàng" span2>
                <textarea name="response" defaultValue={selectedWarranty.response} required maxLength={2000} />
              </Field>
              <div className={styles.formSpan2} style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className={styles.btnSecondary} onClick={() => setSelectedWarrantyId(null)}>Hủy</button>
                <button className={styles.btnPrimary}>Gửi phản hồi</button>
              </div>
            </form>
          </>
        )}
      </SlideDrawer>

      {/* Electronic Warranty Record (Serial) Drawer */}
      <SlideDrawer
        open={recordDrawerOpen}
        title={editRecord ? `Phiếu bảo hành ${editRecord.serialNumber}` : 'Cấp phiếu bảo hành điện tử'}
        subtitle={editRecord ? editRecord.product?.name : 'Nhập mã Serial sản phẩm và thông tin khách hàng.'}
        onClose={closeRecordDrawer}
      >
        <form
          key={(editRecord?.id ?? 'new-warranty-record') + '-' + revision}
          className={styles.formGrid}
          onSubmit={(event) => {
            const data = formValues(event);
            const endRaw = fieldValue(data, 'endDate');
            if (editRecord) {
              save(
                '/warranty/staff/records/' + editRecord.id,
                'PATCH',
                {
                  serialNumber: fieldValue(data, 'serialNumber').toUpperCase(),
                  customerName: fieldValue(data, 'customerName'),
                  customerPhone: fieldValue(data, 'customerPhone'),
                  status: fieldValue(data, 'status'),
                  ...(endRaw ? { endDate: new Date(`${endRaw}T23:59:59+07:00`).toISOString() } : {}),
                },
                undefined,
                closeRecordDrawer,
              );
            } else {
              save(
                '/warranty/staff/records',
                'POST',
                {
                  serialNumber: fieldValue(data, 'serialNumber').toUpperCase(),
                  productId: fieldValue(data, 'productId'),
                  customerName: fieldValue(data, 'customerName'),
                  customerPhone: fieldValue(data, 'customerPhone'),
                  status: fieldValue(data, 'status'),
                  ...(endRaw ? { endDate: new Date(`${endRaw}T23:59:59+07:00`).toISOString() } : {}),
                },
                undefined,
                closeRecordDrawer,
              );
            }
          }}
        >
          <Field label="Mã Serial / IMEI" span2>
            <input name="serialNumber" defaultValue={editRecord?.serialNumber} placeholder="SN-PANA-2026-0001" maxLength={64} required />
          </Field>
          {!editRecord && (
            <Field label="Sản phẩm" span2>
              <select name="productId" defaultValue="" required>
                <option value="" disabled>Chọn sản phẩm</option>
                {(catalogOptions?.data ?? []).map((p) => (
                  <option key={p.id} value={p.id}>{p.sku} · {p.name}</option>
                ))}
              </select>
            </Field>
          )}
          <Field label="Tên khách hàng">
            <input name="customerName" defaultValue={editRecord?.customerName} maxLength={100} required />
          </Field>
          <Field label="Số điện thoại">
            <input name="customerPhone" defaultValue={editRecord?.customerPhone} maxLength={24} required />
          </Field>
          <Field label="Hạn bảo hành (để trống = theo sản phẩm)">
            <input name="endDate" type="date" defaultValue={editRecord ? toDateInput(editRecord.endDate) : ''} />
          </Field>
          <Field label="Trạng thái">
            <select name="status" defaultValue={editRecord?.status ?? 'ACTIVE'}>
              <option value="ACTIVE">Còn hiệu lực</option>
              <option value="REPAIRING">Đang sửa chữa</option>
              <option value="EXPIRED">Đã hết hạn</option>
            </select>
          </Field>
          <div className={styles.formSpan2} style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button type="button" className={styles.btnSecondary} onClick={closeRecordDrawer}>Hủy</button>
            <button className={styles.btnPrimary}>{editRecord ? 'Lưu phiếu bảo hành' : 'Cấp phiếu bảo hành'}</button>
          </div>
        </form>
      </SlideDrawer>

      {/* Review Drawer */}
      <SlideDrawer
        open={Boolean(selectedReview)}
        title={selectedReview?.product.name ?? ''}
        subtitle={selectedReview ? `Đánh giá bởi ${selectedReview.authorName} · ${selectedReview.rating}/5 sao` : undefined}
        onClose={() => setSelectedReviewId(null)}
      >
        {selectedReview && (
          <>
            <section className={styles.sectionBox}>
              <div className={styles.sectionBoxTitle}>Nhận xét của khách hàng</div>
              <p style={{ fontSize: 13.5, color: 'var(--ink)' }}>{selectedReview.comment}</p>
            </section>
            <form
              key={selectedReview.id + '-' + revision}
              className={styles.formGrid}
              onSubmit={(event) => {
                const data = formValues(event);
                save(
                  `/reviews/${selectedReview.id}/reply`,
                  'PATCH',
                  { message: fieldValue(data, 'message') },
                  undefined,
                  () => setSelectedReviewId(null),
                );
              }}
            >
              <Field label="Phản hồi từ TechStore" span2>
                <textarea name="message" defaultValue={selectedReview.staffReply} required maxLength={2000} />
              </Field>
              <div className={styles.formSpan2} style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                {isAdmin ? (
                  <button
                    type="button"
                    className={styles.btnDanger}
                    onClick={() =>
                      save(
                        '/operations/reviews/' + selectedReview.id,
                        'DELETE',
                        undefined,
                        `Xóa vĩnh viễn đánh giá của "${selectedReview.authorName}"?`,
                        () => setSelectedReviewId(null),
                      )
                    }
                  >
                    <Trash2 size={14} aria-hidden />
                    Xóa đánh giá
                  </button>
                ) : (
                  <span />
                )}
                <button className={styles.btnPrimary}>Lưu phản hồi</button>
              </div>
            </form>
          </>
        )}
      </SlideDrawer>
    </>
  );
}
