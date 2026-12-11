# TechStore Gia dụng

Website bán đồ gia dụng cho khách mua hàng, nhân viên vận hành và quản trị viên. Frontend dùng Next.js 14, React 18, TypeScript và Tailwind CSS. API dùng NestJS 10, PostgreSQL và Prisma.

## Chạy thử

Sao chép `.env.example` thành `.env` tại thư mục gốc. Tạo giá trị mới cho `POSTGRES_PASSWORD` và `JWT_SECRET` bằng `openssl rand -hex 32` cho mỗi biến. Đặt ba mật khẩu riêng cho dữ liệu demo nếu cần tạo đủ tài khoản. Dùng cơ sở dữ liệu thử khi chạy seed.

```bash
docker compose up -d postgres redis elasticsearch
docker compose build backend frontend
docker compose run --rm backend npx prisma migrate deploy
docker compose run --rm backend npm run prisma:seed
docker compose up -d backend frontend
```

Website chạy ở `http://localhost:3000`. API ở `http://localhost:5000/api`. Trên container, đặt `ENABLE_API_DOCS=true` để xem Swagger ở `/api/docs`.

Compose tạo URL kết nối từ thông tin PostgreSQL. Nếu tên người dùng hoặc mật khẩu chứa ký tự cần mã hóa trong URL, điền `COMPOSE_DATABASE_URL` với thông tin đã mã hóa và hostname `postgres`. Với volume PostgreSQL đã có dữ liệu, hãy đổi mật khẩu trên tài khoản database rồi cập nhật cấu hình ứng dụng. Biến `POSTGRES_PASSWORD` được dùng khi PostgreSQL khởi tạo volume mới.

Để chạy bằng Node, cài dependencies riêng trong `backend/` và `frontend/`. Điền `JWT_SECRET` và chuỗi kết nối `DATABASE_URL` thực tế trong `backend/.env`, rồi chạy `npx prisma generate`, `npx prisma migrate deploy`, `npm run prisma:seed` và `npm run start:dev` trong `backend/`. Chạy `npm run dev` trong `frontend/`.

Với cơ sở dữ liệu đã tạo bảng bằng `db push` trước đây, đối chiếu schema với migration `20261106000000_baseline`. Nếu trùng khớp, đánh dấu migration đó đã áp dụng bằng `npx prisma migrate resolve --applied 20261106000000_baseline` trước khi chạy các migration mới. Kiểm tra trên bản sao cơ sở dữ liệu trước khi áp dụng cho môi trường đang phục vụ.

## Dữ liệu và luồng kiểm thử

| Vai trò | Tài khoản demo | Điểm vào |
|---|---|---|
| Buyer | `buyer@techstore.vn` | `/tai-khoan`, `/products`, `/checkout` |
| Staff | `staff@techstore.vn` | `/portal` |
| Admin | `admin@techstore.vn` | `/admin` |

Seed sử dụng `DEMO_BUYER_PASSWORD`, `DEMO_STAFF_PASSWORD` và `DEMO_ADMIN_PASSWORD` cho các tài khoản tương ứng. Khi có Buyer, seed thêm hai đơn COD đã giao với trạng thái thu tiền khác nhau để đối chiếu báo cáo.

1. Buyer lọc sản phẩm, chọn biến thể, lưu yêu thích, so sánh và đặt đơn COD. Thử gửi lại yêu cầu checkout và kiểm tra chỉ có một đơn.
2. Staff tiếp nhận, đóng gói, giao đơn, xác nhận đã thu tiền và kiểm tra tồn theo SKU. Buyer tải lại tiến độ, gửi đánh giá hoặc yêu cầu bảo hành. Staff phản hồi trong phần hỗ trợ.
3. Admin đối chiếu doanh thu, doanh số theo SKU, công nợ và biểu đồ theo kỳ. Tạo danh mục, coupon hoặc Flash sale rồi kiểm tra giá trên sản phẩm và ở checkout.
4. Thử coupon hết hạn, hai người cùng mua SKU cuối cùng, hủy đơn trước giao, đổi trả sau giao và tài khoản Buyer truy cập API Staff. Báo cáo ghi nhận đơn đã giao, trừ hàng trả đã duyệt và cho thấy số tiền còn phải thu đã đối soát. Bản này xử lý yêu cầu trả toàn đơn.

## Cấu hình triển khai

- Preview cần một PostgreSQL riêng và API NestJS có HTTPS. Đặt `API_BASE_URL` ở phía server frontend trỏ tới URL NestJS. Trình duyệt sử dụng đường dẫn cùng origin `/api/store/*`. Cài `CORS_ORIGINS` cho các client gọi trực tiếp API. Dùng mã nguồn và migration từ cùng một bản phát hành.
- COD do Staff xác nhận. Chuyển khoản dùng `BANK_TRANSFER_BANK_NAME`, `BANK_TRANSFER_ACCOUNT_NUMBER` và `BANK_TRANSFER_ACCOUNT_NAME` để hiển thị thông tin đối soát.
- MoMo sandbox cần thông tin tích hợp từ MoMo, URL HTTPS công khai cho `MOMO_IPN_URL` và `MOMO_REDIRECT_URL` trỏ về trang xác nhận trên frontend. Kiểm thử giao dịch thành công, thất bại và callback lặp bằng tài khoản thử trước khi demo.

Xem [checklist triển khai và kiểm thử](docs/audit/DEPLOYMENT_CHECKLIST.md).
