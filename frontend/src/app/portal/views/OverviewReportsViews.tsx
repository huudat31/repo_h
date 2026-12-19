'use client';

import { useState } from 'react';
import { Boxes, Calendar, Clock, Download, Package, PackageCheck, TrendingUp, Truck, Wallet } from 'lucide-react';
import { formatPrice } from '@/lib/formatters';
import { downloadCsv } from '../csv';
import {
  defaultPeriod,
  fieldValue,
  formValues,
  statusLabel,
  useResource,
  type Overview,
  type Reports,
} from '../types';
import { DotBadge, EmptyState, KpiCard, Result } from '../components/Primitives';
import styles from '../portal.module.css';

export function OverviewView({
  revision,
  retry,
  onNavigateInventory,
}: {
  revision: number;
  retry: () => void;
  onNavigateInventory: () => void;
}) {
  const result = useResource<Overview>('/operations/overview', revision);
  return (
    <Result result={result} retry={retry}>
      {({ orders, inventory, lowStock }) => (
        <>
          <div className={styles.kpiGrid}>
            <KpiCard label="Chờ tiếp nhận" value={orders.pending ?? 0} sub="Đơn mới cần xác nhận" icon={Clock} />
            <KpiCard label="Đang đóng gói" value={orders.processing ?? 0} sub="Đang chuẩn bị tại kho" icon={Package} />
            <KpiCard label="Đang giao hàng" value={orders.shipping ?? 0} sub="Đang trên đường giao" icon={Truck} />
            <KpiCard
              label="Sản phẩm đang bán"
              value={inventory.products}
              sub={`${inventory.units.toLocaleString('vi-VN')} đơn vị tồn kho`}
              icon={Boxes}
            />
          </div>

          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <div>
                <h2>Cảnh báo tồn kho thấp</h2>
                <p>Các SKU chạm hoặc thấp hơn ngưỡng cảnh báo cần nhập bổ sung.</p>
              </div>
              <button type="button" className={`${styles.btnSecondary} ${styles.btnSm}`} onClick={onNavigateInventory}>
                Mở quản lý kho
              </button>
            </div>
            {lowStock.length ? (
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Sản phẩm</th>
                      <th>Mã SKU</th>
                      <th className={styles.colNum}>Tồn khả dụng</th>
                      <th className={styles.colNum}>Ngưỡng cảnh báo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lowStock.map((row) => (
                      <tr key={row.variantId ?? row.productId}>
                        <td className={styles.cellTitle}>{row.name}</td>
                        <td className={styles.mono}>{row.sku}</td>
                        <td className={styles.colNum}>
                          <DotBadge kind={row.stock === 0 ? 'danger' : 'warning'}>{row.stock}</DotBadge>
                        </td>
                        <td className={styles.colNum}>{row.threshold}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState title="Kho hàng ổn định" description="Không có sản phẩm nào chạm ngưỡng cảnh báo tồn kho." />
            )}
          </div>
        </>
      )}
    </Result>
  );
}

export function ReportsView({ revision }: { revision: number }) {
  const [period, setPeriod] = useState(defaultPeriod);
  const result = useResource<Reports>('/operations/reports?' + new URLSearchParams(period), revision);

  return (
    <>
      <div className={styles.card}>
        <form
          className={styles.toolbar}
          onSubmit={(event) => {
            const data = formValues(event);
            setPeriod({ from: fieldValue(data, 'from'), to: fieldValue(data, 'to') });
          }}
        >
          <div className={styles.toolbarGroup}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600, color: 'var(--ink-secondary)' }}>
              <Calendar size={14} aria-hidden />
              Kỳ đối soát
            </span>
            <input
              name="from"
              type="date"
              defaultValue={period.from}
              required
              aria-label="Từ ngày"
              className={styles.searchInput}
              style={{ width: 160, padding: '0 10px' }}
            />
            <span style={{ color: 'var(--muted)', fontSize: 12.5 }}>đến</span>
            <input
              name="to"
              type="date"
              defaultValue={period.to}
              required
              aria-label="Đến ngày"
              className={styles.searchInput}
              style={{ width: 160, padding: '0 10px' }}
            />
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className={styles.btnPrimary}>Xem báo cáo</button>
            {result?.data && (
              <button
                type="button"
                className={styles.btnSecondary}
                onClick={() => {
                  const rows = [
                    ...result.data!.series.map((s) => ['Doanh thu theo ngày', s.date, '', '', s.revenue]),
                    ...result.data!.bestSellers.map((b) => ['Sản phẩm bán chạy', b.name, b.sku, b.quantity, b.revenue]),
                  ];
                  downloadCsv(
                    `bao-cao-doanh-thu-${period.from}-den-${period.to}.csv`,
                    ['Mục', 'Ngày / Sản phẩm', 'SKU', 'SL ròng', 'Doanh thu (VND)'],
                    rows,
                  );
                }}
              >
                <Download size={14} aria-hidden />
                Xuất CSV
              </button>
            )}
          </div>
        </form>
      </div>

      <Result result={result}>
        {({ summary, series, bestSellers, debts }) => (
          <>
            <div className={styles.kpiGrid}>
              <KpiCard
                label="Doanh thu ghi nhận"
                value={formatPrice(summary.revenue)}
                sub="Đã trừ đơn hoàn trả duyệt"
                icon={Wallet}
              />
              <KpiCard label="Đơn đã giao" value={summary.orders} sub="Đơn hoàn tất trong kỳ" icon={PackageCheck} />
              <KpiCard label="Còn phải thu" value={formatPrice(summary.receivables)} sub="COD / chuyển khoản chưa đối soát" icon={Clock} />
              <KpiCard
                label="Tăng trưởng doanh thu"
                value={summary.growthPercent == null ? '—' : `${summary.growthPercent.toLocaleString('vi-VN')}%`}
                sub="So với kỳ liền trước"
                icon={TrendingUp}
              />
            </div>

            <div className={styles.card}>
              <div className={styles.cardHeader}>
                <div>
                  <h2>Doanh thu theo ngày</h2>
                  <p>Biến động doanh thu thực nhận trong khoảng thời gian đã chọn.</p>
                </div>
              </div>
              <div className={styles.cardBody}>
                <RevenueChart series={series} />
              </div>
            </div>

            <div className={styles.card}>
              <div className={styles.cardHeader}>
                <h2>Sản phẩm bán chạy</h2>
              </div>
              {bestSellers.length ? (
                <div className={styles.tableWrap}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Sản phẩm</th>
                        <th>SKU</th>
                        <th className={styles.colNum}>SL ròng</th>
                        <th className={styles.colNum}>Doanh thu</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bestSellers.map((row) => (
                        <tr key={row.sku}>
                          <td className={styles.cellTitle}>{row.name}</td>
                          <td className={styles.mono}>{row.sku}</td>
                          <td className={styles.colNum}>{row.quantity}</td>
                          <td className={styles.colNum}>
                            <span className={styles.priceMain}>{formatPrice(row.revenue)}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState title="Chưa có dữ liệu bán hàng trong kỳ" />
              )}
            </div>

            <div className={styles.card}>
              <div className={styles.cardHeader}>
                <h2>Đơn đã giao còn phải thu</h2>
              </div>
              {debts.length ? (
                <div className={styles.tableWrap}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Mã đơn</th>
                        <th>Khách hàng</th>
                        <th>Phương thức</th>
                        <th className={styles.colNum}>Tổng tiền</th>
                        <th className={styles.colNum}>Đã thu</th>
                        <th className={styles.colNum}>Còn phải thu</th>
                      </tr>
                    </thead>
                    <tbody>
                      {debts.map((row) => (
                        <tr key={row.orderCode}>
                          <td className={styles.mono} style={{ fontWeight: 600 }}>{row.orderCode}</td>
                          <td>{row.customerName}</td>
                          <td><DotBadge kind="neutral">{statusLabel(row.method)}</DotBadge></td>
                          <td className={styles.colNum}>{formatPrice(row.total)}</td>
                          <td className={styles.colNum}>{formatPrice(row.paid)}</td>
                          <td className={styles.colNum}>
                            <span className={styles.priceMain} style={{ color: 'var(--danger)' }}>
                              {formatPrice(row.due)}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState title="Không có công nợ trong kỳ" description="Tất cả các đơn đã giao đều đã được đối soát thanh toán." />
              )}
            </div>
          </>
        )}
      </Result>
    </>
  );
}

function RevenueChart({ series }: { series: Reports['series'] }) {
  if (!series.some((point) => point.revenue !== 0)) {
    return <EmptyState title="Chưa có doanh thu trong kỳ đã chọn" />;
  }
  const max = Math.max(0, ...series.map((p) => p.revenue));
  const min = Math.min(0, ...series.map((p) => p.revenue));
  const span = max - min || 1;
  return (
    <div>
      <div className={styles.chartMeta}>
        <span>Đỉnh cao nhất: <strong>{formatPrice(max)}</strong></span>
        {min < 0 && <span>Điều chỉnh hoàn trả: <strong>{formatPrice(min)}</strong></span>}
      </div>
      <div className={styles.chartScroll} aria-label="Biểu đồ doanh thu từng ngày">
        <ol className={styles.chart}>
          {series.map((point) => (
            <li key={point.date} title={`${point.date} · ${formatPrice(point.revenue)}`}>
              <div className={styles.barTrack}>
                <div className={styles.baseline} style={{ top: `${(max / span) * 100}%` }} />
                <div
                  className={point.revenue < 0 ? styles.negativeBar : styles.bar}
                  style={{
                    top: `${((max - Math.max(point.revenue, 0)) / span) * 100}%`,
                    height: `${(Math.abs(point.revenue) / span) * 100}%`,
                  }}
                />
              </div>
              <time dateTime={point.date}>{point.date.slice(5).split('-').reverse().join('/')}</time>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
