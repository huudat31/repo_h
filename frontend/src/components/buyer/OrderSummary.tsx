import { formatDate, formatPrice } from '@/lib/formatters';
import { ORDER_STATUS, PAYMENT_METHOD, PAYMENT_STATUS, type BuyerOrder } from '@/lib/orders';

export default function OrderSummary({ order }: { order: BuyerOrder }) {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-slate-600">Mã đơn hàng</p>
          <h2 className="font-mono text-xl font-bold text-slate-900">{order.orderCode}</h2>
        </div>
        <div className="rounded-full bg-blue-50 px-3 py-1 text-sm font-semibold text-blue-800">{ORDER_STATUS[order.status] ?? order.status}</div>
      </div>
      <dl className="grid gap-3 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-2">
        <div><dt className="text-slate-600">Ngày đặt</dt><dd className="mt-1 font-medium">{formatDate(order.createdAt)}</dd></div>
        <div><dt className="text-slate-600">Thanh toán</dt><dd className="mt-1 font-medium">{PAYMENT_STATUS[order.paymentStatus] ?? order.paymentStatus}</dd></div>
        <div><dt className="text-slate-600">Phương thức</dt><dd className="mt-1 font-medium">{PAYMENT_METHOD[order.paymentProvider] ?? order.paymentProvider}</dd></div>
        <div><dt className="text-slate-600">Tổng thanh toán</dt><dd className="mt-1 font-semibold tabular-nums">{formatPrice(order.finalAmount)}</dd></div>
      </dl>
      <ul className="divide-y divide-slate-200 text-sm">
        {order.items?.map((item) => <li key={item.id || item.sku} className="flex justify-between gap-4 py-3"><span>{item.productName} ×{item.quantity}</span><span className="shrink-0 font-semibold">{formatPrice(item.quantity * item.price)}</span></li>)}
      </ul>
      {Boolean(order.statusEvents?.length) && (
        <section className="border-t border-slate-200 pt-4">
          <h3 className="text-sm font-semibold">Tiến độ xử lý</h3>
          <ol className="mt-3 space-y-3 border-l-2 border-blue-100 pl-4">
            {order.statusEvents?.map((event, index) => {
              const status = event.toStatus ?? event.status ?? '';
              return <li key={event.id || index} className="text-sm"><p className="font-medium">{ORDER_STATUS[status] ?? status}</p><p className="text-xs text-slate-600">{formatDate(event.createdAt)}</p>{event.note && <p className="mt-1 text-slate-700">{event.note}</p>}</li>;
            })}
          </ol>
        </section>
      )}
    </div>
  );
}
