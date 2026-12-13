# Báo Cáo Kiểm Toán Toàn Diện & Nâng Cấp Hệ Thống Thương Mại Điện Tử Gia Dụng — TechStore

- **Repository**: `/home/huudat/repo_h` (nhánh `product/household-store`, nền commit `531ba60`)
- **Kiến trúc thực tế**: Next.js `14.2.35` (App Router) + NestJS `10` + Prisma `5.22.0` + PostgreSQL (Neon trên production) + JWT Bearer Auth (3 vai trò: `CUSTOMER`, `STAFF`, `ADMIN`).
- **Tuân thủ nguyên tắc an toàn**:
  - **Không sửa** `prisma/schema.prisma`, không chạy migration phá hủy, không reset hoặc sửa dữ liệu production.
  - **Không thay đổi breaking** các API contract hiện có (100% mở rộng dạng additive).
  - **Không tạo số liệu giả** (doanh thu, số lượng bán, đánh giá, tồn kho đều tính trực tiếp từ PostgreSQL).
  - **Không tự ý commit/push hay deploy** lên production khi chưa có xác nhận.

---

## 1. Bảng Kiểm Toán Hiện Trạng Toàn Hệ Thống (Sau Đợt Nâng Cấp Này)

Phân loại dựa hoàn toàn trên kiểm tra mã nguồn thực tế (`backend/prisma/schema.prisma`, `backend/src/modules/*`, `frontend/src/app/*`):

| Nhóm | Chức năng | Trạng thái hiện tại | Bằng chứng mã nguồn / Ghi chú thực tế |
|---|---|---|---|
| **Catalog & Dữ liệu** | Quy mô danh mục gia dụng (100 SP, 8 danh mục chính, 16 danh mục con, 12 thương hiệu) | **Đã hoàn thiện (Seed sẵn sàng)** | [household-catalog.data.ts](file:///home/huudat/repo_h/backend/prisma/household-catalog.data.ts) + [seed-household-catalog.ts](file:///home/huudat/repo_h/backend/prisma/seed-household-catalog.ts) (idempotent, chạy lại không trùng, không ghi đè). |
| **Catalog & Dữ liệu** | Danh mục sản phẩm đa cấp (`parentId` + cộng dồn số lượng) | **Đã hoàn thiện** | `Category.parentId` + recursive CTE trong [products.service.ts](file:///home/huudat/repo_h/backend/src/modules/products/products.service.ts) + roll-up count trong [categories.service.ts](file:///home/huudat/repo_h/backend/src/modules/categories/categories.service.ts) + dropdown phân cấp trong [ProductFilters.tsx](file:///home/huudat/repo_h/frontend/src/app/products/(catalog)/ProductFilters.tsx). |
| **Buyer — Khám phá** | Trang chủ thương mại (Hero, 8 danh mục có ảnh & số lượng thật, Bán chạy, Ưu đãi/Flash Sale, Sản phẩm mới) | **Đã hoàn thiện** | [page.tsx](file:///home/huudat/repo_h/frontend/src/app/page.tsx) gọi dữ liệu thực `GET /categories`, `sort=best_selling`, `onSale=true`, `sort=newest`. |
| **Buyer — Khám phá** | Tìm kiếm từ khóa, lọc đa chiều (danh mục, thương hiệu, giá, công suất, sao, Inverter, đang ưu đãi) | **Đã hoàn thiện** | [products.controller.ts](file:///home/huudat/repo_h/backend/src/modules/products/products.controller.ts) + [products/(catalog)/page.tsx](file:///home/huudat/repo_h/frontend/src/app/products/(catalog)/page.tsx) kèm Active Filter Chips. |
| **Buyer — Khám phá** | Sắp xếp theo Mới nhất, **Bán chạy nhất**, Giá tăng/giảm, Đánh giá cao nhất | **Đã hoàn thiện** | `sort=best_selling` tính từ tổng `OrderItem.quantity` của đơn không bị hủy trong PostgreSQL. |
| **Buyer — Khám phá** | Trang chi tiết sản phẩm (nhiều góc ảnh, SKU, biến thể, số lượng tồn cụ thể, hướng dẫn sử dụng, thông số, bảo hành, phụ kiện mua kèm, **sản phẩm liên quan**) | **Đã hoàn thiện** | [products/[slug]/page.tsx](file:///home/huudat/repo_h/frontend/src/app/products/[slug]/page.tsx) + [DetailActions.tsx](file:///home/huudat/repo_h/frontend/src/app/products/[slug]/DetailActions.tsx) + `relatedProducts` trong `ProductsService.findBySlug`. |
| **Buyer — Mua sắm** | Giỏ hàng (kiểm tồn kho/giá), Sổ địa chỉ CRUD, Tính phí ship & Quote, Mã giảm giá, Thanh toán COD (idempotency) | **Đã hoàn thiện** | `orders/quote`, `orders` (Serializable + idempotencyKey), `auth/addresses`, `vouchers/apply`, `addons`. |
| **Buyer — Mua sắm** | Thanh toán trực tuyến (VNPAY, MoMo, Chuyển khoản) | **Đã có nhưng chưa cấu hình credential** | [payments.service.ts](file:///home/huudat/repo_h/backend/src/modules/payments/payments.service.ts) đã có IPN/Return; hệ thống chủ động khóa các kênh chưa khai báo biến môi trường để không giả lập thanh toán. |
| **Buyer — Hậu mãi** | Theo dõi đơn hàng, Lịch sử đơn hàng, Hủy đơn, Đổi trả & Hoàn kho, Đánh giá, Yêu thích, So sánh, Bảo hành điện tử | **Đã hoàn thiện** | `/tra-cuu-don-hang`, `/tai-khoan/don-hang`, `/tra-cuu-bao-hanh`, `/yeu-thich`, `/compare`, `POST /orders/:id/cancel`, `POST /orders/:id/return`. |
| **Buyer — Tài khoản** | Đăng ký, Đăng nhập, Đổi mật khẩu (thu hồi phiên cũ qua `tokenVersion`) | **Đã hoàn thiện** | [auth.controller.ts](file:///home/huudat/repo_h/backend/src/modules/auth/auth.controller.ts). |
| **Buyer — Tài khoản** | **Quên mật khẩu / Đặt lại mật khẩu qua Email** | **Chưa có (cần thêm bảng Schema)** | Cần model `PasswordResetToken` + cấu hình SMTP (xem Mục 4 — Đề xuất Migration). |
| **Buyer — Thông báo** | Email xác nhận đơn & trạng thái đơn hàng | **Đã có nhưng chưa cấu hình SMTP** | [mail.service.ts](file:///home/huudat/repo_h/backend/src/modules/notifications/mail.service.ts) hoạt động khi có `SMTP_*`; chưa có thông báo trong ứng dụng (in-app notifications). |
| **Tin cậy & Chính sách** | Các trang Giới thiệu & Chính sách (Giao hàng, Đổi trả, Bảo hành, Bảo mật) + Sitemap | **Đã hoàn thiện** | `/gioi-thieu`, `/chinh-sach/giao-hang`, `/chinh-sach/doi-tra`, `/chinh-sach/bao-hanh`, `/chinh-sach/bao-mat` + [Footer.tsx](file:///home/huudat/repo_h/frontend/src/components/Footer.tsx) + [sitemap.ts](file:///home/huudat/repo_h/frontend/src/app/sitemap.ts). |
| **Admin & Staff** | Tổng quan KPI, Quản lý Đơn hàng, Sản phẩm & Kho (nhập/kiểm kê + lịch sử kho), Hỗ trợ KH (bảo hành & đánh giá), Báo cáo doanh thu/công nợ/bán chạy, Danh mục & Khuyến mãi (Voucher/Flash Sale) | **Đã hoàn thiện** | [OperationsController](file:///home/huudat/repo_h/backend/src/modules/operations/operations.controller.ts) + [OperationsPortal.tsx](file:///home/huudat/repo_h/frontend/src/app/portal/OperationsPortal.tsx) tính toán 100% từ PostgreSQL, phân quyền chặt `StaffGuard` + `requireAdmin`. |
| **Admin — Khách hàng** | Lọc tài khoản theo vai trò, thống kê số đơn & tổng chi tiêu, xem **Lịch sử mua hàng của từng khách hàng** | **Đã hoàn thiện** | `GET /operations/users?role=CUSTOMER` (tổng hợp `orderCount`, `totalSpent`) + `GET /operations/users/:id/orders` + UI drill-down trong tab `Tài khoản`. |
| **Admin — Mở rộng** | **Nhà cung cấp (Suppliers)**, **Nhật ký hoạt động tổng (Audit Log)**, **Cài đặt cửa hàng (Store Settings)** | **Chưa có (cần thêm bảng Schema)** | Chưa có model tương ứng trong `schema.prisma`; trình bày phương án schema & migration ở Mục 4 trước khi triển khai. |
| **Lỗi nghiêm trọng** | Các lỗi đang hoạt động sai / crash | **0 lỗi mở** | Đã kiểm chứng 0 lỗi trên lint, typecheck, 22 unit tests, 11/11 Playwright E2E, và Lighthouse. |

---

## 2. Mở Rộng Dữ Liệu Gia Dụng (100 Sản Phẩm × 8 Danh Mục Chính)

### 2.1. Quy mô & phân bổ dữ liệu đã xây dựng
- **100 sản phẩm gia dụng tiếng Việt tự nhiên**, mỗi sản phẩm có SKU riêng (`GD-NB-001` → `GD-PN-010`), mô tả ngắn & chi tiết, giá bán hợp lý theo thị trường Việt Nam (`129.000 ₫` → `9.490.000 ₫`), tồn kho thực tế, thời hạn bảo hành (`6 / 12 / 24 tháng`), thông số kỹ thuật chuẩn (chất liệu, kích thước, dung tích/công suất, xuất xứ, hướng dẫn sử dụng & bảo quản), **2 ảnh/sản phẩm (`200` slot ảnh)**, biến thể kích thước/màu sắc ở các mã chủ lực, `8` chương trình Flash Sale và `2` mã giảm giá gia dụng (`GIADUNG10`, `FREESHIP30`).
- **8 danh mục gia dụng chính** (+ **16 danh mục con** thể hiện cấu trúc đa cấp):

| # | Danh mục chính | Slug | Số SP | Danh mục con |
|---|---|---|---:|---|
| 1 | Đồ dùng nhà bếp | `do-dung-nha-bep` | 15 | Nồi & Chảo nấu ăn; Dao, Thớt & Bảo quản bếp |
| 2 | Điện gia dụng | `dien-gia-dung` | 15 | Nồi điện & Bếp nấu; Máy xay, Ép & Pha chế |
| 3 | Vệ sinh nhà cửa | `ve-sinh-nha-cua` | 12 | Máy hút bụi & Lọc khí; Dụng cụ lau dọn & Thùng rác |
| 4 | Đồ phòng tắm | `do-phong-tam` | 12 | Phụ kiện, Kệ & Gương phòng tắm; Khăn tắm & Thảm chống trượt |
| 5 | Lưu trữ, sắp xếp | `luu-tru-sap-xep` | 12 | Giỏ & Hộp lưu trữ; Kệ bếp & Giá treo đồ |
| 6 | Trang trí nhà cửa | `trang-tri-nha-cua` | 12 | Đèn bàn & Đồng hồ; Bình hoa, Gương & Thảm trang trí |
| 7 | Đồ dùng bàn ăn | `do-dung-ban-an` | 12 | Chén đĩa & Tô gốm sứ; Ly thủy tinh, Bộ trà & Dao nĩa |
| 8 | Đồ dùng phòng ngủ | `do-dung-phong-ngu` | 10 | Chăn ga, Gối & Bảo vệ nệm; Nến thơm & Thư giãn phòng ngủ |
| | **Tổng cộng** | | **100** | **16 danh mục con · 12 thương hiệu gia dụng** |

### 2.2. Nguồn hình ảnh & kiểm duyệt chất lượng
- **39 file ảnh sản phẩm cục bộ** trong `frontend/public/images/products/` (tổng dung lượng chỉ **2.1 MB**, đã tối ưu progressive JPEG `24–98 KB/ảnh`):
  - `23` ảnh studio tạo riêng cho TechStore (đồng bộ nền trắng kem `#F6F7F4`, không dính bản quyền).
  - `16` ảnh CC0 / Public Domain lấy qua Openverse API (`StockSnap` / `Rawpixel` / `Flickr CC0`) — **tất cả đã được kiểm tra trực quan từng ảnh** và loại bỏ mọi ảnh sai ngữ cảnh trước khi đưa vào catalog.
- Toàn bộ 200 đường dẫn ảnh trong seed đã được script tự động xác minh tồn tại 100% trên ổ đĩa và tải thành công không có broken image trong Chromium.

### 2.3. Bằng chứng tính Idempotent & An toàn của Seed Script
Kiểm thử thực tế trên PostgreSQL 16 cục bộ (sau khi chạy `prisma:seed` tạo 11 SP gốc):
- **Lần chạy 1 (`SEED_HOUSEHOLD_CATALOG=1 npm run prisma:seed`)**: `100 new products added (100 catalog items ensured), 8 flash sales activated.` (Tổng trong DB: **111 sản phẩm** — toàn bộ 11 SP cũ được giữ nguyên, không xóa/ghi đè).
- **Lần chạy 2 (`npm run prisma:seed:household`)**: `0 new products added (100 catalog items ensured), 0 flash sales activated.`
- Cơ chế bảo vệ production: `seed-household-catalog.ts` từ chối chạy khi `NODE_ENV=production` nếu không truyền tường minh `ALLOW_HOUSEHOLD_SEED=1`; `seed.ts` chỉ gọi mở rộng 100 SP khi có `SEED_HOUSEHOLD_CATALOG=1`.

---

## 3. Danh Sách File Thay Đổi Trong Đợt Nâng Cấp Thương Mại

- **Backend (100% additive, không sửa schema)**:
  - Mới: [household-catalog.data.ts](file:///home/huudat/repo_h/backend/prisma/household-catalog.data.ts), [seed-household-catalog.ts](file:///home/huudat/repo_h/backend/prisma/seed-household-catalog.ts)
  - Sửa: [backend/package.json](file:///home/huudat/repo_h/backend/package.json), [seed.ts](file:///home/huudat/repo_h/backend/prisma/seed.ts), [products.dto.ts](file:///home/huudat/repo_h/backend/src/modules/products/products.dto.ts), [products.service.ts](file:///home/huudat/repo_h/backend/src/modules/products/products.service.ts), [categories.service.ts](file:///home/huudat/repo_h/backend/src/modules/categories/categories.service.ts), [operations.dto.ts](file:///home/huudat/repo_h/backend/src/modules/operations/operations.dto.ts), [operations.controller.ts](file:///home/huudat/repo_h/backend/src/modules/operations/operations.controller.ts), [operations.service.ts](file:///home/huudat/repo_h/backend/src/modules/operations/operations.service.ts), [core.test.cjs](file:///home/huudat/repo_h/backend/tests/core.test.cjs)
- **Frontend**:
  - Mới: [PolicyPageShell.tsx](file:///home/huudat/repo_h/frontend/src/components/PolicyPageShell.tsx), [gioi-thieu/page.tsx](file:///home/huudat/repo_h/frontend/src/app/gioi-thieu/page.tsx), [chinh-sach/giao-hang/page.tsx](file:///home/huudat/repo_h/frontend/src/app/chinh-sach/giao-hang/page.tsx), [chinh-sach/doi-tra/page.tsx](file:///home/huudat/repo_h/frontend/src/app/chinh-sach/doi-tra/page.tsx), [chinh-sach/bao-hanh/page.tsx](file:///home/huudat/repo_h/frontend/src/app/chinh-sach/bao-hanh/page.tsx), [chinh-sach/bao-mat/page.tsx](file:///home/huudat/repo_h/frontend/src/app/chinh-sach/bao-mat/page.tsx), + `32` ảnh sản phẩm mới trong `frontend/public/images/products/`
  - Sửa: [page.tsx](file:///home/huudat/repo_h/frontend/src/app/page.tsx), [products/(catalog)/page.tsx](file:///home/huudat/repo_h/frontend/src/app/products/(catalog)/page.tsx), [ProductFilters.tsx](file:///home/huudat/repo_h/frontend/src/app/products/(catalog)/ProductFilters.tsx), [products/[slug]/page.tsx](file:///home/huudat/repo_h/frontend/src/app/products/[slug]/page.tsx), [DetailActions.tsx](file:///home/huudat/repo_h/frontend/src/app/products/[slug]/DetailActions.tsx), [ProductSpecsTable.tsx](file:///home/huudat/repo_h/frontend/src/components/ProductSpecsTable.tsx), [Navbar.tsx](file:///home/huudat/repo_h/frontend/src/components/Navbar.tsx), [Footer.tsx](file:///home/huudat/repo_h/frontend/src/components/Footer.tsx), [sitemap.ts](file:///home/huudat/repo_h/frontend/src/app/sitemap.ts), [OperationsPortal.tsx](file:///home/huudat/repo_h/frontend/src/app/portal/OperationsPortal.tsx)

---

## 4. Đề Xuất Kiến Trúc Schema & Kế Hoạch Migration Cho Các Module Còn Thiếu (Chờ Duyệt Trước Khi Thực Hiện)

Tuân thủ Nguyên tắc 7, các chức năng sau đòi hỏi bổ sung bảng vào PostgreSQL nên **chưa tự ý sửa `prisma/schema.prisma`**. Khi bạn phê duyệt, toàn bộ migration đều ở dạng **additive (chỉ `CREATE TABLE` / `ADD COLUMN NULL`) — không mất dữ liệu cũ**:

### 4.1. Quên mật khẩu (`PasswordResetToken`)
- **Schema đề xuất**:
  ```prisma
  model PasswordResetToken {
    id        String    @id @default(uuid())
    userId    String
    user      User      @relation(fields: [userId], references: [id], onDelete: Cascade)
    tokenHash String    @unique // SHA-256 của token gửi qua email
    expiresAt DateTime
    usedAt    DateTime?
    createdAt DateTime  @default(now())
    @@index([userId, expiresAt])
    @@map("password_reset_tokens")
  }
  ```
- **API & bảo mật**: `POST /auth/forgot-password` (luôn trả 200 chung chung tránh lộ email tồn tại, rate-limit theo IP & email) + `POST /auth/reset-password` (tăng `user.tokenVersion` để thu hồi mọi JWT cũ).
- **Phụ thuộc**: Cần cấu hình `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, `NEXT_PUBLIC_SITE_URL`.

### 4.2. Quản lý Nhà cung cấp (`Supplier`)
- **Schema đề xuất**:
  ```prisma
  model Supplier {
    id          String          @id @default(uuid())
    code        String          @unique
    name        String
    contactName String?
    phone       String?
    email       String?
    address     String?
    isActive    Boolean         @default(true)
    createdAt   DateTime        @default(now())
    updatedAt   DateTime        @updatedAt
    movements   StockMovement[]
    @@map("suppliers")
  }
  // Thêm cột nullable trên StockMovement: supplierId String?, unitCost Float?
  ```
- **Tác động**: Mở rộng tab Kho & thêm tab Nhà cung cấp cho Admin để theo dõi phiếu nhập hàng theo nguồn hàng và tính biên lợi nhuận thực tế (COGS) trên báo cáo.

### 4.3. Nhật ký hoạt động tổng (`AdminAuditLog`)
- **Schema đề xuất**:
  ```prisma
  model AdminAuditLog {
    id         String   @id @default(uuid())
    actorId    String?
    actorEmail String?
    action     String   // ORDER_STATUS_UPDATE, USER_ROLE_CHANGE, INVENTORY_ADJUST, VOUCHER_UPDATE...
    entityType String
    entityId   String
    metadata   Json?
    ipAddress  String?
    createdAt  DateTime @default(now())
    @@index([entityType, entityId])
    @@index([createdAt])
    @@map("admin_audit_logs")
  }
  ```
- **Tác động**: Ghi vết toàn bộ thao tác vận hành quan trọng của Admin/Staff, phục vụ kiểm tra nội bộ và đối soát.

### 4.4. Cài đặt cửa hàng (`StoreSetting`)
- **Schema đề xuất**: `StoreSetting { key String @id, value Json, updatedAt DateTime, updatedBy String? }` lưu tên doanh nghiệp, hotline/email liên hệ chính thức, phí giao hàng mặc định, ngưỡng miễn phí ship để Admin tự cập nhật trên UI thay vì sửa code.

---

## 5. Đối Chiếu Ảnh Before / After

| Khu vực | Trước (11 sản phẩm demo) | Sau (111 sản phẩm thương mại + 8 danh mục + Chính sách + Customer History) |
|---|---|---|
| Trang chủ (1440×900) | [before_home_1440x900.png](file:///home/huudat/repo_h/docs/audit/screenshots_redesign_before/before_home_1440x900.png) | [home_commercial_1440x900.png](file:///home/huudat/repo_h/docs/audit/screenshots_commercial_after/home_commercial_1440x900.png) |
| Trang chủ Mobile (390×844) | [before_home_390x844.png](file:///home/huudat/repo_h/docs/audit/screenshots_redesign_before/before_home_390x844.png) | [home_commercial_390x844.png](file:///home/huudat/repo_h/docs/audit/screenshots_commercial_after/home_commercial_390x844.png) |
| Danh mục sản phẩm (1440×900) | [before_products_1440x900.png](file:///home/huudat/repo_h/docs/audit/screenshots_redesign_before/before_products_1440x900.png) | [products_111_1440x900.png](file:///home/huudat/repo_h/docs/audit/screenshots_commercial_after/products_111_1440x900.png) |
| Chi tiết sản phẩm (PDP + Liên quan + HDSD) | [before_pdp_1440x900.png](file:///home/huudat/repo_h/docs/audit/screenshots_redesign_before/before_pdp_1440x900.png) | [pdp_pot_1440x900.png](file:///home/huudat/repo_h/docs/audit/screenshots_commercial_after/pdp_pot_1440x900.png) |
| Trang chính sách giao hàng | *(chưa tồn tại)* | [policy_shipping_1440x900.png](file:///home/huudat/repo_h/docs/audit/screenshots_commercial_after/policy_shipping_1440x900.png) |
| Admin — Tài khoản & Lịch sử mua hàng KH | *(chưa có lịch sử mua hàng)* | [admin_customers_1440x900.png](file:///home/huudat/repo_h/docs/audit/screenshots_commercial_after/admin_customers_1440x900.png) |

---

## 6. Kết Quả Kiểm Thử Thực Tế (Trên Dữ Liệu Đầy Đủ 111 Sản Phẩm)

| Hạng mục | Kết quả | Chi tiết |
|---|---|---|
| Backend Typecheck & Unit Tests & Build | **PASS** | `tsc --noEmit` 0 lỗi · `11/11` tests pass (bao gồm validation `best_selling` & `onSale`) · `nest build` OK |
| Frontend ESLint & Typecheck & Unit Tests & Build | **PASS** | `next lint` 0 lỗi/cảnh báo · `11/11` tests pass · `next build` 24/24 routes · `tsc --noEmit` 0 lỗi |
| Seed Idempotency (100 SP gia dụng) | **PASS** | Run 1: `+100 SP, +8 Flash Sale` · Run 2: `+0 SP, +0 Flash Sale` |
| Official Playwright E2E Suite | **PASS (11/11)** | 6 viewport (`360px`→`1920px`), 0 overflow, WebGL fallback, redirect, `noindex`, checkout COD idempotency + hủy đơn trên nồi inox mới, chặn Buyer vào route Staff |
| Commercial E2E Verification | **PASS (0 errors)** | Xác minh 111 SP (6 trang), 8 danh mục cộng dồn (`15/15/12/12/12/12/12/10`), Flash Sale `389.000 ₫`, tồn kho cụ thể, HDSD, 4 SP liên quan, 5 trang chính sách, Admin lọc `Khách hàng` & mở `Lịch sử đơn hàng` |
| Lighthouse `/` | **100 / 100 / 100** | Performance **100**, Accessibility **100**, Best Practices **100**, LCP `912 ms`, CLS `0` |
| Lighthouse `/products` | **98 / 100 / 100** | Performance **98**, Accessibility **100**, Best Practices **100**, LCP `2.39 s`, CLS `0` |
| Lighthouse `/products/noi-inox-304-elmich-trimax-24cm` | **99 / 100 / 100** | Performance **99**, Accessibility **100**, Best Practices **100**, LCP `2.12 s`, CLS `0` |
| Lighthouse `/chinh-sach/giao-hang` | **100 / 100 / 100** | Performance **100**, Accessibility **100**, Best Practices **100**, LCP `760 ms`, CLS `0` |

---

## 7. Hướng Dẫn Bật Dữ Liệu 100 Sản Phẩm Cho Môi Trường Demo & Bước Tiếp Theo

1. **Trên môi trường Local / Development**:
   ```bash
   cd /home/huudat/repo_h/backend
   npm run prisma:seed
   npm run prisma:seed:household
   ```
2. **Nếu muốn môi trường Demo Vercel (`repo-h` + `repo-h-wch3`) tự nạp thêm 100 sản phẩm gia dụng (không xóa dữ liệu hiện có)**:
   - Thêm biến môi trường `SEED_HOUSEHOLD_CATALOG=1` trên project Backend `repo-h` (Vercel → Settings → Environment Variables).
   - Sau khi bạn xác nhận commit & push lên nhánh `main`, cả `repo-h` (backend) và `repo-h-wch3` (frontend) sẽ tự build: backend giữ nguyên dữ liệu cũ và chỉ chèn bổ sung 100 sản phẩm gia dụng + 8 danh mục + 16 danh mục con + 8 Flash Sale; frontend sẽ hiển thị đầy đủ giao diện thương mại mới cùng 39 ảnh sản phẩm cục bộ.
3. **Các bước đề xuất tiếp theo (nếu bạn muốn làm tiếp)**:
   - Duyệt đề xuất Schema & Migration ở Mục 4 để triển khai 4 module: **Quên mật khẩu**, **Nhà cung cấp**, **Nhật ký hoạt động (Audit Log)** và **Cài đặt cửa hàng**.
   - Cấu hình SMTP thật (`SMTP_HOST/USER/PASS`) để kích hoạt email xác nhận đơn hàng & đặt lại mật khẩu, và cấu hình thông tin ngân hàng / VNPAY / MoMo sandbox nếu muốn kiểm thử thanh toán trực tuyến.
   - *(Lưu ý kỹ thuật)*: Hai đường dẫn `repo-h-wch3.vercel.app` và `repo-h-wch3-iitm77rjt-...vercel.app` bị lỗi DNS ở môi trường ChatGPT của bạn là do hộp cát (sandbox) của ChatGPT chặn truy cập mạng ra domain ngoài — trước đó từ môi trường có internet thực tế, `https://repo-h-wch3.vercel.app/` đã phản hồi HTTP 200 bình thường (còn link preview có Vercel Authentication chặn 302).
