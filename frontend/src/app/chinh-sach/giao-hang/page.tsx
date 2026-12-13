import Link from 'next/link';
import PolicyPageShell from '@/components/PolicyPageShell';

export const metadata = {
  title: 'Chính sách giao hàng',
  description: 'Quy trình xử lý đơn hàng, tính phí vận chuyển và theo dõi trạng thái giao nhận tại TechStore.',
};

export default function ShippingPolicyPage() {
  return (
    <PolicyPageShell
      currentHref="/chinh-sach/giao-hang"
      kicker="Chính sách mua hàng"
      title="Chính sách giao hàng"
      summary="Thông tin về quy trình đóng gói, tính phí vận chuyển và theo dõi hành trình đơn hàng."
    >
      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-store-ink">1. Quy trình xử lý đơn hàng</h2>
        <p className="text-store-muted">
          Mỗi đơn hàng sau khi đặt thành công sẽ đi qua các trạng thái minh bạch: <strong>Đang chờ → Đã tiếp nhận → Đóng gói → Đang giao → Đã giao</strong>. Hệ thống giữ tồn kho ngay khi đơn hợp lệ được tạo để đảm bảo đủ hàng cho đơn của bạn.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-store-ink">2. Phí vận chuyển &amp; dịch vụ lắp đặt</h2>
        <ul className="list-disc space-y-1.5 pl-5 text-store-muted">
          <li>Phí vận chuyển được tính toán và hiển thị rõ ở bước <strong>Kiểm tra đơn hàng</strong> trên trang <Link href="/checkout" className="store-link">Thanh toán</Link> trước khi bạn xác nhận đặt hàng.</li>
          <li>Khách hàng có thể chọn thêm dịch vụ giao hàng &amp; lắp đặt tận nơi ngay trong biểu mẫu thanh toán nếu có nhu cầu.</li>
          <li>Các mã ưu đãi vận chuyển hoặc giảm giá hợp lệ sẽ được trừ trực tiếp vào tổng thanh toán.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-store-ink">3. Theo dõi trạng thái giao nhận</h2>
        <p className="text-store-muted">
          Bạn có thể kiểm tra tiến độ xử lý bất kỳ lúc nào tại trang <Link href="/tra-cuu-don-hang" className="store-link">Tra cứu đơn hàng</Link> bằng mã đơn và số điện thoại nhận hàng, hoặc trong mục <Link href="/tai-khoan/don-hang" className="store-link">Đơn hàng của tôi</Link>.
        </p>
      </section>
    </PolicyPageShell>
  );
}
