import Link from 'next/link';
import PolicyPageShell from '@/components/PolicyPageShell';

export const metadata = {
  title: 'Chính sách đổi trả & hoàn tiền',
  description: 'Điều kiện hủy đơn, gửi yêu cầu đổi trả và quy trình đối soát hoàn tiền tại TechStore.',
};

export default function ReturnPolicyPage() {
  return (
    <PolicyPageShell
      currentHref="/chinh-sach/doi-tra"
      kicker="Chính sách mua hàng"
      title="Chính sách đổi trả & hoàn tiền"
      summary="Hướng dẫn hủy đơn trước khi bàn giao vận chuyển và quy trình tiếp nhận đổi trả sau khi nhận hàng."
    >
      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-store-ink">1. Hủy đơn hàng trước khi giao</h2>
        <p className="text-store-muted">
          Với đơn hàng đang ở trạng thái <strong>Đang chờ</strong> và chưa hoàn tất thanh toán trực tuyến, khách hàng đã đăng nhập có thể chủ động gửi yêu cầu hủy đơn trực tiếp trong mục <Link href="/tai-khoan/don-hang" className="store-link">Đơn hàng của tôi</Link>. Số lượng sản phẩm giữ cho đơn sẽ được hoàn về tồn kho cửa hàng.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-store-ink">2. Yêu cầu đổi trả sau khi hoàn tất giao hàng</h2>
        <ul className="list-disc space-y-1.5 pl-5 text-store-muted">
          <li>Sau khi đơn hàng chuyển sang trạng thái <strong>Đã giao</strong>, khách hàng có thể mở đơn tương ứng và nhấn <strong>Yêu cầu đổi trả</strong> kèm mô tả lý do cụ thể.</li>
          <li>Nhân viên vận hành tiếp nhận, kiểm tra tình trạng sản phẩm và ghi nhận quyết định <strong>Duyệt đổi trả</strong> hoặc <strong>Từ chối</strong> kèm phản hồi rõ ràng trên hệ thống.</li>
          <li>Sản phẩm đổi trả cần giữ nguyên phụ kiện, hộp và tem/mã serial đi kèm (nếu có).</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-store-ink">3. Đối soát hoàn tiền</h2>
        <p className="text-store-muted">
          Đối với đơn hàng đã thanh toán thành công được duyệt đổi trả hoặc hủy hợp lệ, bộ phận vận hành thực hiện đối soát mã giao dịch hoàn tiền và cập nhật trạng thái <strong>Đã hoàn tiền</strong> minh bạch trên lịch sử đơn hàng.
        </p>
      </section>
    </PolicyPageShell>
  );
}
