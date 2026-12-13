import Link from 'next/link';
import PolicyPageShell from '@/components/PolicyPageShell';

export const metadata = {
  title: 'Chính sách bảo hành điện tử',
  description: 'Cách thức lưu thời hạn bảo hành theo đơn hàng, tra cứu bảo hành và gửi yêu cầu hỗ trợ kỹ thuật.',
};

export default function WarrantyPolicyPage() {
  return (
    <PolicyPageShell
      currentHref="/chinh-sach/bao-hanh"
      kicker="Hậu mãi chính hãng"
      title="Chính sách bảo hành điện tử"
      summary="Thời hạn bảo hành được ghi nhận chính xác tại thời điểm mua hàng và tra cứu trực tuyến mọi lúc."
    >
      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-store-ink">1. Thời hạn bảo hành ghi nhận theo từng sản phẩm</h2>
        <p className="text-store-muted">
          Mỗi sản phẩm tại TechStore hiển thị rõ thời hạn bảo hành tiêu chuẩn (6, 12 hoặc 24 tháng tùy nhóm hàng) ngay trên trang chi tiết sản phẩm. Thông số thời hạn bảo hành được lưu cố định theo từng dòng sản phẩm trong đơn hàng tại thời điểm đặt mua.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-store-ink">2. Tra cứu bảo hành điện tử</h2>
        <p className="text-store-muted">
          Khách hàng có thể kiểm tra trạng thái và số ngày bảo hành còn lại tại trang <Link href="/tra-cuu-bao-hanh" className="store-link">Tra cứu bảo hành</Link> bằng mã serial sản phẩm hoặc số điện thoại nhận hàng (mã serial sẽ được che một phần để bảo mật khi tra theo số điện thoại).
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-store-ink">3. Gửi yêu cầu hỗ trợ bảo hành</h2>
        <p className="text-store-muted">
          Khi thiết bị phát sinh sự cố kỹ thuật trong thời hạn bảo hành, vui lòng đăng nhập vào mục <Link href="/tai-khoan/don-hang" className="store-link">Đơn hàng của tôi</Link>, chọn sản phẩm trong đơn đã hoàn tất và nhấn <strong>Yêu cầu bảo hành</strong>. Tiến độ xử lý và phản hồi của kỹ thuật viên được cập nhật trực tiếp tại đây.
        </p>
      </section>
    </PolicyPageShell>
  );
}
