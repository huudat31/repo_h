# Danh sách Lỗi Hồi Quy & Hạng Mục Bàn Giao Lại Cho Codex

Tài liệu này tổng hợp toàn bộ các lỗi **REGRESSION**, **PARTIALLY FIXED** và **BLOCKED** phát hiện trong đợt kiểm thử hồi quy độc lập ngày `2026-12-11` đối với bản sửa của Codex.

- **Phần A** liệt kê các lỗi còn mở thuộc tầng kiến trúc/routing, hạ tầng triển khai hoặc bảo mật dependency — **bàn giao lại cho Codex / DevOps xử lý**.
- **Phần B** ghi nhận các lỗi UI/UX phạm vi nhỏ QA đã phát hiện, trực tiếp khắc phục và chạy lại kiểm thử xác nhận đạt.

---

## Phần A — Hạng mục còn mở cần cấu hình hạ tầng / nâng cấp riêng

### 1. `REG-P0-001` — [PARTIALLY FIXED / BLOCKED trên Production đối với `BUG-001` & `BUG-002`] Môi trường Vercel Production chưa được cấu hình & xác minh
- **Phân loại**: `PARTIALLY FIXED` (Local Verified) / `BLOCKED` (Production) — Mức `P0`
- **Route**: `https://repo-h-wch3.vercel.app/`, `https://repo-h.vercel.app`, `https://repo-h-5wv1.vercel.app`
- **Bằng chứng read-only đo ngày `2026-12-11`**:
  - `GET https://repo-h-wch3.vercel.app/api/store/products` → `HTTP 404` (production vẫn đang chạy bản build trước sửa).
  - `GET https://repo-h.vercel.app/api/health` → timeout sau 8s (`curl exit 28`).
  - `GET https://repo-h-5wv1.vercel.app/api/health` → timeout sau 8s (`curl exit 28`).
- **Yêu cầu bàn giao**: Triển khai bản sửa lên **Vercel Preview / Staging** trước theo [`DEPLOYMENT_CHECKLIST.md`](./DEPLOYMENT_CHECKLIST.md), xác nhận `GET /api/health` (`200`), `GET /api/store/products` (`200`), áp `prisma migrate deploy` trên DB staging và chạy lại `npm --prefix frontend run test:e2e` với `E2E_BASE_URL` trỏ Preview trước khi promote lên Production.

---

### 2. `REG-SEC-001` — Lỗ hổng bảo mật dependency ở bản build production (`next@14.2.35` & `@nestjs/*` 10.x)
- **Phân loại**: `OPEN SECURITY BLOCKER` (P1)
- **Bằng chứng đo thực tế (`npm audit --omit=dev`)**:
  - `frontend/`: **2 lỗ hổng** (1 **Critical** trên `next@14.2.35` — gồm nhiều CVE DoS/SSRF/Cache Poisoning/Image Optimizer RCE do Next.js 14 đã hết vòng hỗ trợ LTS; 1 **High** trên `postcss`).
  - `backend/`: **14 lỗ hổng** (**10 High**, **4 Moderate** trên `@nestjs/core`, `@nestjs/platform-express`, `@nestjs/swagger`, `body-parser`, `multer`, `js-yaml`, `lodash`, `file-type`, `follow-redirects`, `undici`).
- **Phương án sửa đề xuất cho Codex**:
  - Tạo PR nâng cấp riêng: nâng Next.js lên nhánh LTS đang được hỗ trợ (rà soát breaking change async `params`/`searchParams` và React 19 nếu lên 15/16), đồng thời chạy `npm audit fix` cho nhóm non-breaking backend (`file-type`, `follow-redirects`, `undici`) và lên lộ trình nâng NestJS 11+.
  - Chạy lại toàn bộ `typecheck`, `lint`, unit test và 12/12 Playwright E2E sau nâng cấp.

---

### 3. `REG-MEDIA-001` — [PARTIALLY FIXED trên `BUG-008` + Mobile LCP] Thiếu asset 3D `.glb` thật theo từng SKU và 4 sản phẩm còn phụ thuộc Unsplash CDN ngoài
- **Phân loại**: `PARTIALLY FIXED` (P2)
- **Bằng chứng**:
  - Showroom 3D đã gắn nhãn trung thực *"Mô hình minh họa cho loại thiết bị"*, nhưng chưa có tệp `.glb` thật cho 6 sản phẩm trưng bày.
  - 4 sản phẩm trong `seed.ts` (Laptop ASUS ROG, TV Sony Bravia, Tủ lạnh Panasonic, Máy giặt Panasonic) vẫn dùng URL `images.unsplash.com`. Trong đợt kiểm thử hồi quy, kết nối tới Unsplash CDN từng bị trễ vượt 30s (gây timeout `networkidle` trên `/products`) và đẩy Lighthouse Mobile Slow 4G `/` lên `LCP = 2.524 ms` (vượt nhẹ ngưỡng mục tiêu `2.500 ms`).
- **Phương án sửa đề xuất cho Codex**:
  - Đưa 4 ảnh sản phẩm còn lại về ảnh nội bộ tối ưu trong `frontend/public/images/products/` (tương tự 7 ảnh đã thay) và cân nhắc thêm `fetchPriority="high"` cho ảnh Hero trên `/` để đưa Mobile LCP xuống `< 2.000 ms`.
  - Bổ sung asset `.glb` (nén Draco) vào `Product.model3dUrl` khi đội nội dung hoàn tất model 3D chính thức.

---

### 4. `REG-SANDBOX-001` — [BLOCKED] Chưa kiểm thử tích hợp thực tế MoMo / VNPAY / GHN / GHTK / SMTP / Redis đa instance
- **Phân loại**: `BLOCKED` (P1 — thiếu credential sandbox)
- **Mô tả**: Các luồng nội bộ (COD, chuyển khoản cấu hình QA, từ chối cổng chưa bật, rate limit in-memory 1 instance) đều đã pass. Tuy nhiên chưa thể xác minh callback IPN/Return thực tế, callback trùng lặp, timeout cổng thanh toán, tính phí vận chuyển GHN/GHTK thật và rate limit dùng chung Redis giữa nhiều instance.
- **Yêu cầu bàn giao**: Cấu hình credential sandbox trên môi trường staging và chạy bộ kiểm thử tích hợp end-to-end cho từng nhà cung cấp trước khi bật cổng thanh toán trực tuyến trên production.

---

## Phần B — Lỗi nhỏ UI/UX phát hiện trong quá trình QA và đã được sửa trực tiếp + xác minh lại

| Mã lỗi QA | Liên quan Bug cũ | Mô tả lỗi phát hiện khi hồi quy | File đã sửa | Trạng thái sau chạy lại test |
|---|---|---|---|---|
| **REG-UI-001** | `BUG-004` | Trang `/compare` vẫn hiện nhãn thông số không dấu (`thuong hieu`, `bang dieu khien`, `cong nghe chien`, `thoi gian bao hanh`). | `frontend/src/components/ProductSpecsTable.tsx`, `frontend/src/app/compare/page.tsx` | **VERIFIED FIXED** (ảnh `bug004_compare_offline.png` & build/lint pass) |
| **REG-UI-002** | `BUG-021` | `ProductCard` ẩn nút hành động với sản phẩm có biến thể (`hasVariants: true`, tạo khoảng trống lệch hàng) và trên `/yeu-thich` (`hasVariants: undefined`). | `frontend/src/components/ProductCard.tsx` | **VERIFIED FIXED** (`Chọn phiên bản` / `Xem chi tiết` thẳng hàng trên `after_products_1440x900.png`) |
| **REG-UI-003** | `BUG-021` | Component chết `AccessoryBundleCard.tsx` vẫn còn trong source dù không được import. | Xóa `frontend/src/components/product-detail/AccessoryBundleCard.tsx` | **VERIFIED FIXED** (build/typecheck/lint pass) |
| **REG-UI-004** | `BUG-016`, `BUG-023` | `/tai-khoan` sau đăng nhập render thêm thẻ `<header>` thứ 2; `/checkout/success` và `/tai-khoan/don-hang` bị mất hậu tố `| TechStore` trong `<title>`. | `frontend/src/app/tai-khoan/page.tsx`, `frontend/src/app/checkout/success/layout.tsx`, `frontend/src/app/tai-khoan/don-hang/layout.tsx` | **VERIFIED FIXED** (`authHeaderCount = 1`, 15/15 route có `| TechStore`) |
| **REG-UI-005** | `BUG-005` | Chiều cao canvas Showroom trên mobile `360×800` là `272px`, thấp hơn mốc tối thiểu `320px` trong Acceptance Criteria của `BUG-005`. | `frontend/src/components/3d/ModelViewport.tsx` | **VERIFIED FIXED** (mobile canvas ≥ `320px`, `0` overflow, `after_showroom_360x800.png`) |
| **REG-001** | `BUG-020` | `/products/[slug]` khi slug không tồn tại trả `HTTP 200 OK` (soft-404) cho cả trình duyệt và `Googlebot/2.1` do `products/loading.tsx` bọc route con `[slug]` trong Suspense. | Tách sang `frontend/src/app/products/(catalog)/{page,loading,ProductFilters}.tsx` & `frontend/src/app/products/[slug]/page.tsx` | **VERIFIED FIXED** (cả browser và `Googlebot/2.1` nhận đúng `HTTP 404` kèm UI tiếng Việt; `/products` trả `200`) |
