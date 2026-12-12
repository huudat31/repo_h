# Báo Cáo Redesign & Refactor Giao Diện — TechStore Household E-Commerce

- **Repository**: `/home/huudat/repo_h` (nhánh `product/household-store`, nền commit `fd7d979`)
- **Production URL đã đối chiếu**: `https://repo-h-wch3.vercel.app/` (HTTP 200, kết nối backend `https://repo-h.vercel.app/api` + PostgreSQL trên Neon)
- **Preview URL**: `https://repo-h-wch3-iitm77rjt-phanhuudat310708-7512s-projects.vercel.app/` (HTTP 302 — được bảo vệ bởi Vercel Deployment Protection, không can thiệp/vượt qua bảo mật)
- **Phạm vi thay đổi**: 100% ở tầng frontend (`38` file chỉnh sửa + `4` component UI nguyên tử mới trong `frontend/src/components/ui/`). **Không thay đổi** Prisma schema, migration, backend API contract, authentication, RBAC hay dữ liệu production.

---

## 1. Báo cáo Audit trước khi sửa

### 1.1. Kiến trúc & trạng thái thực tế ghi nhận lúc Audit
- **Frontend**: Next.js `14.2.35` (App Router), React `18`, Tailwind CSS `3.4`, Lucide React, Three.js / React Three Fiber / Drei (Showroom 3D).
- **Backend**: NestJS + Prisma `5.22.0` + PostgreSQL (Neon trên production), JWT Bearer auth, phân quyền 3 vai trò `CUSTOMER`, `STAFF`, `ADMIN`.
- **Trạng thái kết nối live trước khi sửa**: `https://repo-h.vercel.app/api/health` trả `200 {"status":"ok","database":"up"}`, `https://repo-h-wch3.vercel.app/api/store/products` trả `200` với 11 sản phẩm thật, 6 danh mục và 7 thương hiệu.

### 1.2. Các vấn đề UI/UX & Accessibility phát hiện trước khi sửa (P0–P3)

| Mức độ | Khu vực / File | Vấn đề quan sát được (kèm bằng chứng) |
|---|---|---|
| **P1** | `frontend/src/app/layout.tsx`, `globals.css` | Thiếu font tiếng Việt chuyên dụng (`system-ui` mặc định), chưa có hệ thống Design Tokens nhất quán; pha trộn giữa `blue-700`/`slate-*` mặc định kiểu template và biến `--store-*`. |
| **P1** | `frontend/src/app/portal/portal.module.css`, `OperationsPortal.tsx` | Giao diện Admin/Staff tách rời bản sắc với Buyer (sidebar navy `#0f172a` + accent xanh dương `#1e40af`); thiếu nút thu gọn sidebar desktop và thiếu drawer mobile (trên `<= 760px` toàn bộ 7 nút tab xếp dàn trải lấn không gian nội dung); toàn bộ badge dùng chung 1 màu xanh dương, không phân biệt trạng thái ngữ nghĩa (thành công/cảnh báo/lỗi). |
| **P1** | `frontend/src/app/tai-khoan/don-hang/page.tsx`, `tra-cuu-don-hang/page.tsx`, `tra-cuu-bao-hanh/page.tsx`, `OperationsPortal.tsx` | Lồng thẻ `<header>` bên trong `<main>` (vi phạm landmark HTML ngữ nghĩa — tồn tại 2 `<header>` trên trang). |
| **P1** | `frontend/src/app/tai-khoan/page.tsx`, `OperationsPortal.tsx` | Form Đăng nhập, Đăng ký, Đổi mật khẩu và Tạo tài khoản quản trị thiếu nút **Hiện / Ẩn mật khẩu**; xóa địa chỉ trong Sổ địa chỉ dùng `window.confirm()` thô của trình duyệt thay vì modal xác nhận nhất quán. |
| **P2** | `frontend/src/app/products/(catalog)/page.tsx`, `ProductFilters.tsx` | Chưa có thanh **Active Filter Chips** để nhìn nhanh và gỡ từng điều kiện lọc bằng 1 chạm; `<h1>` → `<h3>` (ProductCard) thiếu `<h2>` trung gian gây lỗi `heading-order` trên Lighthouse Accessibility. |
| **P2** | `frontend/src/app/page.tsx`, `Navbar.tsx`, `Footer.tsx`, `ProductCard.tsx` | Hero trang chủ mang tính chữ-thuần, chưa ưu tiên nổi bật sản phẩm gia dụng thật từ database; không có hệ thống **Toast notification** phản hồi thao tác thêm giỏ / yêu thích / sao chép / lưu dữ liệu; nút yêu thích nhỏ hơn vùng chạm chuẩn `44×44px` trên mobile. |
| **P2** | `frontend/src/app/tai-khoan/don-hang/page.tsx`, `yeu-thich/page.tsx` | Khi chưa đăng nhập chỉ hiển thị 1 nút rời rạc thiếu ngữ cảnh; trạng thái loading đơn hàng chỉ là 1 dòng text tĩnh thay vì Skeleton. |
| **P3** | `frontend/src/app/cart/page.tsx`, `checkout/page.tsx`, `checkout/success/page.tsx`, `compare/page.tsx`, `showroom/page.tsx` | Thiếu Breadcrumb điều hướng; trang thanh toán thành công chưa có nút sao chép nhanh mã đơn / số tài khoản; bảng dữ liệu quản trị chưa căn phải số tiền (`tabular-nums`); bảng thông số sản phẩm còn lớp màu `slate-*` rời rạc. |

---

## 2. Danh sách toàn bộ Route đã kiểm tra

| Nhóm | Route | Vai trò / Truy cập | Kết quả sau Redesign |
|---|---|---|---|
| **Buyer — Cửa hàng** | `/` | Công khai | Đã redesign & kiểm thử 7 viewport + Lighthouse |
| **Buyer — Cửa hàng** | `/products` | Công khai | Đã redesign (breadcrumb, filter chips, sort bar, skeleton) & kiểm thử |
| **Buyer — Cửa hàng** | `/products/[slug]` | Công khai | Đã redesign (sticky media, variant cards, stepper 44px, specs table, toast) |
| **Buyer — Cửa hàng** | `/showroom` | Công khai | Đã đồng bộ bảng màu studio `#254D3D`/`#F8F9F6`, giữ nguyên WebGL + fallback |
| **Buyer — Cửa hàng** | `/compare` | Công khai | Đã redesign bảng so sánh + toast + nhãn tiếng Việt chuẩn |
| **Buyer — Mua sắm** | `/cart` | Công khai | Đã redesign (breadcrumb, đơn giá/thành tiền, sync tồn kho, toast) |
| **Buyer — Mua sắm** | `/checkout` | Công khai / Buyer | Đã redesign (card phương thức thanh toán, dịch vụ đi kèm, sticky summary) |
| **Buyer — Mua sắm** | `/checkout/success` | Công khai / Buyer | Đã redesign + nút sao chép mã đơn / thông tin chuyển khoản kèm toast |
| **Buyer — Hậu mãi** | `/tra-cuu-don-hang` | Công khai | Đã redesign, bỏ `<header>` lồng, thêm breadcrumb |
| **Buyer — Hậu mãi** | `/tra-cuu-bao-hanh` | Công khai | Đã redesign, thêm breadcrumb + `StatusBadge` ngữ nghĩa |
| **Buyer — Tài khoản** | `/tai-khoan` | Công khai / Mọi role | Đã redesign auth + `PasswordInput` + `ConfirmDialog` xóa địa chỉ + toast |
| **Buyer — Tài khoản** | `/tai-khoan/don-hang` | Buyer | Đã redesign, thêm `StoreSkeleton`, auth card, `StatusBadge`, toast |
| **Buyer — Tài khoản** | `/yeu-thich` | Buyer | Đã redesign, thêm breadcrumb, auth card, empty state, heading hierarchy |
| **Vận hành (Staff)** | `/portal` | `STAFF`, `ADMIN` | App Shell Pine Ink, collapsible sidebar, mobile drawer, 4 tab Staff |
| **Quản trị (Admin)** | `/admin` | Chỉ `ADMIN` | App Shell Pine Ink, đủ 7 tab, KPI cards, biểu đồ doanh thu, bảng `tabular-nums` |
| **Hệ thống / Redirect** | `/login`, `/register`, `/not-found`, `/robots.txt`, `/sitemap.xml` | Hệ thống | Đã xác minh redirect `/login` → `/tai-khoan`, `/register` → `/tai-khoan?mode=register`, trang 404 mới |

---

## 3. Danh sách File đã thay đổi & tạo mới

### 3.1. Design System & Shared UI Primitives mới (`4` file)
- [ToastProvider.tsx](file:///home/huudat/repo_h/frontend/src/components/ui/ToastProvider.tsx) — Hệ thống thông báo Toast (`showToast` + `<ToastViewport />`) gắn ở root layout.
- [StatusBadge.tsx](file:///home/huudat/repo_h/frontend/src/components/ui/StatusBadge.tsx) — Huy hiệu trạng thái ngữ nghĩa (`neutral`, `sage`, `success`, `warning`, `danger`, `accent`) + hàm `statusTone()`.
- [PasswordInput.tsx](file:///home/huudat/repo_h/frontend/src/components/ui/PasswordInput.tsx) — Ô nhập mật khẩu chuẩn 44px tích hợp nút Hiện/Ẩn có `aria-label` và `aria-pressed`.
- [Breadcrumb.tsx](file:///home/huudat/repo_h/frontend/src/components/ui/Breadcrumb.tsx) — Thanh điều hướng đường dẫn chuẩn `<nav aria-label="Đường dẫn">`.

### 3.2. File đã chỉnh sửa (`38` file — 100% trong `frontend/`)
- **Design tokens & Layout**: [globals.css](file:///home/huudat/repo_h/frontend/src/app/globals.css), [tailwind.config.ts](file:///home/huudat/repo_h/frontend/tailwind.config.ts), [layout.tsx](file:///home/huudat/repo_h/frontend/src/app/layout.tsx), [icon.svg](file:///home/huudat/repo_h/frontend/src/app/icon.svg), [not-found.tsx](file:///home/huudat/repo_h/frontend/src/app/not-found.tsx)
- **Shared Components**: [Navbar.tsx](file:///home/huudat/repo_h/frontend/src/components/Navbar.tsx), [Footer.tsx](file:///home/huudat/repo_h/frontend/src/components/Footer.tsx), [StoreState.tsx](file:///home/huudat/repo_h/frontend/src/components/StoreState.tsx), [ConfirmDialog.tsx](file:///home/huudat/repo_h/frontend/src/components/ConfirmDialog.tsx), [AddressFields.tsx](file:///home/huudat/repo_h/frontend/src/components/AddressFields.tsx), [ProductCard.tsx](file:///home/huudat/repo_h/frontend/src/components/ProductCard.tsx), [ProductSpecsTable.tsx](file:///home/huudat/repo_h/frontend/src/components/ProductSpecsTable.tsx), [FavoriteButton.tsx](file:///home/huudat/repo_h/frontend/src/components/buyer/FavoriteButton.tsx), [OrderSummary.tsx](file:///home/huudat/repo_h/frontend/src/components/buyer/OrderSummary.tsx), [ComparisonBar.tsx](file:///home/huudat/repo_h/frontend/src/components/comparison/ComparisonBar.tsx), [Product360Viewer.tsx](file:///home/huudat/repo_h/frontend/src/components/product-detail/Product360Viewer.tsx), [ReviewsSection.tsx](file:///home/huudat/repo_h/frontend/src/components/product-detail/ReviewsSection.tsx), [ModelViewport.tsx](file:///home/huudat/repo_h/frontend/src/components/3d/ModelViewport.tsx), [VirtualShowroom3D.tsx](file:///home/huudat/repo_h/frontend/src/components/3d/VirtualShowroom3D.tsx)
- **Buyer Pages**: [page.tsx](file:///home/huudat/repo_h/frontend/src/app/page.tsx), [products/(catalog)/page.tsx](file:///home/huudat/repo_h/frontend/src/app/products/(catalog)/page.tsx), [ProductFilters.tsx](file:///home/huudat/repo_h/frontend/src/app/products/(catalog)/ProductFilters.tsx), [products/(catalog)/loading.tsx](file:///home/huudat/repo_h/frontend/src/app/products/(catalog)/loading.tsx), [products/[slug]/page.tsx](file:///home/huudat/repo_h/frontend/src/app/products/[slug]/page.tsx), [DetailActions.tsx](file:///home/huudat/repo_h/frontend/src/app/products/[slug]/DetailActions.tsx), [cart/page.tsx](file:///home/huudat/repo_h/frontend/src/app/cart/page.tsx), [checkout/page.tsx](file:///home/huudat/repo_h/frontend/src/app/checkout/page.tsx), [checkout/success/page.tsx](file:///home/huudat/repo_h/frontend/src/app/checkout/success/page.tsx), [compare/page.tsx](file:///home/huudat/repo_h/frontend/src/app/compare/page.tsx), [showroom/page.tsx](file:///home/huudat/repo_h/frontend/src/app/showroom/page.tsx), [showroom/loading.tsx](file:///home/huudat/repo_h/frontend/src/app/showroom/loading.tsx), [tai-khoan/page.tsx](file:///home/huudat/repo_h/frontend/src/app/tai-khoan/page.tsx), [tai-khoan/don-hang/page.tsx](file:///home/huudat/repo_h/frontend/src/app/tai-khoan/don-hang/page.tsx), [yeu-thich/page.tsx](file:///home/huudat/repo_h/frontend/src/app/yeu-thich/page.tsx), [tra-cuu-don-hang/page.tsx](file:///home/huudat/repo_h/frontend/src/app/tra-cuu-don-hang/page.tsx), [tra-cuu-bao-hanh/page.tsx](file:///home/huudat/repo_h/frontend/src/app/tra-cuu-bao-hanh/page.tsx)
- **Admin & Staff Portal**: [OperationsPortal.tsx](file:///home/huudat/repo_h/frontend/src/app/portal/OperationsPortal.tsx), [portal.module.css](file:///home/huudat/repo_h/frontend/src/app/portal/portal.module.css)

---

## 4. Các lỗi UI/UX & Accessibility đã khắc phục

1. **Thống nhất 100% bảng màu & thương hiệu**: Loại bỏ toàn bộ mã màu `blue-*`, `slate-*`, `#0f172a`, `#1e40af`, `#dbeafe` rời rạc khỏi toàn bộ `frontend/src/` (xác minh `grep` trả về 0 kết quả).
2. **Sửa lỗi Landmark HTML**: Loại bỏ toàn bộ `<header>` lồng trong `<main>` tại 4 trang (`/tai-khoan/don-hang`, `/tra-cuu-don-hang`, `/tra-cuu-bao-hanh`, `/portal` & `/admin`). Mọi trang hiện đạt đúng `1 <header>`, `1 <main>`, `1 <h1>`.
3. **Sửa lỗi Thứ tự Heading (`heading-order`)**: Bổ sung heading `h2` ngữ nghĩa (`sr-only`) trước lưới `<ProductCard>` (`h3`) trên `/products` và `/yeu-thich` → nâng Lighthouse Accessibility lên **100/100**.
4. **Nâng cấp trải nghiệm nhập liệu & xác nhận**: Thay toàn bộ ô mật khẩu bằng `<PasswordInput />` có Hiện/Ẩn; thay `window.confirm()` khi xóa địa chỉ bằng `<ConfirmDialog danger />`; bổ sung nút `danger` trong `<ConfirmDialog>` cho hủy đơn, hoàn tiền và khóa tài khoản.
5. **Nâng cấp Admin & Staff App Shell**: Sidebar Pine Ink `#182520` có nút thu gọn/mở rộng trên desktop (`256px` ↔ `78px`), drawer trượt mượt trên tablet/mobile (`<= 1023px`), topbar hiển thị Breadcrumb + vai trò + nút Làm mới, `StatusBadge` theo ngữ nghĩa trạng thái, bảng dữ liệu căn phải số liệu với `tabular-nums`, và biểu đồ doanh thu có lưới tham chiếu + mốc cao nhất.
6. **Phản hồi người dùng tức thì**: Tích hợp `<ToastViewport />` cho các thao tác thêm giỏ hàng, cập nhật/xóa giỏ, yêu thích, so sánh, sao chép mã đơn/STK, lưu/xóa địa chỉ, đổi mật khẩu, gửi yêu cầu đơn hàng và lưu cấu hình trong Portal.
7. **Khám phá sản phẩm tốt hơn**: Thêm Active Filter Chips kèm nút gỡ từng bộ lọc (`×`) và `Xóa tất cả` trên `/products`; Hero trang chủ hiển thị sản phẩm gia dụng thật lấy từ database.

---

## 5. Design System mới

### 5.1. Color Tokens (`globals.css` & `tailwind.config.ts`)
| Token | Hex | Vai trò |
|---|---|---|
| `--store-primary` | `#254D3D` | Màu thương hiệu chủ đạo (Forest Sage) — CTA chính, active nav, focus ring |
| `--store-primary-hover` | `#1B3D30` | Trạng thái hover CTA chính |
| `--store-secondary` | `#E9EFE8` | Nền nhấn dịu (soft button, active pill, icon badge) |
| `--store-accent` / `--store-accent-ink` | `#D49B55` / `#8A5A16` | Điểm nhấn đồng ấm (brand dot, sao đánh giá, badge Quản trị viên đạt WCAG AA) |
| `--store-bg` | `#F8F9F6` | Nền tổng thể ấm nhẹ (Warm Alabaster) |
| `--store-surface` | `#FFFFFF` | Bề mặt card, panel, bảng dữ liệu |
| `--store-subtle` | `#F1F4EF` | Header bảng, skeleton, vùng thông tin phụ |
| `--store-ink` | `#182520` | Chữ chính (Deep Pine Ink) & nền sidebar quản trị |
| `--store-muted` | `#5A6861` | Chữ phụ (độ tương phản `> 5.5:1` trên nền trắng, đạt WCAG AA) |
| `--store-border` / `--store-border-strong` | `#E2E7E3` / `#CFD7D1` | Viền card và viền ô nhập liệu |
| `--store-success` / `--store-warning` / `--store-error` | `#16803D` / `#B7791F` / `#DC2626` | Trạng thái ngữ nghĩa |

### 5.2. Typography, Spacing & Motion
- **Font**: `Be Vietnam Pro` (`400, 500, 600, 700`, `subsets: ['vietnamese', 'latin']`, tối ưu qua `next/font/google`).
- **Scale**: H1 `28–44px` (`tracking-tight`), H2 `20–28px`, H3 `16–20px`, Body `14–16px`, Caption `12–14px`, số liệu tiền tệ/số lượng dùng `tabular-nums`.
- **Spacing**: Hệ bội số `4 / 8 / 12 / 16 / 24 / 32 / 48 / 64px`; vùng chạm tối thiểu `44×44px` (`min-h-11`).
- **Motion**: Chuyển trạng thái nhẹ `150–200ms`, tôn trọng `@media (prefers-reduced-motion: reduce)`.

---

## 6. Đối chiếu Ảnh Before / After

| Màn hình | Ảnh Before | Ảnh After |
|---|---|---|
| Trang chủ (1440×900) | [before_home_1440x900.png](file:///home/huudat/repo_h/docs/audit/screenshots_redesign_before/before_home_1440x900.png) | [after_home_1440x900.png](file:///home/huudat/repo_h/docs/audit/screenshots_redesign_after/after_home_1440x900.png) |
| Trang chủ Mobile (390×844) | [before_home_390x844.png](file:///home/huudat/repo_h/docs/audit/screenshots_redesign_before/before_home_390x844.png) | [after_home_390x844.png](file:///home/huudat/repo_h/docs/audit/screenshots_redesign_after/after_home_390x844.png) |
| Danh mục sản phẩm (1440×900) | [before_products_1440x900.png](file:///home/huudat/repo_h/docs/audit/screenshots_redesign_before/before_products_1440x900.png) | [after_products_1440x900.png](file:///home/huudat/repo_h/docs/audit/screenshots_redesign_after/after_products_1440x900.png) |
| Danh mục Mobile (390×844) | [before_products_390x844.png](file:///home/huudat/repo_h/docs/audit/screenshots_redesign_before/before_products_390x844.png) | [after_products_390x844.png](file:///home/huudat/repo_h/docs/audit/screenshots_redesign_after/after_products_390x844.png) |
| Chi tiết sản phẩm (1440×900) | [before_pdp_1440x900.png](file:///home/huudat/repo_h/docs/audit/screenshots_redesign_before/before_pdp_1440x900.png) | [after_pdp_1440x900.png](file:///home/huudat/repo_h/docs/audit/screenshots_redesign_after/after_pdp_1440x900.png) |
| Showroom 3D (1440×900) | [before_showroom_1440x900.png](file:///home/huudat/repo_h/docs/audit/screenshots_redesign_before/before_showroom_1440x900.png) | [after_showroom_1440x900.png](file:///home/huudat/repo_h/docs/audit/screenshots_redesign_after/after_showroom_1440x900.png) |
| Đăng nhập (1440×900) | [before_login_1440x900.png](file:///home/huudat/repo_h/docs/audit/screenshots_redesign_before/before_login_1440x900.png) | [after_login_1440x900.png](file:///home/huudat/repo_h/docs/audit/screenshots_redesign_after/after_login_1440x900.png) |
| Giỏ hàng (1440×900) | [before_cart_1440x900.png](file:///home/huudat/repo_h/docs/audit/screenshots_redesign_before/before_cart_1440x900.png) | [after_cart_1440x900.png](file:///home/huudat/repo_h/docs/audit/screenshots_redesign_after/after_cart_1440x900.png) |
| Thanh toán (1440×900) | [before_checkout_1440x900.png](file:///home/huudat/repo_h/docs/audit/screenshots_redesign_before/before_checkout_1440x900.png) | [after_checkout_1440x900.png](file:///home/huudat/repo_h/docs/audit/screenshots_redesign_after/after_checkout_1440x900.png) |
| Đơn hàng của tôi (1440×900) | [before_my_orders_1440x900.png](file:///home/huudat/repo_h/docs/audit/screenshots_redesign_before/before_my_orders_1440x900.png) | [after_my_orders_1440x900.png](file:///home/huudat/repo_h/docs/audit/screenshots_redesign_after/after_my_orders_1440x900.png) |
| Portal Tổng quan (1440×900) | [before_portal_overview_1440x900.png](file:///home/huudat/repo_h/docs/audit/screenshots_redesign_before/before_portal_overview_1440x900.png) | [after_portal_overview_1440x900.png](file:///home/huudat/repo_h/docs/audit/screenshots_redesign_after/after_portal_overview_1440x900.png) |
| Admin Báo cáo (1440×900) | [before_admin_reports_1440x900.png](file:///home/huudat/repo_h/docs/audit/screenshots_redesign_before/before_admin_reports_1440x900.png) | [after_admin_reports_1440x900.png](file:///home/huudat/repo_h/docs/audit/screenshots_redesign_after/after_admin_reports_1440x900.png) |
| Portal Kho & sản phẩm (1440×900) | [before_portal_inventory_1440x900.png](file:///home/huudat/repo_h/docs/audit/screenshots_redesign_before/before_portal_inventory_1440x900.png) | [after_portal_inventory_1440x900.png](file:///home/huudat/repo_h/docs/audit/screenshots_redesign_after/after_portal_inventory_1440x900.png) |
| Portal Staff Mobile (390×844) | — *(trước đây không có drawer)* | [after_portal_mobile_390x844.png](file:///home/huudat/repo_h/docs/audit/screenshots_redesign_after/after_portal_mobile_390x844.png) |

---

## 7. Kết quả Responsive (7 Viewport) & Lighthouse thực đo

### 7.1. Ma trận Responsive 7 Viewport (`360px` → `1920px`)
Kiểm tra tự động bằng Chromium trên stack production cục bộ (PostgreSQL 16 + NestJS + Next.js) qua toàn bộ **12 route công khai** + **Portal Admin/Staff (7 tab)**:

| Viewport | Public Routes (12 trang) | Admin/Staff Portal | Overflow ngang | Broken Images | Console / Network Errors | Landmarks (`main=1, header=1, h1=1`) |
|---|---|---|---|---|---|---|
| `360 × 800` | 12/12 PASS | PASS | `0 px` | `0` | `0` | PASS |
| `390 × 844` | 12/12 PASS | PASS (Drawer OK) | `0 px` | `0` | `0` | PASS |
| `768 × 1024` | 12/12 PASS | PASS (Drawer OK) | `0 px` | `0` | `0` | PASS |
| `1024 × 768` | 12/12 PASS | PASS (Sidebar OK) | `0 px` | `0` | `0` | PASS |
| `1280 × 800` | 12/12 PASS | PASS | `0 px` | `0` | `0` | PASS |
| `1440 × 900` | 12/12 PASS | PASS | `0 px` | `0` | `0` | PASS |
| `1920 × 1080` | 12/12 PASS | PASS | `0 px` | `0` | `0` | PASS |

### 7.2. Kết quả Lighthouse thực đo (`lighthouse 13.8.0`, production build cục bộ)
| Route | Performance | Accessibility | Best Practices | LCP | CLS | TBT | A11y Failures |
|---|---|---|---|---|---|---|---|
| `/` | **99** | **100** | **100** | `2.04 s` | `0` | `16 ms` | `0` |
| `/products` | **98** | **100** | **100** | `2.30 s` | `0` | `15 ms` | `0` |
| `/products/may-loc-khong-khi-philips-series-4000i` | **99** | **100** | **100** | `1.89 s` | `0` | `90 ms` | `0` |

*(Ghi chú: Điểm SEO trên `http://127.0.0.1:3056` đạt 63–66 do `robots.ts` chủ động chặn index mọi nguồn không phải HTTPS production — hành vi đúng thiết kế bảo vệ môi trường thử nghiệm; trên domain HTTPS production `robots.txt` cho phép index và trỏ tới `sitemap.xml`.)*

---

## 8. Kết quả Lint, Typecheck, Tests & Production Build

| Kiểm tra | Lệnh đã chạy | Kết quả |
|---|---|---|
| Backend Typecheck | `npm --prefix backend run typecheck` | **PASS** (0 lỗi) |
| Backend Unit Tests | `npm --prefix backend test` | **PASS** (11/11) |
| Backend Production Build | `npm --prefix backend run build` | **PASS** |
| Frontend ESLint | `npm --prefix frontend run lint` | **PASS** (0 warnings, 0 errors) |
| Frontend Unit Tests | `npm --prefix frontend run test:unit` | **PASS** (11/11) |
| Frontend Production Build | `npm --prefix frontend run build` | **PASS** (19/19 routes, First Load JS `102–117 kB`) |
| Frontend Typecheck | `npm --prefix frontend run typecheck` | **PASS** (0 lỗi) |
| Official Playwright E2E Suite | `E2E_ALLOW_WRITES=1 ... npm --prefix frontend run test:e2e` | **PASS** (11/11 active tests, 0 fail; 1 skip là case `E2E_EXPECT_EMPTY=1` cho DB trống) |
| Extended 7-Viewport & RBAC QA | `verify_redesign.mjs` trên QA stack | **PASS** (84/84 public checks + Buyer/Staff/Admin flows) |

---

## 9. Các chức năng đã xác minh hoạt động

- Trang chủ tải danh mục & sản phẩm nổi bật thật từ PostgreSQL qua `/api/store/*`.
- Tìm kiếm, lọc theo danh mục/thương hiệu/giá/công suất/Inverter, sắp xếp, Active Filter Chips (`Bỏ bộ lọc ...` & `Xóa tất cả`).
- Trang chi tiết sản phẩm: ảnh, giá, tồn kho, bảng thông số, chọn phiên bản, bộ đếm số lượng, thêm vào giỏ kèm Toast, yêu thích, đánh giá.
- Showroom 3D: tải WebGL canvas, nút `Tách lớp`, `Khung lưới`, chuyển sản phẩm, liên kết mua hàng đúng `/products/[slug]?sku=...`, và fallback khi WebGL tắt.
- Luồng Buyer: đăng nhập với nút Hiện/Ẩn mật khẩu, quản lý Sổ địa chỉ (thêm & xóa qua `ConfirmDialog`), giỏ hàng, thanh toán COD kèm idempotency (`POST /orders`), hủy đơn, xem `Đơn hàng của tôi`, tra cứu bảo hành, so sánh sản phẩm.
- Luồng Staff (`staff@techstore.vn`): truy cập `/portal` chỉ thấy đúng 4 tab nghiệp vụ, bị chặn khi vào `/admin`, sidebar desktop thu gọn/mở rộng và drawer mobile hoạt động mượt.
- Luồng Admin (`admin@techstore.vn`): truy cập đủ 7 tab (`Tổng quan`, `Đơn hàng`, `Kho & sản phẩm`, `Hỗ trợ khách hàng`, `Báo cáo`, `Tài khoản`, `Danh mục & ưu đãi`) không phát sinh lỗi console hay alert.
- Bảo mật: API vận hành trả `401` khi chưa đăng nhập và `403` với tài khoản Buyer; các trang riêng tư trả `noindex`.

---

## 10. Các chức năng chưa thể xác minh

1. **Thanh toán cổng trực tuyến thật (MoMo / VNPAY / Chuyển khoản webhook)**: Môi trường local QA không có merchant sandbox credentials nên các phương thức này được hệ thống vô hiệu hóa đúng quy chuẩn (chỉ mở COD như cấu hình thật của backend).
2. **Trạng thái danh mục trống hoàn toàn (`E2E_EXPECT_EMPTY=1`)**: Bỏ qua trên database đã seed dữ liệu đầy đủ; logic empty state (`StoreState`) đã được kiểm tra code và unit test.
3. **Preview URL có Vercel Deployment Protection** (`https://repo-h-wch3-iitm77rjt-phanhuudat310708-7512s-projects.vercel.app/`): Trả HTTP 302 yêu cầu xác thực Vercel nên không truy cập tự động; việc kiểm tra bản deploy mới cần thực hiện sau khi bạn chủ động push và deploy lên Vercel.
4. **Kết nối trực tiếp tới PostgreSQL Neon từ máy local này**: Môi trường mạng cục bộ chặn cổng TCP `5432` ra ngoài nên QA chạy trên PostgreSQL 16 Docker tạm (cùng 3 migration Prisma và `seed.ts` thật, đã dọn sạch sau kiểm thử).

---

## 11. Các vấn đề Backend / Database / Nền tảng còn tồn tại (ngoài phạm vi Redesign Frontend)

1. **Next.js `14.2.35` đã ngoài vòng hỗ trợ dài hạn**: Cần lên kế hoạch nâng cấp lên Next.js 15/16 ở một đợt kỹ thuật riêng kèm chạy lại toàn bộ E2E.
2. **Dữ liệu seed mặc định có lẫn 1–2 sản phẩm điện tử (Laptop ASUS ROG, TV Sony)** bên cạnh nhóm thiết bị gia dụng: Trang chủ đã ưu tiên chọn sản phẩm gia dụng thật làm tâm điểm Hero, nhưng nếu muốn 100% gian hàng chỉ bán gia dụng thì cần cập nhật dữ liệu trong database quản trị (không hardcode ẩn ở frontend).
3. **Cổng thanh toán & SMTP**: Hiện backend chưa cấu hình SMTP (`MailService` log cảnh báo khi khởi động) và chưa bật khóa MoMo/VNPAY nên các kênh đó giữ trạng thái "Hiện chưa khả dụng" trên giao diện checkout.

---

## 12. Hướng dẫn chạy thử dự án Local

```bash
# 1. Cài dependencies (nếu chưa cài)
npm --prefix /home/huudat/repo_h/backend install
npm --prefix /home/huudat/repo_h/frontend install

# 2. Chạy Backend (cần PostgreSQL & biến môi trường trong backend/.env)
cd /home/huudat/repo_h/backend
npx prisma migrate deploy
npm run prisma:seed
npm run start:dev

# 3. Chạy Frontend (terminal khác)
cd /home/huudat/repo_h/frontend
API_BASE_URL="http://127.0.0.1:5000/api" npm run dev
```

Mở trình duyệt tại `http://localhost:3000`. Để tạo tài khoản thử nghiệm khi chạy `prisma:seed` trên môi trường local/staging, truyền thêm `DEMO_ADMIN_PASSWORD`, `DEMO_STAFF_PASSWORD`, `DEMO_BUYER_PASSWORD`.

---

## 13. Hướng dẫn Deploy lên Vercel (không tự động deploy)

Bản redesign chỉ thay đổi thư mục `frontend/` và **không yêu cầu chạy lại migration database**.

1. Kiểm tra lại thay đổi cục bộ và commit trên nhánh `product/household-store` (hoặc merge vào `main` nếu project Vercel Production theo dõi nhánh `main`):
   ```bash
   git -C /home/huudat/repo_h status
   git -C /home/huudat/repo_h add frontend/ docs/audit/
   git -C /home/huudat/repo_h commit -m "feat(ui): redesign household storefront and admin/staff dashboard"
   git -C /home/huudat/repo_h push origin product/household-store
   ```
2. Trên Vercel Dashboard của project Frontend (`repo-h-wch3`), kiểm tra giữ nguyên các biến môi trường đang hoạt động:
   - `API_BASE_URL=https://repo-h.vercel.app/api`
   - `NEXT_PUBLIC_SITE_URL=https://repo-h-wch3.vercel.app`
3. Merge PR vào `main` (hoặc kích hoạt Redeploy trên Vercel Dashboard) để Vercel tự build bản Next.js mới.
4. Sau khi deployment ở trạng thái `Ready`, kiểm tra nhanh `/`, `/products`, `/showroom`, `/tai-khoan` và `/portal` trên trình duyệt thật.
