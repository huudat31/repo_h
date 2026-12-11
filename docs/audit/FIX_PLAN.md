# Kế hoạch Sửa lỗi & Nâng cấp theo Dependency (Fix Plan cho Codex)

Kế hoạch này sắp xếp toàn bộ **27 bug/issue** trong [`BUG_LIST.md`](./BUG_LIST.md) và các cải tiến trong [`UI_UX_REPORT.md`](./UI_UX_REPORT.md) theo **thứ tự phụ thuộc kỹ thuật (dependency order)** và **mức độ ưu tiên (`P0` → `P3`)**, giúp Codex triển khai mạch lạc từng phase mà không bị tắc hay phải làm đi làm lại.

---

## 1. Biểu đồ phụ thuộc (Execution Dependency Graph)

```mermaid
flowchart TD
    P0A["Phase 0.1: Khôi phục Backend API + DB + Health Check (BUG-002, BUG-026)"]
    P0B["Phase 0.2: Cấu hình NEXT_PUBLIC_API_URL & Hardening api.ts (BUG-001)"]
    P1A["Phase 1.1: Sửa Data Integrity - Showroom UUID/API + Ảnh đúng sản phẩm (BUG-003, BUG-008)"]
    P1B["Phase 1.2: Sửa Core Logic - Compare stale closure, Sort /products, Auth session, Warranty OPEN, Admin Create Product (BUG-004, BUG-009, BUG-010, BUG-011, BUG-012)"]
    P2A["Phase 2.1: Thiết kế lại Layout & WebGL Showroom 3D + OrbitControls Touch + Disposal (BUG-005, BUG-006, BUG-007, BUG-016)"]
    P2B["Phase 2.2: Fix Checkout empty fetch, Mobile Filter /products, ComparisonBar & Cart logic (BUG-013, BUG-014, BUG-015, BUG-017, BUG-024, BUG-027)"]
    P3["Phase 3: Thống nhất Design System Modern Premium E-commerce + Home/Footer/Portal/Showroom UI (BUG-021, BUG-025)"]
    P4["Phase 4: Accessibility, CLS < 0.05, SEO Titles, Favicon, 404/Redirects & Playwright Regression Suite (BUG-018, BUG-019, BUG-020, BUG-022, BUG-023)"]

    P0A --> P0B
    P0B --> P1A
    P0B --> P1B
    P1A --> P2A
    P1B --> P2B
    P2A --> P3
    P2B --> P3
    P3 --> P4
```

---

## 2. Chi tiết từng Phase triển khai

### Phase 0 — Khôi phục hạ tầng & kết nối API (P0 Blocker — Bắt buộc làm đầu tiên)

| Task | Bug IDs | Mục tiêu & Hạng mục kỹ thuật | File / Hệ thống tác động | Tiêu chí hoàn thành (Gate) |
|---|---|---|---|---|
| **0.1** | `BUG-002`, `BUG-026` | - Chọn 1 phương án deploy backend chuẩn: (A) Chạy NestJS trên Render/Railway/Fly/VPS + PostgreSQL, hoặc (B) Thêm Vercel serverless adapter (`backend/api/index.ts` + `backend/vercel.json`) dùng `app.init()` thay `app.listen()`.<br>- Bổ sung endpoint `GET /api/health` kiểm tra kết nối Prisma/PostgreSQL.<br>- Chạy `npx prisma migrate deploy` và `npm run prisma:seed` trên DB môi trường live/staging.<br>- Cấu hình env backend: `DATABASE_URL`, `JWT_SECRET` (>= 32 ký tự), `CORS_ORIGINS=https://repo-h-wch3.vercel.app,...`.<br>- Refactor query params `GET /api/products` sang `ListProductsQueryDto` với `@Transform` an toàn cho chuỗi rỗng (`BUG-026`). | `backend/src/main.ts`, `backend/api/index.ts` (nếu dùng Vercel), `backend/src/app.module.ts`, `backend/src/modules/products/products.controller.ts`, `backend/src/modules/products/products.service.ts`, cấu hình env hosting | `curl https://<api>/api/health` → 200; `GET /api/products` & `/api/products/facets` trả dữ liệu thật; CORS pass từ origin `repo-h-wch3.vercel.app`. |
| **0.2** | `BUG-001` | - Cài `NEXT_PUBLIC_API_URL=https://<api>/api` (và `API_INTERNAL_URL` nếu khác) trên Vercel frontend (`repo-h-wch3`) rồi redeploy.<br>- Trong `frontend/src/lib/api.ts`: thêm `AbortSignal.timeout(10000)` chống treo SSR và log cảnh báo nếu `NODE_ENV === 'production'` mà URL vẫn trỏ `localhost`. | `frontend/src/lib/api.ts`, Vercel project `repo-h-wch3` env vars | Bundle production không còn `localhost:5000`; `/` và `/products` hiển thị đầy đủ danh mục & sản phẩm từ DB. |

---

### Phase 1 — Khắc phục lỗi dữ liệu & nghiệp vụ cốt lõi (P0 & P1)

*Phụ thuộc: Phase 0 hoàn tất để có thể test E2E ngay trên dữ liệu thật.*

| Task | Bug IDs | Mục tiêu & Hạng mục kỹ thuật | File tác động | Tiêu chí hoàn thành (Gate) |
|---|---|---|---|---|
| **1.1** | `BUG-003`, `BUG-008` (phần dữ liệu & ảnh) | - Thay ảnh bo mạch `photo-1518770660439-4636190af475` của Robot hút bụi Ecovacs bằng ảnh sản phẩm đúng thực tế trong `seed.ts` (và rà lại toàn bộ URL ảnh sản phẩm/brand).<br>- Xóa mock array ID giả trong `VirtualShowroom3D.tsx`: tải danh sách sản phẩm Showroom từ API (`/products` hoặc map `slug -> model3dConfig`), lấy UUID `productId`, `variants`, `price`, `flashPrice`, `stock` thật.<br>- Nếu sản phẩm có biến thể, hiển thị bộ chọn phiên bản ngay trong Showroom và truyền đúng `{ id: variant.id, productId: product.id, variantId: variant.id }` vào `addToCart`. | `backend/prisma/seed.ts`, `frontend/src/app/showroom/page.tsx`, `frontend/src/components/3d/VirtualShowroom3D.tsx` | Thêm bất kỳ sản phẩm nào từ `/showroom` vào giỏ đều chứa UUID `productId` hợp lệ và quote/checkout thành công. |
| **1.2** | `BUG-004` | - Sửa lỗi stale closure trong `ComparePage`: truyền trực tiếp `list` vào `loadDetailedCompare(list)` và dùng `list` trong nhánh `catch` (cũng như khi `res.products.length === 0`).<br>- Thêm banner nhỏ báo nếu đang hiển thị dữ liệu cache cục bộ do lỗi mạng. | `frontend/src/app/compare/page.tsx` | Với 2–4 sản phẩm trong `localStorage`, `/compare` luôn hiển thị đúng đủ cột & hàng thông số ở cả chế độ online và fallback offline. |
| **1.3** | `BUG-010` | - Backend: thêm tham số `sort` (`newest` \| `price_asc` \| `price_desc` \| `rating_desc`) vào `ProductsController` & `ProductsService` (whitelist tuyệt đối tránh SQL injection, sort giá theo `COALESCE(fs."salePrice", p.price)`).<br>- Frontend: thêm `sort` vào `filterNames` và dropdown *"Sắp xếp theo"* phía trên danh sách sản phẩm trên `/products`. | `backend/src/modules/products/products.controller.ts`, `backend/src/modules/products/products.service.ts`, `frontend/src/app/products/page.tsx` | Sắp xếp 4 chiều hoạt động đúng, giữ nguyên bộ lọc đang chọn và reset về `page=1`. |
| **1.4** | `BUG-009`, `BUG-012` | - Sửa `/tai-khoan`: phân biệt rõ lỗi `401` (xóa session, hiện form login) với lỗi mạng/5xx (hiện màn hình cảnh báo mất kết nối + nút *Thử lại* / *Đăng xuất*, không render `AddressBook`/`PasswordForm` trên session chưa xác thực).<br>- Gom `WARRANTY_REQUEST_STATUS` (`OPEN`, `IN_PROGRESS`, `RESOLVED`) vào `frontend/src/lib/orders.ts` để dùng chung ở `/tai-khoan/don-hang` và `OperationsPortal.tsx`. | `frontend/src/app/tai-khoan/page.tsx`, `frontend/src/app/tai-khoan/don-hang/page.tsx`, `frontend/src/lib/orders.ts`, `frontend/src/app/portal/OperationsPortal.tsx` | Session giả/lỗi mạng không render nhầm Account Dashboard; trạng thái `OPEN` hiển thị *"Mới tiếp nhận"*. |
| **1.5** | `BUG-011` | - Backend: thêm `POST /api/operations/products` (tạo sản phẩm mới + optional variants, validation đầy đủ bằng DTO, chỉ `STAFF`/`ADMIN` hoặc `ADMIN` theo phân quyền) và `POST /api/operations/products/:id/variants` nếu cần.<br>- Frontend: thêm form *"Thêm sản phẩm mới"* trong `InventoryView` của `OperationsPortal.tsx`.<br>- Sửa gate link `/admin` truyền `?next=/admin`, và sửa `AuthForm` ưu tiên `next` hợp lệ trước khi fallback `/portal`. | `backend/src/modules/operations/operations.controller.ts`, `backend/src/modules/operations/operations.dto.ts`, `backend/src/modules/operations/operations.service.ts`, `frontend/src/app/portal/OperationsPortal.tsx`, `frontend/src/app/tai-khoan/page.tsx` | Tạo được sản phẩm mới từ `/portal` → hiển thị trên `/products`; Admin đăng nhập từ `/admin` quay đúng về `/admin`. |

---

### Phase 2 — Tái cấu trúc Showroom 3D, Giỏ hàng, Checkout & Bộ lọc Mobile (P1 & P2)

*Phụ thuộc: Phase 1.1 & 1.2 hoàn tất.*

| Task | Bug IDs | Mục tiêu & Hạng mục kỹ thuật | File tác động | Tiêu chí hoàn thành (Gate) |
|---|---|---|---|---|
| **2.1** | `BUG-005`, `BUG-006`, `BUG-007`, `BUG-008` (3D), `BUG-016` | - Xóa `<header>` thứ 2 và `<main>` lồng nhau trong `showroom/page.tsx`.<br>- Thiết kế lại `VirtualShowroom3D` theo layout **2 cột desktop (`70% 3D Stage` / `30% Product Panel`)**, **xếp dọc mobile** — 0 chồng lấn HUD/nút/card ở cả 6 viewports.<br>- Chuyển sang `OrbitControls` chính thức từ `three/examples/jsm/controls/OrbitControls.js` (hỗ trợ đầy đủ touch drag + pinch zoom + damping + `touch-action: none`).<br>- Dùng `ResizeObserver` sửa lỗi resize khi toggle Fullscreen; tách `useEffect` Wireframe khỏi rebuild model để giữ Exploded View; thêm `disposeObject3D` chống rò rỉ GPU; bỏ `THREE.Clock` deprecated; quản lý/tắt mặc định âm thanh Web Audio.<br>- Bổ sung `aria-label` + `aria-pressed` cho mọi nút icon; đổi `<a href>` sang `<Link href>`.<br>- Trên `Product3DCanvasViewer.tsx`: dùng `useRef` cho `autoRotate` (không hủy/tạo lại `WebGLRenderer`), dùng `OrbitControls`, và chỉ hiện tab *"Mô hình 3D"* ở `Product360Viewer` cho sản phẩm có `model3dUrl` thật (thay thế khối hộp giả bằng asset `.glb` thật theo từng sản phẩm). | `frontend/src/app/showroom/page.tsx`, `frontend/src/components/3d/VirtualShowroom3D.tsx`, `frontend/src/components/3d/Product3DCanvasViewer.tsx`, `frontend/src/components/product-detail/Product360Viewer.tsx` | 0 chồng lấn trên 6 viewports; xoay/zoom cảm ứng hoạt động trên mobile; Wireframe không phá Exploded View; Fullscreen resize đúng canvas; `mains: 1`, `headers: 1`, `unnamedInteractive: 0`. |
| **2.2** | `BUG-013`, `BUG-014`, `BUG-015`, `BUG-017`, `BUG-024`, `BUG-027` | - `/checkout`: return sớm trong `useEffect` khi giỏ trống (`BUG-013`); thêm endpoint `GET /api/payments/methods` để đồng bộ tùy chọn VNPAY/MoMo/Bank/COD (`BUG-024`); tối ưu auto-quote debounce để giảm ma sát 2 lần bấm nút.<br>- `/products`: tách `ProductFilters` client component — thu gọn mặc định trên `< lg`, loại bỏ param rỗng khỏi URL, validate `min <= max` inline, thêm chip filter đang bật (`BUG-014`).<br>- `ComparisonBar` & `layout.tsx`: ẩn `ComparisonBar` trên `/compare`, `/showroom`, `/checkout`, `/portal`, `/admin`; xóa `pb-12` cố định trên `<body>` (`BUG-015`).<br>- `/cart`: sửa empty state dùng `<h1>`, thêm `aria-label` cho nút xóa, đếm tổng số đơn vị sản phẩm, giới hạn số lượng tối đa (`BUG-017`).<br>- Flash sale: trả `isFlashSaleActive` từ backend để loại bỏ `Date.now()` trong SSR render (`BUG-027`). | `frontend/src/app/checkout/page.tsx`, `frontend/src/app/products/page.tsx`, `frontend/src/components/comparison/ComparisonBar.tsx`, `frontend/src/app/layout.tsx`, `frontend/src/app/cart/page.tsx`, `frontend/src/components/ProductCard.tsx`, `frontend/src/app/products/[slug]/DetailActions.tsx`, `backend/src/modules/products/products.service.ts` | Empty `/checkout` 0 network errors; mobile `/products` thấy sản phẩm ngay trong fold đầu; `ComparisonBar` không đè Showroom/Footer; `/cart` pass A11y & đồng nhất số lượng. |

---

### Phase 3 — Thống nhất Design System Modern Premium E-commerce (P2 & P3)

*Phụ thuộc: Phase 2 hoàn tất cấu trúc layout.*

| Task | Bug IDs | Mục tiêu & Hạng mục kỹ thuật | File tác động | Tiêu chí hoàn thành (Gate) |
|---|---|---|---|---|
| **3.1** | `BUG-021`, `BUG-025` | - Hợp nhất Design Tokens trong `globals.css` & `tailwind.config.ts` (Blue-700 primary, Slate neutral, Red-700 price/sale, chuẩn hóa container `max-w-7xl`).<br>- Nâng cấp Trang chủ (`page.tsx`): bỏ lọc cứng `household` Set (`BUG-025`), thêm Trust Strip 4 cam kết bán lẻ thực tế, hoàn thiện Hero 2 cột (có visual fallback đẹp nếu không có ảnh nổi bật), hiển thị số tiền tiết kiệm cụ thể (VNĐ) trên `ProductCard`.<br>- Nâng cấp `Footer.tsx`: cấu trúc 4 cột thương mại điện tử chuẩn (Thương hiệu + Hotline/Giờ làm việc, Danh mục chính, Hỗ trợ khách hàng & Chính sách bảo hành/đổi trả, Tài khoản & Vận hành).<br>- Đồng bộ màu `portal.module.css` (chuyển từ xanh lá `#11664f` sang Slate-900 / Blue-700 khớp brand TechStore) và giao diện Showroom sang phong cách Studio trung thực (loại bỏ neon tím/cyan, badge `THREE.JS WEBGL RENDERER`, `60 FPS`, hạt bay).<br>- Dọn 3 dead components (`Hero3DScene.tsx`, `TiltCard3D.tsx`, `AccessoryBundleCard.tsx`). | `frontend/src/app/globals.css`, `frontend/src/app/page.tsx`, `frontend/src/components/Footer.tsx`, `frontend/src/components/ProductCard.tsx`, `frontend/src/app/portal/portal.module.css`, `frontend/src/components/3d/VirtualShowroom3D.tsx`, xóa file chết | Toàn site nhất quán 1 hệ màu/typography/spacing; không còn thành phần mang cảm giác template AI cyber; 0 file component chết. |

---

### Phase 4 — Accessibility, CLS, SEO & Cổng QA Tự động (P2 & P3)

*Phụ thuộc: Phase 3 hoàn tất.*

| Task | Bug IDs | Mục tiêu & Hạng mục kỹ thuật | File tác động | Tiêu chí hoàn thành (Gate) |
|---|---|---|---|---|
| **4.1** | `BUG-018`, `BUG-019` | - Tăng tap target mobile trong `Navbar.tsx` lên `>= 44×44px`, thêm highlight `aria-current="page"` cho route đang mở.<br>- Thay toàn bộ loading fallback 1 dòng trên `/tai-khoan`, `/cart`, `/checkout`, `/tra-cuu-don-hang`, `/yeu-thich` bằng Skeleton giữ đúng chiều cao nội dung để kéo `CLS <= 0.05`. | `frontend/src/components/Navbar.tsx`, `frontend/src/app/tai-khoan/page.tsx`, `frontend/src/app/cart/page.tsx`, `frontend/src/app/tra-cuu-don-hang/page.tsx`, `frontend/src/app/yeu-thich/page.tsx` | Mobile `360×800` & `390×844` đạt 0 tap target nhỏ hơn `44px` trên Navbar; 100% route đạt `CLS <= 0.05`. |
| **4.2** | `BUG-020`, `BUG-022`, `BUG-023` | - Thêm `frontend/src/app/icon.svg` (hết 404 `/favicon.ico`).<br>- Thêm `frontend/src/app/not-found.tsx` tiếng Việt có CTA về `/` và `/products`.<br>- Thêm redirects `/login -> /tai-khoan` và `/register -> /tai-khoan?mode=register` trong `next.config.mjs`.<br>- Bổ sung `metadata.title` riêng biệt cho đủ 15/15 route (dùng `title.template` trong `layout.tsx`). | `frontend/src/app/icon.svg`, `frontend/src/app/not-found.tsx`, `frontend/next.config.mjs`, `frontend/src/app/layout.tsx`, wrappers/layouts của 10 client routes | 0 console 404 favicon; `/login` & `/register` redirect sạch; 15/15 route có `<title>` riêng biệt. |
| **4.3** | Toàn bộ (`TEST_MATRIX.md`) | - Thêm bộ Playwright E2E + visual/responsive regression test chạy trên 6 viewports + kiểm tra 0 console errors, 0 failed API requests, 0 overflow, 0 unnamed controls, `CLS <= 0.05`.<br>- Bổ sung Jest unit tests cho `ProductsService` (sort + filter DTO), `OrdersService` (UUID + idempotency + stock) và `OperationsService` (create product + RBAC). | `frontend/tests/e2e/*`, `backend/src/modules/**/*.spec.ts` | Toàn bộ unit test + E2E Playwright pass 100% trước khi merge lên `main`. |

---

## 3. Lệnh kiểm chứng tiêu chuẩn sau mỗi Phase

```bash
# Backend build & Prisma check
npm --prefix backend run build

# Frontend typecheck & production build
cd frontend && ./node_modules/.bin/tsc --noEmit && npm run build

# Docker compose validation (với biến test tạm)
POSTGRES_PASSWORD=local_check_only docker compose config -q

# Chạy lại Playwright audit across 6 viewports (từ TEST_MATRIX.md)
```
