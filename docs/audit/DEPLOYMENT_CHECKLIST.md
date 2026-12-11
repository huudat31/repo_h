# Checklist triển khai TechStore (Staging → Production)

Mã nguồn đã được kiểm chứng đầy đủ trên stack QA cục bộ (PostgreSQL 16 + NestJS prod + Next.js prod + Chrome 6 viewport + 12/12 Playwright E2E + Lighthouse). Thực hiện theo đúng thứ tự dưới đây để xác nhận trên **staging/Preview** trước khi mở phát hành lên **production**.

## 1. Cấu hình hai project Vercel và PostgreSQL

- [ ] **Project Backend Vercel**: Root Directory = `backend/`, Node.js `24.x`, preset NestJS (hoặc lệnh chạy `npm run start:prod` sau `npm run build`). Kiểm tra `DATABASE_URL` (có TLS/pooler phù hợp), `JWT_SECRET` (ngẫu nhiên ≥ 32 ký tự), `CORS_ORIGINS` (origin frontend) và `NEXT_PUBLIC_APP_URL` nếu bật VNPAY.
- [ ] **Project Frontend Vercel**: Root Directory = `frontend/`, Node.js `24.x`, preset Next.js. Đặt `API_BASE_URL` = `https://<backend-domain>/api` và `SITE_URL` = `https://<frontend-domain>` cho đúng từng môi trường (Preview riêng, Production riêng).
- [ ] **Dịch vụ tùy chọn** (khi cần kích hoạt): Cấu hình `REDIS_URL` để đồng bộ rate limit giữa nhiều instance; cấu hình `SMTP_*`, thông số sandbox `MOMO_*`, `VNPAY_*`, `BANK_TRANSFER_*`, `GHN_*`, `GHTK_*` theo [`.env.example`](../../.env.example). Không ghi secret vào repository.

## 2. Migration & dữ liệu trên PostgreSQL staging

- [ ] Sao lưu database hiện có trước khi áp migration.
- [ ] Từ thư mục `backend/`, kiểm tra trạng thái và áp migration không phá hủy dữ liệu:
  ```bash
  npx prisma migrate status
  npx prisma migrate deploy
  ```
  *(Migration mới `20261211000000_catalog_model_and_warranty_snapshot` chỉ bổ sung 2 cột nullable `Product.model3dUrl` và `OrderItem.warrantyMonths`.)*
- [ ] Trên database staging (không chạy trên DB production có dữ liệu thật nếu chưa duyệt), chạy `npm run prisma:seed` kèm `DEMO_ADMIN_PASSWORD`, `DEMO_STAFF_PASSWORD`, `DEMO_BUYER_PASSWORD` (tối thiểu 12 ký tự mỗi tài khoản). Seed đã hỗ trợ tự nâng cấp an toàn các URL ảnh stock lỗi/lệch cũ sang `/images/products/*.jpg` mà không ghi đè ảnh do nhân viên tải lên.

## 3. Xác nhận Smoke Test & E2E trên Preview/Staging

- [ ] Xác nhận `GET https://<backend-staging>/api/health` trả `200 {"status":"ok","database":"up"}`.
- [ ] Xác nhận `GET https://<frontend-preview>/api/store/products` và `/api/store/products/facets` trả `200` với đầy đủ danh mục, thương hiệu và sản phẩm.
- [ ] Mở trình duyệt kiểm tra `/`, `/products`, `/products/[slug]`, `/showroom`, `/tai-khoan`, `/portal`, `/admin` trên Preview: 0 lỗi console, 0 ảnh vỡ, không có request trỏ về `localhost`.
- [ ] Chạy bộ E2E chính thức vào Preview (chỉ bật `E2E_ALLOW_WRITES=1` khi trỏ DB thử):
  ```bash
  E2E_BASE_URL="https://<frontend-preview>" \
  E2E_ALLOW_WRITES=1 \
  E2E_TEST_ORDER_PRODUCT="noi-chien-khong-dau-philips-xxl-7-2l" \
  E2E_TEST_BUYER_EMAIL="buyer@techstore.vn" \
  E2E_TEST_BUYER_PASSWORD="<staging-buyer-password>" \
  npm --prefix frontend run test:e2e
  ```

## 4. Phê duyệt đưa lên Production

- [ ] Xác nhận đã đánh giá kế hoạch vá lỗ hổng dependency major (`next@14.2.35`, `@nestjs/*` 10.x) trong [REMAINING_ISSUES.md](./REMAINING_ISSUES.md).
- [ ] Đảm bảo có bản backup PostgreSQL production và đường dẫn rollback deployment Vercel trước khi merge/promote.
- [ ] Sau khi promote production, chạy lại smoke test chỉ đọc (`GET /api/health`, `/`, `/products`, `/showroom`, không bật `E2E_ALLOW_WRITES=1`) để xác nhận toàn bộ hệ thống hoạt động ổn định.
