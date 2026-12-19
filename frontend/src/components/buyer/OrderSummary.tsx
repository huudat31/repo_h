import StatusBadge, { statusTone } from '@/components/ui/StatusBadge';
import { formatDate, formatPrice } from '@/lib/formatters';
import { ORDER_STATUS, PAYMENT_METHOD, PAYMENT_STATUS, type BuyerOrder } from '@/lib/orders';

export default function OrderSummary({ order }: { order: BuyerOrder }) {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-store-muted">Mã đơn hàng</p>
          <h2 className="mt-0.5 font-mono text-xl font-bold text-store-ink">{order.orderCode}</h2>
        </div>
        <StatusBadge tone={statusTone(order.status)}>{ORDER_STATUS[order.status] ?? order.status}</StatusBadge>
      </div>

      <dl className="grid gap-3 rounded-xl border border-store-border bg-store-subtle p-4 text-sm sm:grid-cols-2">
        <div><dt className="text-xs text-store-muted">Ngày đặt</dt><dd className="mt-0.5 font-medium text-store-ink">{formatDate(order.createdAt)}</dd></div>
        <div><dt className="text-xs text-store-muted">Thanh toán</dt><dd className="mt-0.5 font-medium text-store-ink">{PAYMENT_STATUS[order.paymentStatus] ?? order.paymentStatus}</dd></div>
        <div><dt className="text-xs text-store-muted">Phương thức</dt><dd className="mt-0.5 font-medium text-store-ink">{PAYMENT_METHOD[order.paymentProvider] ?? order.paymentProvider}</dd></div>
        <div><dt className="text-xs text-store-muted">Tổng thanh toán</dt><dd className="mt-0.5 font-bold tabular-nums text-store-ink">{formatPrice(order.finalAmount)}</dd></div>
      </dl>

      <ul className="divide-y divide-store-border text-sm">
        {order.items?.map((item) => (
          <li key={item.id || item.sku} className="flex justify-between gap-4 py-3">
            <span className="text-store-ink">{item.productName} <span className="text-store-muted">×{item.quantity}</span></span>
            <span className="shrink-0 font-semibold tabular-nums text-store-ink">{formatPrice(item.quantity * item.price)}</span>
          </li>
        ))}
      </ul>

      <dl className="space-y-2 border-t border-store-border pt-3.5 text-sm">
        <div className="flex justify-between text-store-muted">
          <dt>Tiền hàng</dt>
          <dd className="tabular-nums text-store-ink">{formatPrice(order.totalAmount)}</dd>
        </div>
        <div className="flex justify-between text-store-muted">
          <dt>Phí giao hàng</dt>
          <dd className={`tabular-nums ${order.shippingFee === 0 ? 'font-semibold text-store-success' : 'text-store-ink'}`}>
            {order.shippingFee === 0 ? 'Miễn phí' : formatPrice(order.shippingFee)}
          </dd>
        </div>
        {order.addonAmount > 0 && (
          <div className="flex justify-between text-store-muted">
            <dt>Dịch vụ đi kèm</dt>
            <dd className="tabular-nums text-store-ink">{formatPrice(order.addonAmount)}</dd>
          </div>
        )}
        {order.discountAmount > 0 && (
          <div className="flex justify-between text-store-success">
            <dt>Giảm giá</dt>
            <dd className="font-semibold tabular-nums">−{formatPrice(order.discountAmount)}</dd>
          </div>
        )}
        <div className="flex justify-between border-t border-store-border pt-2.5 text-base font-bold text-store-ink">
          <dt>Tổng thanh toán</dt>
          <dd className="tabular-nums">{formatPrice(order.finalAmount)}</dd>
        </div>
      </dl>

      {Boolean(order.statusEvents?.length) && (
        <section className="border-t border-store-border pt-4">
          <h3 className="text-sm font-semibold text-store-ink">Tiến độ xử lý</h3>
          <ol className="mt-3 space-y-3 border-l-2 border-store-primary/30 pl-4">
            {order.statusEvents?.map((event, index) => {
              const status = event.toStatus ?? event.status ?? '';
              return (
                <li key={event.id || index} className="text-sm">
                  <p className="font-semibold text-store-ink">{ORDER_STATUS[status] ?? status}</p>
                  <p className="text-xs text-store-muted">{formatDate(event.createdAt)}</p>
                  {event.note && <p className="mt-1 text-store-muted">{event.note}</p>}
                </li>
              );
            })}
          </ol>
        </section>
      )}
    </div>
  );
}
