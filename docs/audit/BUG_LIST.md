# Bug List – TechStore Full-Stack & UI/UX Audit

Danh sách đầy đủ **27 phát hiện** (25 lỗi **Đã xác nhận**, 2 mục **Nghi ngờ** cần xác minh lại sau khi backend hoạt động), được đánh số từ `BUG-001` đến `BUG-027` và sắp xếp theo mức độ nghiêm trọng (`P0` → `P1` → `P2` → `P3`).

Mọi mục đều có đầy đủ 13 trường bắt buộc theo chuẩn bàn giao cho Codex triển khai.

---

## Mức độ P0 – Critical / System Blockers

### BUG-001 — Frontend production thiếu `NEXT_PUBLIC_API_URL`, fallback về `http://localhost:5000/api`
- **Bug ID**: `BUG-001`
- **Phân loại xác minh**: Đã xác nhận (Confirmed)
- **Route**: `/`, `/products`, `/products/[slug]`, `/tai-khoan`, `/tai-khoan/don-hang`, `/yeu-thich`, `/checkout`, `/checkout/success`, `/tra-cuu-don-hang`, `/tra-cuu-bao-hanh`, `/portal`, `/admin`, `/compare`
- **Mức độ**: `P0`
- **Mô tả**: Biến môi trường `NEXT_PUBLIC_API_URL` (và `API_INTERNAL_URL`) không được cấu hình trên project Vercel frontend (`repo-h-wch3`), khiến cả SSR và CSR đều gửi request API tới `http://localhost:5000/api`, làm tê liệt hoàn toàn toàn bộ tính năng kết nối dữ liệu của website.
- **Steps to reproduce**:
  1. Mở `https://repo-h-wch3.vercel.app/` trên trình duyệt Chrome.
  2. Quan sát trang chủ và mở `/products`.
  3. Mở `/checkout` hoặc `/tai-khoan` (nhập email + mật khẩu bất kỳ, bấm *"Đăng nhập"*) với DevTools → Network mở sẵn.
  4. Kiểm tra chuỗi API URL trong JS chunk production `/_next/static/chunks/4-b8817e3dc7be18b6.js`.
- **Expected behavior**: Frontend gửi request đến HTTPS API domain của backend production (ví dụ `https://<backend-domain>/api/...`), trang chủ hiển thị danh mục & sản phẩm nổi bật, `/products` tải danh sách sản phẩm + facets, đăng nhập/tra cứu/checkout hoạt động bình thường.
- **Actual behavior**:
  - Trang chủ mất mục *"Mua theo danh mục"* và hiện *"Chưa kết nối được danh mục sản phẩm."*
  - `/products` hiện *"Chưa tải được danh mục và thương hiệu."* và *"Chưa thể tải danh sách sản phẩm. Vui lòng thử lại."*
  - `/products/noi-chien-khong-dau-philips-xxl-7-2l` hiện *"Chưa tải được sản phẩm"*.
  - Mọi client fetch (`/auth/login`, `/addons`, `/payments/bank-details`, `/orders/quote`, `/orders/:code`, `/warranty/lookup`, `/products/compare`, `/favorites`, `/auth/profile`) đều gọi `http://localhost:5000/api/...` và thất bại.
- **Screenshot hoặc bằng chứng**:
  - [`screenshots/home_1440x900.png`](./screenshots/home_1440x900.png)
  - [`screenshots/products_1440x900.png`](./screenshots/products_1440x900.png)
  - [`screenshots/product-detail_1440x900.png`](./screenshots/product-detail_1440x900.png)
  - [`screenshots/tai_khoan_login_error_1440x900.png`](./screenshots/tai_khoan_login_error_1440x900.png)
  - [`screenshots/checkout_quote_error_1440x900.png`](./screenshots/checkout_quote_error_1440x900.png)
  - Bằng chứng JS chunk live: `CHUNK /_next/static/chunks/4-b8817e3dc7be18b6.js => NEXT_PUBLIC_API_URL||"http://localhost:5000/api"`.
- **Console/network error**:
  - Console: `Failed to load resource: net::ERR_CONNECTION_REFUSED`
  - Network: `GET http://localhost:5000/api/addons`, `GET http://localhost:5000/api/payments/bank-details`, `POST http://localhost:5000/api/auth/login`, `POST http://localhost:5000/api/orders/quote`, `GET http://localhost:5000/api/warranty/lookup?...`, `GET http://localhost:5000/api/orders/TS-20261105-001?phone=0901234567`, `GET http://localhost:5000/api/products/compare?ids=c-1,c-2` — tất cả `net::ERR_CONNECTION_REFUSED`.
- **Root cause**: `frontend/src/lib/api.ts:1` gán mặc định `'http://localhost:5000/api'` khi `process.env.NEXT_PUBLIC_API_URL` undefined, và Vercel project `repo-h-wch3` chưa đặt `NEXT_PUBLIC_API_URL` trước khi build (Next.js inline `NEXT_PUBLIC_*` tại build time).
- **File source liên quan**:
  - `frontend/src/lib/api.ts:1-25`
  - `frontend/src/app/page.tsx:12-22`
  - `frontend/src/app/products/page.tsx:26-31`
  - `frontend/src/app/products/[slug]/page.tsx:17-47`
- **Phương án sửa**:
  1. Sau khi khôi phục backend HTTPS (`BUG-002`), cấu hình biến môi trường `NEXT_PUBLIC_API_URL=https://<live-api-domain>/api` (và `API_INTERNAL_URL` nếu cần) trên Vercel project `repo-h-wch3` (Production & Preview) rồi trigger rebuild.
  2. Trong `frontend/src/lib/api.ts`, thêm kiểm tra rõ ràng ở production (log cảnh báo server-side nếu `NEXT_PUBLIC_API_URL` trỏ `localhost` khi `NODE_ENV === 'production'`), thêm timeout (`AbortSignal.timeout(10000)`) để SSR không bị treo nếu backend chậm.
- **Acceptance criteria**:
  - JS bundle production không còn chứa `"http://localhost:5000/api"`.
  - Mở `/` và `/products` trên `https://repo-h-wch3.vercel.app/` tải thành công danh mục, thương hiệu và sản phẩm (HTTP 200 từ HTTPS API domain).
  - Không còn request nào trỏ tới `localhost:5000` trên DevTools Network ở bất kỳ route nào.

---

### BUG-002 — Backend deployments trên Vercel (`repo-h` & `repo-h-5wv1`) trả HTTP 500 `FUNCTION_INVOCATION_FAILED`
- **Bug ID**: `BUG-002`
- **Phân loại xác minh**: Đã xác nhận (Confirmed)
- **Route**: `https://repo-h.vercel.app/*`, `https://repo-h-5wv1.vercel.app/*` (`/`, `/api`, `/api/products`)
- **Mức độ**: `P0`
- **Mô tả**: Cả hai deployment backend trên Vercel đều build xanh nhưng khi nhận HTTP request thực tế đều crash với HTTP 500 `FUNCTION_INVOCATION_FAILED`, nên frontend không có backend production sống để kết nối.
- **Steps to reproduce**:
  1. Gửi `GET https://repo-h.vercel.app/api/products` và `GET https://repo-h-5wv1.vercel.app/api/products`.
- **Expected behavior**: Trả về `HTTP 200` cùng JSON `{ data: [...], pagination: {...} }`.
- **Actual behavior**: Trả về `HTTP 500` với body `A server error has occurred / FUNCTION_INVOCATION_FAILED`.
- **Screenshot hoặc bằng chứng**:
  - Probe trực tiếp:
    - `https://repo-h.vercel.app => HTTP 500 (FUNCTION_INVOCATION_FAILED)`
    - `https://repo-h.vercel.app/api/products => HTTP 500 (FUNCTION_INVOCATION_FAILED)`
    - `https://repo-h-5wv1.vercel.app/api/products => HTTP 500 (FUNCTION_INVOCATION_FAILED)`
- **Console/network error**: `HTTP 500 FUNCTION_INVOCATION_FAILED` trên cả 2 backend host.
- **Root cause**:
  1. `backend/src/main.ts:6-45` là ứng dụng NestJS chuẩn gọi `await app.listen(port)` — **không có Vercel serverless adapter** (`api/index.ts` hoặc `vercel.json` export Express handler), không tương thích trực tiếp với Vercel Functions runtime.
  2. Ngoài ra, theo `backend/src/modules/auth/jwt.strategy.ts:7-13`, `getJwtSecret()` sẽ throw `'Configure JWT_SECRET before starting the API'` ngay khi khởi tạo module nếu env `JWT_SECRET` thiếu hoặc ngắn hơn 32 ký tự ở `production`; đồng thời `PrismaService` cần `DATABASE_URL` kết nối PostgreSQL thật đã chạy `prisma migrate deploy` & `prisma:seed`, và `CORS_ORIGINS` phải bao gồm `https://repo-h-wch3.vercel.app`.
- **File source liên quan**:
  - `backend/src/main.ts:1-45`
  - `backend/src/modules/auth/jwt.strategy.ts:7-13`
  - `backend/src/modules/prisma/prisma.service.ts`
  - `backend/package.json`
- **Phương án sửa**:
  - **Phương án khuyến nghị (chuẩn NestJS)**: Triển khai `backend/` lên nền tảng container/Node server (Render / Railway / Fly.io / VPS với Docker) kèm PostgreSQL (Neon / Supabase / Render Postgres), chạy `npx prisma migrate deploy` + `npm run prisma:seed`, thiết lập đầy đủ `DATABASE_URL`, `JWT_SECRET` (>= 32 ký tự), `CORS_ORIGINS=https://repo-h-wch3.vercel.app`.
  - **Hoặc nếu bắt buộc chạy trên Vercel Serverless**: Tạo adapter `backend/api/index.ts` (cache `NestFactory.create(AppModule)` trên Express instance, gọi `app.init()` thay vì `app.listen()`, thêm `backend/vercel.json` rewrite mọi route vào `/api/index.ts`), cấu hình `DATABASE_URL` (connection pooling), `JWT_SECRET`, `CORS_ORIGINS` trên Vercel và bổ sung endpoint `GET /api/health` để kiểm tra DB connectivity.
- **Acceptance criteria**:
  - `GET https://<api-domain>/api/products` trả HTTP 200 với mảng sản phẩm thật từ PostgreSQL.
  - `GET https://<api-domain>/api/products/facets` trả HTTP 200 với đầy đủ `categories` và `brands`.
  - `OPTIONS` / `GET` từ origin `https://repo-h-wch3.vercel.app` trả header `Access-Control-Allow-Origin` hợp lệ.

---

### BUG-003 — Sản phẩm thêm từ Showroom 3D dùng ID giả không phải UUID và thiếu `variantId`, chắc chắn lỗi Checkout
- **Bug ID**: `BUG-003`
- **Phân loại xác minh**: Đã xác nhận (Confirmed)
- **Route**: `/showroom` → `/cart` → `/checkout`
- **Mức độ**: `P0`
- **Mô tả**: `VirtualShowroom3D.tsx` hardcode 6 sản phẩm với ID tĩnh không phải UUID (`p-robot`, `p-1`, `p-rog`, `p-tivi`, `p-fridge`, `p-2`) và không lưu `productId`/`variantId` thật từ database. Khi người dùng bấm *"Mua Sản Phẩm Này"* và sang `/checkout`, payload gửi lên backend sẽ chắc chắn bị reject HTTP 400 bởi validator `@IsUUID()`.
- **Steps to reproduce**:
  1. Mở `/showroom`.
  2. Bấm nút *"Mua Sản Phẩm Này"* trên sản phẩm đầu tiên (*Robot Hút Bụi Ecovacs Deebot T30 Pro Omni*).
  3. Kiểm tra `localStorage.getItem('techstore_cart')`.
  4. Đi đến `/checkout`, điền thông tin giao hàng và bấm *"Kiểm tra đơn hàng"*.
- **Expected behavior**: Showroom tải danh sách sản phẩm thật từ API (hoặc resolve theo `slug` từ `/api/products`), lưu đúng UUID `productId` (và `variantId` mặc định còn hàng nếu sản phẩm có biến thể), để Checkout tính giá và tạo đơn thành công.
- **Actual behavior**: `localStorage.techstore_cart` lưu `{"id":"p-robot","name":"Robot Hút Bụi Ecovacs Deebot T30 Pro Omni","slug":"robot-hut-bui-ecovacs-deebot-t30-pro-omni","price":18990000,"quantity":1}` (không có `productId` UUID, không có `variantId`). `/checkout` gửi `{ items: [{ productId: "p-robot", quantity: 1 }] }` vào `POST /api/orders/quote`, vi phạm `@IsUUID()` ở `OrderLineDto`.
- **Screenshot hoặc bằng chứng**:
  - [`screenshots/cart_populated_1440x900.png`](./screenshots/cart_populated_1440x900.png)
  - [`screenshots/checkout_quote_error_1440x900.png`](./screenshots/checkout_quote_error_1440x900.png)
  - Dữ liệu `localStorage` đo trực tiếp trên Chrome: `cartAfterShowroomAdd[0].id === "p-robot"`.
- **Console/network error**: Hiện bị `net::ERR_CONNECTION_REFUSED` trước khi đến server; khi API sống sẽ trả HTTP 400 `items.0.productId must be a UUID` (xác minh từ `backend/src/modules/orders/orders.dto.ts:45-47`).
- **Root cause**: `SHOWROOM_PRODUCTS` trong `VirtualShowroom3D.tsx:41-156` là mảng mock độc lập với database, và `handleAddToCart()` (`lines 844-857`) chỉ truyền `id: prod.id` (mock string) thay vì UUID từ API. Ngoài ra, 2 sản phẩm trong Showroom (`may-giat-say-panasonic-inverter-10kg`, `noi-chien-khong-dau-philips-xxl-7-2l`) có biến thể trong `seed.ts` nhưng Showroom không cho chọn hoặc gán `variantId`.
- **File source liên quan**:
  - `frontend/src/components/3d/VirtualShowroom3D.tsx:41-156`, `844-857`
  - `frontend/src/app/checkout/page.tsx:97`
  - `backend/src/modules/orders/orders.dto.ts:43-55`
  - `backend/prisma/seed.ts:202-286`
- **Phương án sửa**:
  1. Refactor `/showroom` để fetch dữ liệu thật từ `/products` (hoặc `/products/slug/:slug` theo danh sách cấu hình slug + model 3D mapping).
  2. Lấy `id` (UUID), `price`, `flashPrice`, `images`, `stock`, `variants` thật từ API; nếu sản phẩm có biến thể thì hiển thị bộ chọn biến thể ngay trên panel Showroom hoặc điều hướng *"Chọn phiên bản & mua"* tới `/products/${slug}`.
  3. Truyền đủ `{ id: variant?.id ?? product.id, productId: product.id, variantId: variant?.id, ... }` vào `addToCart`, đồng thời kiểm tra tồn kho trước khi thêm.
- **Acceptance criteria**:
  - `localStorage.techstore_cart` khi thêm từ `/showroom` luôn có `productId` là UUID hợp lệ khớp DB (và `variantId` UUID nếu có biến thể).
  - Luồng `/showroom` → bấm Mua → `/cart` → `/checkout` → *"Kiểm tra đơn hàng"* trả HTTP 200 quote hợp lệ và đặt đơn COD thành công trên staging.

---

## Mức độ P1 – High (Lỗi tính năng chính & Vỡ bố cục nghiêm trọng)

### BUG-004 — Trang `/compare` bị lỗi React stale closure: hiển thị `(0 sản phẩm)` và bảng rỗng khi API so sánh lỗi
- **Bug ID**: `BUG-004`
- **Phân loại xác minh**: Đã xác nhận (Confirmed)
- **Route**: `/compare`
- **Mức độ**: `P1`
- **Mô tả**: Khi người dùng đã chọn 2–4 sản phẩm so sánh trong `localStorage` và truy cập `/compare`, nếu request `GET /products/compare` thất bại, fallback client-side dùng biến state `items` cũ (`[]`) thay vì danh sách `list` vừa đọc, dẫn đến tiêu đề hiện *"Ma Trận So Sánh Sản Phẩm (0 sản phẩm)"* và bảng trống không có cột sản phẩm nào.
- **Steps to reproduce**:
  1. Thêm 2 sản phẩm cùng danh mục vào `localStorage.techstore_compare_products`.
  2. Truy cập `https://repo-h-wch3.vercel.app/compare`.
  3. Quan sát Navbar (hiện badge `2`), thanh `ComparisonBar` dưới đáy (hiện `2/4`), và phần thân bảng so sánh.
- **Expected behavior**: Nếu API `/products/compare` thành công thì hiển thị bảng đầy đủ từ server; nếu API lỗi thì fallback hiển thị đúng 2 sản phẩm từ `list` kèm thông số client và cảnh báo nhẹ.
- **Actual behavior**: Hiển thị *"Ma Trận So Sánh Sản Phẩm (0 sản phẩm)"*, bảng không có bất kỳ cột sản phẩm hay hàng thông số nào (chỉ còn 2 dòng label *"Giá niêm yết"* và *"Bảo hành chính hãng"*).
- **Screenshot hoặc bằng chứng**:
  - [`screenshots/compare_populated_1440x900.png`](./screenshots/compare_populated_1440x900.png)
  - [`screenshots/compare_populated_360x800.png`](./screenshots/compare_populated_360x800.png)
- **Console/network error**: `GET http://localhost:5000/api/products/compare?ids=c-1,c-2` → `net::ERR_CONNECTION_REFUSED`.
- **Root cause**: `frontend/src/app/compare/page.tsx:42-71`: trong `useEffect`, `setItems(list)` chưa commit khi `loadDetailedCompare` chạy, nên ở nhánh `catch` dòng 62 `setDetailedProducts(items)` và dòng 64 `items.forEach(...)` đọc closure cũ `items === []`. Ngoài ra, khi API trả 200 nhưng `res.products` rỗng (ví dụ ID cũ không còn tồn tại) cũng không xử lý fallback rõ ràng.
- **File source liên quan**: `frontend/src/app/compare/page.tsx:42-71`
- **Phương án sửa**: Truyền thẳng `list: CompareProduct[]` vào `loadDetailedCompare(list)` và dùng `list` (không dùng state `items`) trong nhánh `catch`; đồng thời hiển thị thông báo rõ nếu chỉ dùng dữ liệu cache cục bộ, và kiểm tra `res.products?.length` trước khi ghi đè.
- **Acceptance criteria**:
  - Khi offline/API lỗi với 2 sản phẩm trong `localStorage`, `/compare` hiển thị đủ 2 cột sản phẩm, tên, giá, ảnh, các hàng `specs` và checkbox *"Chỉ hiển thị điểm khác biệt"* lọc đúng các hàng khác nhau.

---

### BUG-005 — Showroom 3D vỡ bố cục và chồng lấn HUD nghiêm trọng trên mọi viewport (`360px` đến `1440px`)
- **Bug ID**: `BUG-005`
- **Phân loại xác minh**: Đã xác nhận (Confirmed)
- **Route**: `/showroom`
- **Mức độ**: `P1`
- **Mô tả**: Các lớp overlay `position: absolute` trên `VirtualShowroom3D` đè chồng lên nhau và đè kín không gian 3D trên hầu hết các kích thước màn hình:
  - Trên mobile (`360×800`, `390×844`): card thông tin sản phẩm (`left-6 max-w-sm w-full`) rộng `342px` đặt tại `left: 33px` (`right: 375px` > container `344px`), bị cắt mép phải, che ~90% canvas 3D, đè lên thanh nút trên cùng (*Bóc tách linh kiện 3D*, Audio, Wireframe), và 2 nút `<`/`>` đè trực tiếp lên ô thông số. Header thứ 2 của `/showroom` bị wrap 3 dòng lố chiều cao `h-16`.
  - Trên tablet (`768×1024`) và desktop (`1280×800`, `1440×900`): nút mũi tên trái `<` (`x: 33..79, y: 523..569`) đè thẳng lên cạnh trái card thông tin (`x: 41..425, y: 236..664`), che mất chữ `"Pin"`, `"Tốc độ vắt"`, `"Bảng điều khiển"`; thanh chọn sản phẩm dưới đáy (`bottom-5 left-1/2`) đè lên dòng hướng dẫn góc phải (`bottom-4 right-4`).
- **Steps to reproduce**:
  1. Mở `https://repo-h-wch3.vercel.app/showroom` lần lượt ở `360×800`, `390×844`, `768×1024`, `1280×800`, `1440×900`.
  2. Quan sát vùng giao nhau giữa nút `<` và card thông tin, giữa bottom dock và dòng hướng dẫn, và toàn bộ màn hình mobile.
- **Expected behavior**: Mô hình 3D luôn hiển thị rõ ràng, không bị card/nút đè lên; các nút điều hướng `<`/`>`, thanh công cụ 3D, panel thông số và danh sách chọn sản phẩm không bao giờ chồng lấn nhau trên bất kỳ viewport nào từ `360px` đến `1920px`.
- **Actual behavior**: Chồng lấn nghiêm trọng xác nhận bằng cả ảnh chụp và tọa độ DOM (`hudOverlapsPrev: true` tại `1440×900`; `leftHud.right = 375 > container.w = 344` tại `360×800`).
- **Screenshot hoặc bằng chứng**:
  - [`screenshots/showroom_360x800.png`](./screenshots/showroom_360x800.png)
  - [`screenshots/showroom_768x1024.png`](./screenshots/showroom_768x1024.png)
  - [`screenshots/showroom_1280x800.png`](./screenshots/showroom_1280x800.png)
  - [`screenshots/showroom_1440x900.png`](./screenshots/showroom_1440x900.png)
- **Console/network error**: Không có lỗi console riêng cho layout; là lỗi CSS positioning.
- **Root cause**: Toàn bộ UI trong `VirtualShowroom3D.tsx:862-1072` dùng `position: absolute` chồng lên cùng 1 hộp `h-[650px]` mà không tách vùng layout responsive (Grid/Flex) cho Canvas và Product Info Panel; đồng thời `showroom/page.tsx:35-82` render thêm một `<header>` thừa bên dưới `Navbar`.
- **File source liên quan**:
  - `frontend/src/app/showroom/page.tsx:32-91`
  - `frontend/src/components/3d/VirtualShowroom3D.tsx:861-1073`
- **Phương án sửa**:
  1. Xóa `<header>` trùng lặp trong `showroom/page.tsx` (dùng thanh sub-bar gọn hoặc breadcrumb trong trang thay vì lặp logo/giỏ hàng/VỀ TRANG CHỦ).
  2. Chuyển `VirtualShowroom3D` sang bố cục **2 cột trên desktop (`lg:grid lg:grid-cols-[minmax(0,1fr)_22rem]`)** và **xếp dọc trên mobile/tablet**: cột trái là Stage 3D sạch (chỉ chứa canvas + toolbar gọn + nút `<`/`>` nằm hoàn toàn trong vùng Stage + bottom strip chọn sản phẩm), cột phải (hoặc phía dưới trên mobile) là Panel thông tin sản phẩm, thông số kỹ thuật, chọn biến thể và nút mua hàng.
  3. Loại bỏ dòng helper hint đè ở góc phải dưới hoặc đặt gọn bên trong footer của Stage 3D.
- **Acceptance criteria**:
  - Kiểm tra tự động trên tất cả 6 viewport (`360×800` → `1920×1080`): 0 cặp element HUD/nút/card chồng lấn nhau; trên `360×800`, canvas 3D hiển thị tối thiểu `320px` chiều cao hoàn toàn thông thoáng không bị card che.

---

### BUG-006 — Showroom 3D và Product 3D Viewer không hỗ trợ tương tác cảm ứng (Touch Drag / Pinch-to-Zoom)
- **Bug ID**: `BUG-006`
- **Phân loại xác minh**: Đã xác nhận (Confirmed)
- **Route**: `/showroom`, `/products/[slug]` (tab Mô hình 3D)
- **Mức độ**: `P1`
- **Mô tả**: Cả `VirtualShowroom3D.tsx` và `Product3DCanvasViewer.tsx` chỉ gắn sự kiện chuột (`mousedown`, `mousemove`, `mouseup`, `wheel`) và không dùng `PointerEvent` hay `OrbitControls`, nên trên điện thoại/tablet người dùng không thể chạm kéo để xoay 360° hoặc chụm ngón tay để zoom.
- **Steps to reproduce**:
  1. Mở `/showroom` trên thiết bị cảm ứng hoặc DevTools Mobile Touch emulation (`360×800` / `390×844`).
  2. Chạm và kéo trên vùng canvas 3D để xoay sản phẩm hoặc pinch để zoom.
- **Expected behavior**: Kéo 1 ngón tay xoay camera mượt 360°, pinch 2 ngón zoom in/out mượt mà, có damping tự nhiên.
- **Actual behavior**: Canvas không phản hồi thao tác cảm ứng (`touchstart`/`touchmove`/`pointerdown` không được lắng nghe).
- **Screenshot hoặc bằng chứng**: Xác minh từ source code `VirtualShowroom3D.tsx:732-735` và `Product3DCanvasViewer.tsx:180-183` (chỉ có `mousedown`/`mousemove`/`mouseup`/`wheel`).
- **Console/network error**: Không có.
- **Root cause**: Tự viết mouse-only orbit handler thủ công thay vì dùng `OrbitControls` chính thức của `three/examples/jsm/controls/OrbitControls.js` (vốn đã tích hợp sẵn trong package `three@^0.186.1` của dự án).
- **File source liên quan**:
  - `frontend/src/components/3d/VirtualShowroom3D.tsx:702-736`
  - `frontend/src/components/3d/Product3DCanvasViewer.tsx:142-184`
- **Phương án sửa**: Thay bộ orbit thủ công bằng `OrbitControls` từ `three/examples/jsm/controls/OrbitControls.js` (`enableDamping = true`, `minDistance`, `maxDistance`, `touch-action: none` trên canvas) cho cả Showroom và Product 3D Viewer.
- **Acceptance criteria**: Kéo bằng chuột trên desktop và kéo bằng touch trên mobile (`360×800`, `390×844`) đều xoay được camera; pinch/wheel zoom hoạt động trong giới hạn `minDistance`–`maxDistance` và không cuộn nhầm trang khi đang tương tác trên canvas.

---

### BUG-007 — Nhiều lỗi state & tài nguyên WebGL trong `VirtualShowroom3D`: Wireframe phá Exploded View, Fullscreen không resize canvas, rò rỉ GPU/AudioContext
- **Bug ID**: `BUG-007`
- **Phân loại xác minh**: Đã xác nhận (Confirmed)
- **Route**: `/showroom`
- **Mức độ**: `P1`
- **Mô tả**: Khi tương tác trực tiếp các nút chức năng trên `/showroom`, xác nhận 5 lỗi WebGL/React liên hoàn:
  1. Bật **Bóc tách linh kiện 3D** rồi bấm **Wireframe** → trạng thái bóc tách bị reset về thu gọn (`explodedStillActiveAfterWireframe: 0`).
  2. Bấm **Toàn màn hình** → khung chứa mở ra `1440×900` nhưng `<canvas>` WebGL vẫn đứng yên ở `1406×748` (`canvasInFs: 1406×748` vs `containerInFs: 1440×900`).
  3. Đổi sang sản phẩm khác (ví dụ Nồi chiên màu Amber Gold `0xf59e0b`) → vòng neon trên bệ đứng vẫn mãi là màu xanh Cyan của sản phẩm 0.
  4. `buildProductModel` xóa mesh cũ bằng `containerGroup.remove(...)` nhưng **không `dispose()` geometry & material**, gây rò rỉ bộ nhớ GPU mỗi lần đổi sản phẩm/wireframe.
  5. `playCyberSound` khởi tạo `new AudioContext()` mới mỗi lần bấm nút và không bao giờ đóng (rò rỉ AudioContext); `THREE.Clock` phát cảnh báo deprecated trên console; `isAutoRotate` bị stale closure không có nút bật/tắt.
- **Steps to reproduce**:
  1. Mở `/showroom` ở `1440×900`.
  2. Bấm *"BÓC TÁCH LINH KIỆN 3D"* → nút đổi thành *"THU GỌN LINH KIỆN"*.
  3. Bấm nút Wireframe (icon hộp lập phương) → quan sát nút lập tức nhảy ngược về *"BÓC TÁCH LINH KIỆN 3D"* và mô hình sập lại.
  4. Bấm nút Toàn màn hình → kiểm tra kích thước `<canvas>` so với container fullscreen.
  5. Chuyển qua sản phẩm 5 (*Nồi Chiên Không Dầu Philips*) → quan sát vòng neon dưới đế vẫn là màu cyan thay vì vàng cam.
- **Expected behavior**: Wireframe chỉ bật/tắt thuộc tính `wireframe` trên material hiện tại mà không làm mất trạng thái Exploded View; Fullscreen cập nhật `camera.aspect` và `renderer.setSize` qua `ResizeObserver`; màu ánh sáng/bệ đồng bộ theo sản phẩm (nếu dùng); tài nguyên GPU và AudioContext được quản lý sạch sẽ.
- **Actual behavior**: Đã tái hiện 100% trên Chrome (`explodedLabelAfterClick: 1` → `explodedStillActiveAfterWireframe: 0`; `canvasInFs: 1406×748` trong `containerInFs: 1440×900`).
- **Screenshot hoặc bằng chứng**:
  - [`screenshots/showroom_exploded_1440x900.png`](./screenshots/showroom_exploded_1440x900.png)
  - [`screenshots/showroom_wireframe_1440x900.png`](./screenshots/showroom_wireframe_1440x900.png)
  - [`screenshots/showroom_product_5_1440x900.png`](./screenshots/showroom_product_5_1440x900.png)
- **Console/network error**: Warning: `THREE.Clock: This module has been deprecated. Please use THREE.Timer instead.`
- **Root cause**:
  - `VirtualShowroom3D.tsx:794-799`: `useEffect` phụ thuộc `[selectedIndex, isWireframe]` nên bấm Wireframe gọi lại `buildProductModel` và `setIsExploded(false)`.
  - `VirtualShowroom3D.tsx:769-777`: chỉ lắng nghe `window.resize`, không dùng `ResizeObserver` trên `mountRef` khi `isFullscreen` đổi CSS size.
  - `VirtualShowroom3D.tsx:656`: `ringMat` chỉ tạo một lần trong `useEffect(..., [])`.
  - `VirtualShowroom3D.tsx:244-246`: không gọi `.geometry.dispose()` / `.material.dispose()`.
  - `VirtualShowroom3D.tsx:198`: `new AudioContext()` mỗi lần gọi thay vì tái sử dụng 1 ref (và nên mặc định tắt âm thanh `false`).
- **File source liên quan**: `frontend/src/components/3d/VirtualShowroom3D.tsx:195-248`, `654-661`, `739-825`
- **Phương án sửa**:
  1. Tách `useEffect` build model chỉ phụ thuộc `[selectedIndex]`; Wireframe chỉ duyệt `materialsRef.current` để set `mat.wireframe = isWireframe`.
  2. Dùng `ResizeObserver` quan sát `mountRef.current` để tự động resize camera & renderer khi toggle Fullscreen hoặc thay đổi layout.
  3. Viết helper `disposeObject3D(group)` giải phóng toàn bộ geometry/material/texture trước khi chuyển model và khi unmount.
  4. Thay `THREE.Clock` bằng `performance.now()` / `THREE.Timer`; lưu `isAutoRotate` vào ref kèm nút bật/tắt; mặc định tắt âm thanh (hoặc bỏ hẳn hiệu ứng beep).
- **Acceptance criteria**:
  - Bật Exploded View rồi bật/tắt Wireframe: trạng thái Exploded View giữ nguyên.
  - Toggle Fullscreen: `canvas.clientWidth === container.clientWidth` và `canvas.clientHeight === container.clientHeight` trong vòng 100ms.
  - Không có warning `THREE.Clock` trong console; `renderer.info.memory.geometries` không tăng dần sau 20 lần chuyển sản phẩm.

---

### BUG-008 — Mô hình 3D thô sơ không đúng thực tế sản phẩm & ảnh Robot Ecovacs bị gắn nhầm ảnh bo mạch điện tử
- **Bug ID**: `BUG-008`
- **Phân loại xác minh**: Đã xác nhận (Confirmed)
- **Route**: `/showroom`, `/products/[slug]`, `/cart`, dữ liệu seed backend
- **Mức độ**: `P1`
- **Mô tả**:
  1. Toàn bộ 6 mô hình 3D trong Showroom đều là các khối hình học nguyên thủy (`BoxGeometry`, `CylinderGeometry`, `TorusGeometry`) không có texture, hình dáng sơ sài (máy giặt giống hộp phát sáng tím, nồi chiên giống trụ đen có đĩa vàng).
  2. `Product3DCanvasViewer.tsx` dùng trên trang `/products/[slug]` nhận prop `productName` nhưng **bỏ qua hoàn toàn**, hiển thị cùng một khối hộp đen cho mọi sản phẩm; hơn nữa `useEffect(..., [autoRotate])` (`line 223`) hủy và tạo lại toàn bộ `WebGLRenderer` khi bấm nút *"TỰ XOAY"* / *"DỪNG"*, làm mất màu và góc xoay hiện tại.
  3. Ảnh đại diện của *Robot Hút Bụi Ecovacs Deebot T30 Pro Omni* ở cả `VirtualShowroom3D.tsx:50` và `backend/prisma/seed.ts:92,368,372` (`https://images.unsplash.com/photo-1518770660439-4636190af475`) là **ảnh cận cảnh bo mạch điện tử màu xanh**, hoàn toàn sai với sản phẩm robot hút bụi!
- **Steps to reproduce**:
  1. Mở `/showroom` và xem thumbnail sản phẩm đầu tiên dưới dock, sau đó thêm vào giỏ và xem tại `/cart`.
  2. Chuyển lần lượt qua Máy giặt (`index 1`) và Nồi chiên (`index 5`) để xem hình khối 3D.
  3. Đọc `Product3DCanvasViewer.tsx:18-136, 223`.
- **Expected behavior**: Hình ảnh sản phẩm đúng với thực tế sản phẩm; mô hình 3D dùng file `.glb`/`.gltf` tối ưu (Draco) đúng từng sản phẩm hoặc chỉ bật tab 3D cho sản phẩm có asset 3D thật; đổi `autoRotate` chỉ cập nhật ref mà không recreate WebGL context.
- **Actual behavior**: Ảnh Robot hút bụi hiện bo mạch xanh (xem `cart_populated_1440x900.png` & `showroom_1440x900.png`); 3D chỉ là khối hộp/trụ đơn giản không texture; `Product3DCanvasViewer` dùng chung 1 khối hộp cho mọi sản phẩm và recreate renderer khi toggle auto-rotate.
- **Screenshot hoặc bằng chứng**:
  - [`screenshots/cart_populated_1440x900.png`](./screenshots/cart_populated_1440x900.png) (thấy rõ ảnh bo mạch)
  - [`screenshots/showroom_product_1_1440x900.png`](./screenshots/showroom_product_1_1440x900.png)
  - [`screenshots/showroom_product_5_1440x900.png`](./screenshots/showroom_product_5_1440x900.png)
- **Console/network error**: Không có (ảnh Unsplash trả 200 nhưng sai nội dung).
- **Root cause**: Dùng URL Unsplash placeholder không kiểm duyệt nội dung trong `seed.ts` & `VirtualShowroom3D.tsx`, và dựng hình khối procedural tạm thời thay vì asset `.glb` thật.
- **File source liên quan**:
  - `frontend/src/components/3d/VirtualShowroom3D.tsx:41-156`, `242-599`
  - `frontend/src/components/3d/Product3DCanvasViewer.tsx:18-136`, `223`
  - `frontend/src/components/product-detail/Product360Viewer.tsx:47`
  - `backend/prisma/seed.ts:92`, `368`, `372`
- **Phương án sửa**:
  1. Thay URL ảnh `photo-1518770660439-4636190af475` trong `seed.ts` (và toàn bộ ảnh stock không khớp sản phẩm) bằng ảnh sản phẩm đúng loại (hoặc lưu local trong `frontend/public/images/products/`).
  2. Thêm trường `model3dUrl` (tùy chọn) vào `Product` hoặc cấu hình asset `.glb` thật theo slug; chỉ hiển thị tab *"Mô hình 3D"* trên `Product360Viewer` khi sản phẩm có `model3dUrl` thực tế.
  3. Sửa `Product3DCanvasViewer.tsx` lưu `autoRotate` vào `useRef` để không recreate `WebGLRenderer` khi bật/tắt tự xoay.
- **Acceptance criteria**:
  - Mọi sản phẩm trong catalog và Showroom đều có ảnh đúng loại thiết bị.
  - Không sản phẩm nào hiển thị khối hộp giả chung cho mọi mặt hàng; toggle tự xoay không reset màu/góc nhìn hay tạo WebGL context mới.

---

### BUG-009 — `/tai-khoan` hiển thị giao diện đã đăng nhập từ `localStorage` chưa xác thực khi API lỗi mạng
- **Bug ID**: `BUG-009`
- **Phân loại xác minh**: Đã xác nhận (Confirmed)
- **Route**: `/tai-khoan`
- **Mức độ**: `P1`
- **Mô tả**: Khi có object `techstore_session` trong `localStorage` (ví dụ token cũ/giả lập hoặc backend đang lỗi 5xx/mất kết nối), `/tai-khoan` vẫn render đầy đủ dashboard đã đăng nhập (*Tài khoản*, *Sổ địa chỉ*, *Đổi mật khẩu*, *Đăng xuất*) ngay cả khi `GET /auth/profile` thất bại, trái ngược với `/portal` vốn bắt buộc xác thực `/auth/profile` thành công.
- **Steps to reproduce**:
  1. Đặt một session giả/hết hạn vào `localStorage.techstore_session`.
  2. Truy cập `https://repo-h-wch3.vercel.app/tai-khoan` (khi `/auth/profile` thất bại vì lỗi mạng hoặc 500).
  3. So sánh với hành vi khi truy cập `/portal` bằng cùng session đó.
- **Expected behavior**: Hiển thị trạng thái xác thực phiên hoặc thông báo rõ *"Không thể xác minh phiên đăng nhập do lỗi kết nối"* kèm nút *Thử lại* / *Đăng xuất*, thay vì render UI tài khoản với form đổi mật khẩu và sổ địa chỉ lỗi.
- **Actual behavior**: `/tai-khoan` hiện đầy đủ UI tài khoản đã đăng nhập (`Khách mua thử · buyer@techstore.vn`), chỉ báo lỗi ở khung con *"Không thể tải sổ địa chỉ. Tải lại"* (`tai_khoan_stale_session_1440x900.png`).
- **Screenshot hoặc bằng chứng**:
  - [`screenshots/tai_khoan_stale_session_1440x900.png`](./screenshots/tai_khoan_stale_session_1440x900.png)
  - Interactive test JSON: `staleBuyerAccount.showsAuthenticatedShellDespiteApiDown: true`.
- **Console/network error**: `GET http://localhost:5000/api/auth/profile` & `GET http://localhost:5000/api/auth/addresses` → `net::ERR_CONNECTION_REFUSED`.
- **Root cause**: `frontend/src/app/tai-khoan/page.tsx:248-259` gán `setUser(stored); setReady(true);` ngay lập tức từ `localStorage` và trong `.catch` chỉ xóa session khi `error instanceof ApiError && error.status === 401`, bỏ qua các lỗi mạng/5xx khác.
- **File source liên quan**: `frontend/src/app/tai-khoan/page.tsx:245-262`
- **Phương án sửa**: Thêm state `sessionError` ở `AccountPage`: nếu `/auth/profile` lỗi 401 thì `clearSession()` về form đăng nhập; nếu lỗi mạng/5xx thì hiện banner cảnh báo mất kết nối phiên với nút *"Thử kết nối lại"* và *"Đăng xuất"* thay vì tự động gọi `/auth/addresses` và cho thao tác form đổi mật khẩu.
- **Acceptance criteria**:
  - Khi `/auth/profile` trả 401 → xóa `localStorage` và quay về form Đăng nhập.
  - Khi `/auth/profile` lỗi mạng/5xx → hiển thị trạng thái lỗi xác minh phiên rõ ràng, không gửi thêm request `/auth/addresses` vô ích.

---

### BUG-010 — Trang `/products` thiếu hoàn toàn tính năng Sắp xếp (Sort) ở cả Frontend và Backend
- **Bug ID**: `BUG-010`
- **Phân loại xác minh**: Đã xác nhận (Confirmed)
- **Route**: `/products` và `GET /api/products`
- **Mức độ**: `P1`
- **Mô tả**: Trang danh sách sản phẩm không có bộ chọn sắp xếp (*Mới nhất*, *Giá tăng dần*, *Giá giảm dần*, *Đánh giá cao nhất*), và backend `ProductsService.findAll` hardcode thứ tự `ORDER BY "createdAt" DESC, id`.
- **Steps to reproduce**:
  1. Truy cập `https://repo-h-wch3.vercel.app/products`.
  2. Tìm điều khiển sắp xếp sản phẩm trên trang.
  3. Kiểm tra `ProductsController.findAll` và `ProductsService.findAll`.
- **Expected behavior**: Có dropdown/segmented sort trên `/products` hỗ trợ ít nhất: *Mới nhất*, *Giá thấp đến cao*, *Giá cao đến thấp*, *Đánh giá cao nhất*, đồng bộ với URL query `?sort=...` và được backend thực thi trong SQL theo giá thực tế (tính cả flash sale).
- **Actual behavior**: `hasSortControl: false` trên DOM live; `backend/src/modules/products/products.service.ts:80` khóa cứng `ORDER BY "createdAt" DESC, id`.
- **Screenshot hoặc bằng chứng**:
  - [`screenshots/products_1440x900.png`](./screenshots/products_1440x900.png)
  - Interactive test JSON: `searchResult.hasSortControl: false`.
- **Console/network error**: Không có.
- **Root cause**: Tính năng sắp xếp chưa được triển khai ở cả UI (`products/page.tsx`) lẫn API (`products.controller.ts`, `products.service.ts`).
- **File source liên quan**:
  - `frontend/src/app/products/page.tsx:18`, `40-128`
  - `backend/src/modules/products/products.controller.ts:19-46`
  - `backend/src/modules/products/products.service.ts:5-17`, `62-81`
- **Phương án sửa**:
  1. Backend: Thêm `sort?: 'newest' | 'price_asc' | 'price_desc' | 'rating_desc'` vào `ProductQueryDto`, whitelist chặt trong switch để build `Prisma.sql` `ORDER BY` (dùng `COALESCE(fs."salePrice", p.price)` cho sort theo giá và `COALESCE(r.rating, 0)` cho sort theo đánh giá).
  2. Frontend: Thêm `sort` vào `filterNames` trong `products/page.tsx`, hiển thị thanh toolbar phía trên lưới sản phẩm chứa tổng số kết quả + dropdown *"Sắp xếp theo"* giữ nguyên toàn bộ filter & reset `page=1` khi đổi sort.
- **Acceptance criteria**: Chọn từng tiêu chí sort cập nhật URL `?sort=...`, giữ nguyên filter hiện tại, và trả thứ tự sản phẩm chính xác theo giá hiệu lực / đánh giá / ngày tạo.

---

### BUG-011 — Khu vực vận hành `/portal` & `/admin` thiếu tính năng tạo sản phẩm mới và luồng redirect `/admin` chưa chính xác
- **Bug ID**: `BUG-011`
- **Phân loại xác minh**: Đã xác nhận (Confirmed)
- **Route**: `/portal`, `/admin`, `/tai-khoan`, `backend/src/modules/operations/*`
- **Mức độ**: `P1`
- **Mô tả**:
  1. Trong `OperationsPortal.tsx` (`InventoryView`, lines 282-344) và `operations.controller.ts`, nhân viên/admin chỉ có thể **sửa sản phẩm có sẵn** (`PATCH /operations/products/:id`) và điều chỉnh tồn kho — **không có endpoint hay form tạo mới sản phẩm** (cũng như tạo biến thể SKU mới).
  2. Trang `/admin` (`OperationsPortal adminOnly`) khi chưa đăng nhập hiện link *"Đến trang tài khoản"* trỏ `/tai-khoan` (không truyền `?next=/admin`), và `AuthForm` (`tai-khoan/page.tsx:34`) luôn chuyển hướng cứng mọi `role !== 'CUSTOMER'` sang `/portal`, kể cả khi Admin vào từ `/admin`.
- **Steps to reproduce**:
  1. Mở `/admin` khi chưa đăng nhập → kiểm tra `href` của nút *"Đến trang tài khoản"*.
  2. Kiểm tra `OperationsPortal.tsx` (`InventoryView`) và `operations.controller.ts`.
- **Expected behavior**: Quản trị viên/nhân viên có thể tạo mới sản phẩm (kèm SKU, danh mục, thương hiệu, giá, công suất, ảnh, thông số, biến thể) ngay trong tab *Kho & sản phẩm*; truy cập `/admin` chưa đăng nhập sẽ link `/tai-khoan?next=/admin` và sau khi đăng nhập tài khoản `ADMIN` sẽ quay đúng về `/admin`.
- **Actual behavior**: Không có route/form tạo sản phẩm; nút gate ở `/admin` trỏ `/tai-khoan` không có `next`, và `AuthForm` bỏ qua `next` đối với `ADMIN`/`STAFF`.
- **Screenshot hoặc bằng chứng**:
  - [`screenshots/admin_1440x900.png`](./screenshots/admin_1440x900.png)
  - [`screenshots/portal_1440x900.png`](./screenshots/portal_1440x900.png)
- **Console/network error**: Không có.
- **Root cause**: `operations.controller.ts` chỉ implement `PATCH products/:id` (chưa có `POST products`); `OperationsPortal.tsx:133` hardcode `href="/tai-khoan"`; `tai-khoan/page.tsx:34` kiểm tra `if (session.user.role !== 'CUSTOMER') router.replace('/portal')` trước khi kiểm tra `next`.
- **File source liên quan**:
  - `frontend/src/app/portal/OperationsPortal.tsx:132-134`, `282-344`
  - `frontend/src/app/tai-khoan/page.tsx:33-36`
  - `backend/src/modules/operations/operations.controller.ts:56-86`
  - `backend/src/modules/operations/operations.service.ts`
- **Phương án sửa**:
  1. Thêm `POST /api/operations/products` (với DTO validation đầy đủ: `name`, `slug`, `sku`, `categoryId`, `brandId`, `price`, `stock`, `powerWatts`, `warrantyMonths`, `images`, `specs`, `variants`) và form *"Thêm sản phẩm mới"* trong `InventoryView`.
  2. Trong `OperationsPortal.tsx:133`, đổi link thành `href={adminOnly ? '/tai-khoan?next=/admin' : '/tai-khoan?next=/portal'}`; trong `tai-khoan/page.tsx:34`, tôn trọng `next` hợp lệ trước khi fallback `/portal`.
- **Acceptance criteria**:
  - Admin có thể tạo mới sản phẩm từ `/portal` (tab *Kho & sản phẩm*) và thấy sản phẩm xuất hiện ngay trên `/products`.
  - Admin đi từ `/admin` → đăng nhập tại `/tai-khoan?next=/admin` → được chuyển về đúng `/admin`.

---

### BUG-012 — `/tai-khoan/don-hang` thiếu ánh xạ trạng thái `OPEN` của yêu cầu bảo hành
- **Bug ID**: `BUG-012`
- **Phân loại xác minh**: Đã xác nhận (Confirmed — code verified)
- **Route**: `/tai-khoan/don-hang`
- **Mức độ**: `P1`
- **Mô tả**: Schema Prisma định nghĩa `enum WarrantyRequestStatus { OPEN, IN_PROGRESS, RESOLVED }`, nhưng bản đồ dịch tiếng Việt `WARRANTY_STATUS` trên trang đơn hàng khách hàng chỉ có `PENDING`, `IN_PROGRESS`, `RESOLVED`, `REJECTED` — thiếu `OPEN`.
- **Steps to reproduce**:
  1. So sánh `backend/prisma/schema.prisma:337-341` với `frontend/src/app/tai-khoan/don-hang/page.tsx:23-25`.
  2. Khi khách tạo yêu cầu bảo hành mới (mặc định `status = OPEN` trong DB) và xem mục *"Yêu cầu bảo hành"* tại `/tai-khoan/don-hang`.
- **Expected behavior**: Hiển thị nhãn tiếng Việt *"Mới tiếp nhận"* (hoặc *"Chờ xử lý"*) đồng nhất với `OperationsPortal.tsx:54` (`OPEN: 'Mới tiếp nhận'`).
- **Actual behavior**: Fallback `WARRANTY_STATUS[request.status] ?? request.status` hiển thị nguyên chuỗi enum tiếng Anh thô `"OPEN"`.
- **Screenshot hoặc bằng chứng**: Xác minh đối chiếu trực tiếp `backend/prisma/schema.prisma:337-341` vs `frontend/src/app/tai-khoan/don-hang/page.tsx:23-25, 162`.
- **Console/network error**: Không có.
- **Root cause**: Không dùng chung hằng số trạng thái bảo hành giữa `tai-khoan/don-hang/page.tsx` và `OperationsPortal.tsx` (hoặc `lib/orders.ts`).
- **File source liên quan**:
  - `frontend/src/app/tai-khoan/don-hang/page.tsx:23-25`, `162`
  - `frontend/src/lib/orders.ts`
  - `backend/prisma/schema.prisma:337-341`
- **Phương án sửa**: Chuyển `WARRANTY_REQUEST_STATUS` về `frontend/src/lib/orders.ts` với đủ `{ OPEN: 'Mới tiếp nhận', IN_PROGRESS: 'Đang xử lý', RESOLVED: 'Đã xử lý' }` và import dùng chung ở cả `tai-khoan/don-hang/page.tsx` lẫn `OperationsPortal.tsx`.
- **Acceptance criteria**: Yêu cầu bảo hành ở trạng thái `OPEN` hiển thị *"Mới tiếp nhận"* trên cả trang khách hàng và trang vận hành.

---

## Mức độ P2 – Medium (UX, Conversion, Accessibility, Responsive, CLS)

### BUG-013 — `/checkout` gọi 2 API thất bại ngay cả khi giỏ hàng trống
- **Bug ID**: `BUG-013`
- **Phân loại xác minh**: Đã xác nhận (Confirmed)
- **Route**: `/checkout`
- **Mức độ**: `P2`
- **Mô tả**: Dù giỏ hàng trống (`current.length === 0`) và trang chỉ hiển thị *"Giỏ hàng trống"*, `useEffect` trên `/checkout` vẫn gọi `GET /addons` và `GET /payments/bank-details`, tạo ra 2 lỗi network + 2 console errors trên cả 6 viewport.
- **Steps to reproduce**: Xóa giỏ hàng, mở `https://repo-h-wch3.vercel.app/checkout`, quan sát DevTools Console & Network.
- **Expected behavior**: Khi `current.length === 0`, return sớm khỏi `useEffect` và không gọi API addons/addresses/bank-details.
- **Actual behavior**: 2 request `GET /addons` và `GET /payments/bank-details` luôn bắn ra và fail trên mọi viewport.
- **Screenshot hoặc bằng chứng**: [`screenshots/checkout_1440x900.png`](./screenshots/checkout_1440x900.png); crawl JSON báo 2 console error + 2 failed request trên `checkout` ở cả 6/6 viewport.
- **Console/network error**: `GET http://localhost:5000/api/addons` & `GET http://localhost:5000/api/payments/bank-details` → `net::ERR_CONNECTION_REFUSED`.
- **Root cause**: `frontend/src/app/checkout/page.tsx:55-70` thiếu guard `if (current.length === 0) return;` trước các lệnh `fetchApi` / `fetchWithSession`.
- **File source liên quan**: `frontend/src/app/checkout/page.tsx:55-70`
- **Phương án sửa**: Thêm `if (current.length === 0) return;` ngay sau `setCart(current);`.
- **Acceptance criteria**: Mở `/checkout` khi giỏ trống có 0 API calls và 0 console errors.

---

### BUG-014 — Bộ lọc `/products` mở sẵn chiếm hết màn hình mobile, URL rác tham số rỗng và thiếu validate khoảng giá/công suất
- **Bug ID**: `BUG-014`
- **Phân loại xác minh**: Đã xác nhận (Confirmed)
- **Route**: `/products`
- **Mức độ**: `P2`
- **Mô tả**:
  1. `<details open>` luôn mở sẵn trên mobile (`360×800`, `390×844`), chiếm ~560px chiều cao khiến người dùng phải cuộn hết màn hình đầu tiên mới thấy sản phẩm.
  2. Bấm *"Áp dụng"* bằng HTML GET form đẩy hàng loạt tham số rỗng lên URL (`/products?search=...&categoryId=&brandSlug=&minPrice=5000000&maxPrice=2000000&minPower=&maxPower=&minRating=`).
  3. Nhập `minPrice > maxPrice` (ví dụ `5000000` > `2000000`) không được validate trước khi gửi, khiến backend ném 400 và UI hiển thị thông báo chung *"Chưa thể tải danh sách sản phẩm."*
- **Steps to reproduce**:
  1. Mở `/products` ở `360×800` → quan sát chiều cao khung Bộ lọc.
  2. Nhập `minPrice = 5000000`, `maxPrice = 2000000`, bấm *"Áp dụng"* → xem URL và thông báo.
- **Expected behavior**: Bộ lọc thu gọn mặc định trên `< 1024px` (hoặc mở dạng drawer có badge số filter đang bật); URL chỉ chứa tham số có giá trị; kiểm tra `min <= max` trước khi lọc và báo lỗi inline rõ ràng.
- **Actual behavior**: Khung bộ lọc mở sẵn đẩy toàn bộ kết quả ra ngoài viewport `360×800`; URL chứa đầy param rỗng; không có validate `min <= max`.
- **Screenshot hoặc bằng chứng**:
  - [`screenshots/products_360x800.png`](./screenshots/products_360x800.png)
  - Interactive test JSON: `filterSubmitResult.url: "...&categoryId=&brandSlug=&minPrice=5000000&maxPrice=2000000&minPower=&maxPower=&minRating="`.
- **Console/network error**: Không có.
- **Root cause**: `frontend/src/app/products/page.tsx:47-100` dùng static `<details open>` + native `<form method="get">` thay vì Client Filter Component tối ưu responsive & validation.
- **File source liên quan**: `frontend/src/app/products/page.tsx:46-100`
- **Phương án sửa**: Tách `ProductFilters` client component: thu gọn mặc định trên `< lg` (mở sẵn trên `>= lg`), lọc sạch empty query params bằng `router.push`, validate `minPrice <= maxPrice` & `minPower <= maxPower` với thông báo lỗi cụ thể, và hiển thị active filter chips có nút `×` để gỡ nhanh từng điều kiện.
- **Acceptance criteria**: Ở `360×800`, lưới sản phẩm hiển thị ngay trong màn hình đầu tiên; URL lọc sạch không có param rỗng; nhập `minPrice > maxPrice` hiện lỗi inline rõ ràng.

---

### BUG-015 — `ComparisonBar` đè lên Showroom 3D & Footer, vẫn hiện thừa trên `/compare`, và `body pb-12` tạo khoảng trống chết trên mọi trang
- **Bug ID**: `BUG-015`
- **Phân loại xác minh**: Đã xác nhận (Confirmed)
- **Route**: Toàn bộ trang (`layout.tsx`), đặc biệt `/compare` và `/showroom`
- **Mức độ**: `P2`
- **Mô tả**:
  1. `ComparisonBar` (`fixed bottom-0 z-40`) render toàn cục trong `RootLayout`, không ẩn khi đang ở `/compare` (dư thừa), `/showroom` (che kín bottom product dock và nút *"Mua Sản Phẩm Này"* trên `360×800`), `/checkout`, `/portal`, `/admin`.
  2. Khi có sản phẩm so sánh, thanh `ComparisonBar` (cao ~90–160px) che khuất các liên kết ở `Footer`.
  3. Ngược lại, khi **không** có sản phẩm so sánh, `body` vẫn giữ `pb-12` (`48px`), để lại một dải màu xám trống vô nghĩa phía dưới Footer trên tất cả các trang.
- **Steps to reproduce**:
  1. Quan sát phần đáy bên dưới Footer ở `home_1440x900.png` (dải xám trống 48px).
  2. Thêm 2 sản phẩm so sánh, mở `/compare` và `/showroom` (ở `360×800` và `1440×900`).
- **Expected behavior**: `ComparisonBar` tự ẩn trên `/compare`, `/checkout`, `/showroom`, `/portal`, `/admin`; bỏ `pb-12` cố định trên `<body>` và chỉ chừa padding hoặc dùng nút thu gọn/mở rộng thanh so sánh để không che Footer.
- **Actual behavior**: `ComparisonBar` che nút mua hàng trên `/showroom@360x800` và che link Footer trên `/compare`; mọi trang đều dư dải `pb-12` dưới Footer.
- **Screenshot hoặc bằng chứng**:
  - [`screenshots/showroom_with_comparebar_360x800.png`](./screenshots/showroom_with_comparebar_360x800.png)
  - [`screenshots/compare_populated_1440x900.png`](./screenshots/compare_populated_1440x900.png)
  - [`screenshots/home_1440x900.png`](./screenshots/home_1440x900.png) (dải `pb-12` dưới Footer)
- **Console/network error**: Không có.
- **Root cause**: `ComparisonBar.tsx` không kiểm tra `usePathname()`; `layout.tsx:27` hardcode `pb-12` trên `<body>`.
- **File source liên quan**:
  - `frontend/src/components/comparison/ComparisonBar.tsx:9-25`
  - `frontend/src/app/layout.tsx:27-32`
- **Phương án sửa**: Dùng `usePathname()` trong `ComparisonBar` để return `null` trên `['/compare', '/checkout', '/showroom', '/portal', '/admin']` (và prefix con); xóa `pb-12` trên `<body>` ở `layout.tsx` và thêm khả năng thu gọn thanh so sánh thành nút pill nhỏ gọn.
- **Acceptance criteria**: Không có dải trống dưới Footer khi chưa so sánh; `ComparisonBar` không xuất hiện trên `/compare`, `/showroom`, `/checkout`, `/portal`, `/admin`.

---

### BUG-016 — Vi phạm Accessibility & điều hướng trên `/showroom`: 2 `<main>`, 2 `<header>`, 7 nút icon thiếu `aria-label`, `<a href>` reload trang
- **Bug ID**: `BUG-016`
- **Phân loại xác minh**: Đã xác nhận (Confirmed)
- **Route**: `/showroom`
- **Mức độ**: `P2`
- **Mô tả**:
  1. `showroom/page.tsx` bọc `<header>` và `<main>` bên trong `RootLayout` vốn đã có `<header>` (`Navbar`) và `<main>`, tạo ra **2 `<main>`** và **2 `<header>`** lồng nhau (vi phạm WCAG 1.3.1 / HTML landmark semantics).
  2. 7 phần tử tương tác chỉ có icon trên `VirtualShowroom3D` (`Volume`, `Wireframe`, `Reset Camera`, `Fullscreen`, `Info <a>`, `Prev`, `Next`) chỉ có thuộc tính `title`, **không có `aria-label`**, khiến screen reader đọc tên rỗng.
  3. Nút xem chi tiết (`VirtualShowroom3D.tsx:1003`) dùng `<a href="/products/...">` thay vì Next.js `<Link>`, gây hard page reload.
- **Steps to reproduce**: Mở `/showroom`, chạy kiểm tra DOM landmarks (`document.querySelectorAll('main').length`, `header`) và kiểm tra accessible name của 7 nút icon.
- **Expected behavior**: Đúng 1 `<main>`, 1 `<header>`, mọi nút icon có `aria-label` tiếng Việt rõ ràng (và `aria-pressed` cho toggle), link chi tiết dùng Next.js `<Link>`.
- **Actual behavior**: `landmarks: { mains: 2, headers: 2 }`, `unnamedInteractive: 7`.
- **Screenshot hoặc bằng chứng**: Crawl JSON (`showroom@1440x900` & `showroom@360x800`), [`screenshots/showroom_1440x900.png`](./screenshots/showroom_1440x900.png).
- **Console/network error**: Không có.
- **Root cause**: `showroom/page.tsx:35,85` dùng thẻ `<header>` và `<main>` trong khi đã nằm trong `RootLayout`; `VirtualShowroom3D.tsx:884-1033` thiếu `aria-label`.
- **File source liên quan**:
  - `frontend/src/app/showroom/page.tsx:35-90`
  - `frontend/src/components/3d/VirtualShowroom3D.tsx:884-1033`
- **Phương án sửa**: Đổi `<main>` trong `showroom/page.tsx` thành `<div>`/`<section>`, bỏ `<header>` trùng; thêm `aria-label` và `aria-pressed` cho toàn bộ 7 nút/link; thay `<a href>` bằng `<Link href>`.
- **Acceptance criteria**: Audit DOM trên `/showroom` báo `mains: 1`, `headers: 1`, `unnamedInteractive: 0`.

---

### BUG-017 — Lỗi Accessibility, logic số lượng & không đồng nhất thiết kế trên `/cart`
- **Bug ID**: `BUG-017`
- **Phân loại xác minh**: Đã xác nhận (Confirmed)
- **Route**: `/cart`
- **Mức độ**: `P2`
- **Mô tả**:
  1. Khi giỏ hàng trống (`cart/page.tsx:32`), trang dùng `<h2>` và **không có thẻ `<h1>` nào** (`h1: []`).
  2. Khi giỏ có hàng (`cart/page.tsx:99-105`), nút xóa `Trash2` chỉ có `title="Xoá khỏi giỏ"`, thiếu `aria-label`.
  3. Dòng *"Tạm tính (`{cart.length}` món)"* (`line 119`) đếm số dòng sản phẩm khác nhau thay vì tổng số lượng sản phẩm (ví dụ 1 sản phẩm × 2 cái vẫn hiện *"1 món"* trong khi Navbar hiện badge `2`).
  4. Nút `+` tăng số lượng (`line 87`) không có giới hạn trên theo tồn kho (`maxStock`).
  5. Dùng hệ class cũ (`container`, `bg-blue-600`, `text-red-600`, `border-gray-200`) lệch tông với phần còn lại của site (`max-w-7xl`, `bg-blue-700`, `border-slate-200`).
- **Steps to reproduce**:
  1. Mở `/cart` lúc trống → kiểm tra `document.querySelectorAll('h1').length === 0`.
  2. Thêm 1 SP từ `/showroom`, mở `/cart`, bấm `+` lên số lượng 2 → thấy Navbar hiện `2` nhưng tóm tắt vẫn hiện *"Tạm tính (1 món)"*.
- **Expected behavior**: Luôn có đúng 1 `<h1>`; nút xóa có `aria-label="Xóa <tên sản phẩm> khỏi giỏ"`; tóm tắt hiển thị tổng số sản phẩm (`sum(quantity)`); chuẩn hóa design token giống toàn hệ thống.
- **Actual behavior**: `h1: []` khi trống; tổng món không khớp số lượng thực tế; nút xóa thiếu `aria-label`.
- **Screenshot hoặc bằng chứng**: [`screenshots/cart_1440x900.png`](./screenshots/cart_1440x900.png), [`screenshots/cart_populated_1440x900.png`](./screenshots/cart_populated_1440x900.png).
- **Console/network error**: Không có.
- **Root cause**: `cart/page.tsx` được giữ lại từ phiên bản cũ hơn và chưa đồng bộ với chuẩn A11y/design system mới.
- **File source liên quan**: `frontend/src/app/cart/page.tsx:26-142`, `frontend/src/lib/cart-store.ts:58-65`
- **Phương án sửa**: Đổi `<h2>` thành `<h1>` ở empty state; thêm `aria-label` cho nút xóa; tính `totalUnits = cart.reduce((s, i) => s + i.quantity, 0)`; giới hạn max quantity (100 hoặc theo `stock` lưu kèm / đồng bộ API); chuẩn hóa container `max-w-7xl` và palette `slate`/`blue-700`.
- **Acceptance criteria**: `/cart` ở cả trạng thái trống & có hàng đều có `h1: 1`, `unnamedInteractive: 0`, tổng số lượng khớp badge Navbar.

---

### BUG-018 — Tap targets trên Navbar mobile nhỏ hơn chuẩn chạm tối thiểu `44×44px`
- **Bug ID**: `BUG-018`
- **Phân loại xác minh**: Đã xác nhận (Confirmed)
- **Route**: Tất cả các trang ở viewport `360×800` và `390×844`
- **Mức độ**: `P2`
- **Mô tả**: Trên mobile, 4 nút tiện ích ở góc phải Navbar (*So sánh*, *Yêu thích*, *Đăng nhập*, *Giỏ hàng*) chỉ có kích thước **`33×33px`**, và 4 đường link điều hướng chính (*Sản phẩm*, *Tra cứu đơn*, *Bảo hành*, *Showroom 3D*) chỉ có chiều cao **`16px`** — rất dễ bấm nhầm trên màn hình cảm ứng.
- **Steps to reproduce**: Mở bất kỳ trang nào ở viewport `360×800`, đo `getBoundingClientRect()` của các link/nút trong `Navbar`.
- **Expected behavior**: Mọi interactive target trên mobile đạt tối thiểu `44×44px` (hoặc tối thiểu cao `40–44px` với khoảng cách thoáng).
- **Actual behavior**: 4 icon link đo `33×33px`; 4 nav link đo `54×16px`–`67×16px`; tổng 16–26 tap target dưới chuẩn trên mỗi trang mobile.
- **Screenshot hoặc bằng chứng**: [`screenshots/home_360x800.png`](./screenshots/home_360x800.png); crawl JSON (`smallTaps(360)`).
- **Console/network error**: Không có.
- **Root cause**: `Navbar.tsx:42` dùng `px-2 py-2` cho icon `17px` (= `33px`) và `Navbar.tsx:80-85` đặt các `<Link>` không có padding dọc (`py-0`).
- **File source liên quan**: `frontend/src/components/Navbar.tsx:42-86`
- **Phương án sửa**: Đặt `min-h-11 min-w-11` (`44×44px`) cho 4 nút tiện ích trên mobile; đặt `py-2.5` (và `aria-current="page"` theo `usePathname()`) cho các link điều hướng chính.
- **Acceptance criteria**: Trên `360×800` và `390×844`, toàn bộ nút/link trong `Navbar` có chiều cao `>= 44px` (icon utility `>= 44×44px`) mà không gây horizontal overflow.

---

### BUG-019 — Cumulative Layout Shift (CLS) vượt ngưỡng tốt trên `/tai-khoan?mode=register` (`0.1076`), `/cart`, `/tai-khoan`, `/tra-cuu-don-hang`
- **Bug ID**: `BUG-019`
- **Phân loại xác minh**: Đã xác nhận (Confirmed)
- **Route**: `/tai-khoan?mode=register` (`CLS=0.1076` @ `360×800`, `0.0786` @ `390×844`), `/cart` (`0.0517`), `/tai-khoan` (`0.0362`), `/tra-cuu-don-hang` (`0.0343`)
- **Mức độ**: `P2`
- **Mô tả**: Khi trang mới mở trên mobile, các component CSR/Suspense hiển thị một dòng loading nhỏ (`<p>Đang tải tài khoản…</p>` cao ~100px), kéo Footer lên giữa màn hình rồi đẩy giật Footer xuống dưới ngay khi React hydrate form/nội dung.
- **Steps to reproduce**: Mở `/tai-khoan?mode=register` ở `360×800` và đo `PerformanceObserver({ type: 'layout-shift' })`.
- **Expected behavior**: `CLS < 0.05` (tối ưu `< 0.02`) trên mọi trang và mọi viewport.
- **Actual behavior**: `CLS = 0.1076` trên `/tai-khoan?mode=register@360x800` (vượt ngưỡng "Good" `0.10` của Core Web Vitals).
- **Screenshot hoặc bằng chứng**: Kết quả đo `PerformanceObserver` thực tế trên Chrome (crawl JSON).
- **Console/network error**: Không có.
- **Root cause**: `tai-khoan/page.tsx:264`, `cart/page.tsx:22`, `tra-cuu-don-hang/page.tsx:68`, `checkout/page.tsx:125` dùng fallback text 1 dòng thay vì khung skeleton có `min-h` tương đương chiều cao nội dung thật.
- **File source liên quan**:
  - `frontend/src/app/tai-khoan/page.tsx:264`
  - `frontend/src/app/cart/page.tsx:22`
  - `frontend/src/app/tra-cuu-don-hang/page.tsx:68`
  - `frontend/src/app/checkout/page.tsx:125`
- **Phương án sửa**: Thay các fallback text 1 dòng bằng Skeleton card có `min-h-[420px]` (tương đương form đăng nhập/đăng ký, giỏ hàng, form tra cứu) hoặc render cấu trúc khung sẵn trước khi hydrate.
- **Acceptance criteria**: Đo lại CLS trên Chrome ở tất cả 6 viewport cho 20 routes: 100% route đạt `CLS <= 0.05`.

---

### BUG-020 — Thiếu trang 404 tiếng Việt tùy biến, thiếu redirect cho `/login` & `/register`, và `/products/[slug]` trả HTTP 200 khi lỗi kết nối
- **Bug ID**: `BUG-020`
- **Phân loại xác minh**: Đã xác nhận (Confirmed)
- **Route**: `/login`, `/register`, `/products/[slug]`, mọi URL không tồn tại
- **Mức độ**: `P2`
- **Mô tả**:
  1. Không có `frontend/src/app/not-found.tsx`, nên mọi đường dẫn không tồn tại (bao gồm `/login` và `/register` từ phiên bản cũ) hiển thị trang 404 tiếng Anh mặc định của Next.js (*"404 | This page could not be found."*) không có nút quay về trang chủ.
  2. Trên `/products/[slug]`, khi API lỗi kết nối (không phải `ApiError 404`), trang trả HTTP `200` với thông báo *"Chưa tải được sản phẩm"* — cần phân biệt rõ hoặc xử lý retry tốt hơn sau khi API ổn định.
- **Steps to reproduce**: Mở `https://repo-h-wch3.vercel.app/login` và `https://repo-h-wch3.vercel.app/register`.
- **Expected behavior**: `/login` tự chuyển hướng về `/tai-khoan`, `/register` tự chuyển hướng về `/tai-khoan?mode=register`; mọi URL sai khác hiển thị trang `not-found.tsx` tiếng Việt thân thiện với nút về Trang chủ và Danh mục sản phẩm.
- **Actual behavior**: Trả trang 404 tiếng Anh thô của Next.js.
- **Screenshot hoặc bằng chứng**: [`screenshots/legacy-login-404_1440x900.png`](./screenshots/legacy-login-404_1440x900.png), [`screenshots/product-404_1440x900.png`](./screenshots/product-404_1440x900.png).
- **Console/network error**: HTTP 404 trên `/login`, `/register`.
- **Root cause**: Chưa tạo `frontend/src/app/not-found.tsx` và chưa khai báo redirect `/login`, `/register` trong `frontend/next.config.mjs`.
- **File source liên quan**: `frontend/next.config.mjs`, `frontend/src/app/` (thiếu `not-found.tsx`)
- **Phương án sửa**: Thêm `redirects()` trong `next.config.mjs` cho `/login -> /tai-khoan` và `/register -> /tai-khoan?mode=register`; tạo `frontend/src/app/not-found.tsx` tiếng Việt chuẩn TechStore.
- **Acceptance criteria**: `/login` redirect 307/308 sang `/tai-khoan`; `/register` redirect sang `/tai-khoan?mode=register`; `/duong-dan-sai` trả HTTP 404 với UI tiếng Việt có nút về `/` và `/products`.

---

### BUG-021 — Phân mảnh hệ thống thiết kế (3 theme rời rạc), Trang chủ/Footer sơ sài và 3 component chết trong repo
- **Bug ID**: `BUG-021`
- **Phân loại xác minh**: Đã xác nhận (Confirmed)
- **Route**: Toàn site (`/`, `/portal`, `/showroom`, `/cart`, `/compare`)
- **Mức độ**: `P2`
- **Mô tả**:
  1. Website có 3 nhận diện màu/style rời rạc: Storefront (Blue-700/Slate), Cart & Compare (Blue-600/Red-600/Gray), Operations Portal (Forest Green `#11664f`), Showroom 3D (Cyberpunk Neon Cyan-Purple `#06b6d4`/`#a855f7`).
  2. Trang chủ & Footer thiếu thông tin thương mại điện tử tối thiểu (dải cam kết chính hãng/bảo hành/giao lắp, hotline, địa chỉ, chính sách đổi trả); Hero để trống một nửa nền đen khi không có ảnh.
  3. Tồn tại 3 component chết không được sử dụng: `Hero3DScene.tsx`, `TiltCard3D.tsx`, `AccessoryBundleCard.tsx`.
- **Steps to reproduce**: So sánh trực tiếp các ảnh chụp `home_1440x900.png`, `portal_1440x900.png`, `showroom_1440x900.png`, `cart_populated_1440x900.png`.
- **Expected behavior**: Một design system nhất quán theo chuẩn Modern Premium E-commerce (chi tiết tại `UI_UX_REPORT.md`); không để code chết gây nhiễu bảo trì.
- **Actual behavior**: 3 phong cách thị giác xung đột nhau; Footer chỉ có 4 link đơn lẻ.
- **Screenshot hoặc bằng chứng**: [`screenshots/home_1440x900.png`](./screenshots/home_1440x900.png), [`screenshots/portal_1440x900.png`](./screenshots/portal_1440x900.png), [`screenshots/showroom_1440x900.png`](./screenshots/showroom_1440x900.png).
- **Console/network error**: Không có.
- **Root cause**: Code được ghép từ nhiều giai đoạn (3D cyber demo, storefront cũ, household operations portal mới) mà chưa hợp nhất design tokens.
- **File source liên quan**:
  - `frontend/src/app/globals.css`, `frontend/src/app/page.tsx`, `frontend/src/components/Footer.tsx`
  - `frontend/src/app/portal/portal.module.css`
  - `frontend/src/app/showroom/page.tsx`, `frontend/src/components/3d/VirtualShowroom3D.tsx`
  - `frontend/src/components/3d/Hero3DScene.tsx`, `frontend/src/components/3d/TiltCard3D.tsx`, `frontend/src/components/product-detail/AccessoryBundleCard.tsx`
- **Phương án sửa**: Hợp nhất design tokens (theo mục 4 của `UI_UX_REPORT.md`), nâng cấp Hero + Trust Strip + Footer chuẩn bán lẻ điện máy, chuyển Showroom & Portal về cùng ngôn ngữ thiết kế với TechStore, và dọn bỏ 3 component chết (hoặc tích hợp `AccessoryBundleCard` vào `/products/[slug]` nếu phù hợp).
- **Acceptance criteria**: Toàn bộ các trang dùng chung hệ màu, radius, container `max-w-7xl`, button style; không còn component không sử dụng trong `frontend/src/components/`.

---

## Mức độ P3 – Low (SEO, Metadata, Polish & Consistency)

### BUG-022 — Thiếu `favicon.ico` / App Icon trả HTTP 404 gây lỗi console
- **Bug ID**: `BUG-022`
- **Phân loại xác minh**: Đã xác nhận (Confirmed)
- **Route**: `/favicon.ico` (ảnh hưởng lần tải đầu trên toàn site)
- **Mức độ**: `P3`
- **Mô tả**: Website không có file `favicon.ico` hoặc `app/icon.svg` / `app/icon.tsx`, khiến trình duyệt nhận `HTTP 404` khi tải icon tab và ghi 1 console error.
- **Steps to reproduce**: Gửi `GET https://repo-h-wch3.vercel.app/favicon.ico` hoặc mở trang chủ trong tab ẩn danh mới.
- **Expected behavior**: Trả `HTTP 200` với icon thương hiệu TechStore.
- **Actual behavior**: `HTTP/2 404` và console ghi `Failed to load resource: the server responded with a status of 404 ()`.
- **Screenshot hoặc bằng chứng**: `curl -sSI https://repo-h-wch3.vercel.app/favicon.ico` → `HTTP/2 404`; crawl JSON `home@360x800` console error.
- **Console/network error**: `Failed to load resource: the server responded with a status of 404 ()`.
- **Root cause**: Không có file icon trong `frontend/src/app/` hay `frontend/public/`.
- **File source liên quan**: `frontend/src/app/` (cần thêm `icon.svg` hoặc `favicon.ico`).
- **Phương án sửa**: Tạo `frontend/src/app/icon.svg` (biểu tượng TechStore tối giản sắc nét) để Next.js tự sinh favicon chuẩn.
- **Acceptance criteria**: `GET /favicon.ico` hoặc `<link rel="icon">` trả HTTP 200, 0 console error 404 khi tải trang chủ.

---

### BUG-023 — 10 route client-side thiếu `<title>` riêng, lặp lại title trang chủ
- **Bug ID**: `BUG-023`
- **Phân loại xác minh**: Đã xác nhận (Confirmed)
- **Route**: `/cart`, `/checkout`, `/checkout/success`, `/compare`, `/yeu-thich`, `/tai-khoan`, `/tai-khoan/don-hang`, `/tra-cuu-don-hang`, `/tra-cuu-bao-hanh`, `/showroom`
- **Mức độ**: `P3`
- **Mô tả**: Cả 10 route trên đều là `'use client'` page trực tiếp nên không export `metadata`, kế thừa nguyên title trang chủ `TechStore - Thiết Bị Công Nghệ & Điện Gia Dụng Chính Hãng`, làm kém SEO và khó phân biệt khi mở nhiều tab.
- **Steps to reproduce**: Mở lần lượt từng route và kiểm tra `document.title`.
- **Expected behavior**: Mỗi route có title riêng rõ ràng (ví dụ `Giỏ hàng – TechStore`, `Thanh toán – TechStore`, `Showroom 3D – TechStore`, `Tài khoản – TechStore`).
- **Actual behavior**: Tất cả 10 route trả cùng chuỗi `TechStore - Thiết Bị Công Nghệ & Điện Gia Dụng Chính Hãng`.
- **Screenshot hoặc bằng chứng**: Crawl JSON (`audit.title` của 10 route).
- **Console/network error**: Không có.
- **Root cause**: Các file `page.tsx` khai báo `'use client'` ở dòng 1 nên không export `metadata` của Next.js App Router (trong khi `/portal/page.tsx` và `/admin/page.tsx` tách wrapper server component nên có title riêng!).
- **File source liên quan**: 10 file `page.tsx` nêu trên hoặc thêm `layout.tsx` / server wrapper cho từng route.
- **Phương án sửa**: Thêm `metadata = { title: '...' }` qua server `page.tsx` wrapper (giống cách `/portal/page.tsx` đã làm) hoặc `layout.tsx` nhẹ cho từng route; thiết lập `title: { template: '%s | TechStore', default: '...' }` trong `frontend/src/app/layout.tsx`.
- **Acceptance criteria**: 15/15 route frontend có `document.title` duy nhất và khớp nội dung trang.

---

### BUG-024 — Thiếu phương thức thanh toán VNPAY trên `/checkout` dù backend & SEO metadata đều hỗ trợ/quảng cáo
- **Bug ID**: `BUG-024`
- **Phân loại xác minh**: Đã xác nhận (Confirmed)
- **Route**: `/checkout`
- **Mức độ**: `P3`
- **Mô tả**: `layout.tsx:10,14` quảng cáo *"cổng VNPAY/MoMo"*, `checkout/success/page.tsx:93` xử lý `['MOMO', 'VNPAY']`, và backend có đầy đủ `VnpayService` + `PaymentsController` (`vnpay/return`, `vnpay/ipn`), nhưng `checkout/page.tsx:14,18-22` chỉ cho chọn `COD`, `BANK_TRANSFER`, `MOMO` (thiếu `VNPAY`).
- **Steps to reproduce**: Mở `/checkout` khi có hàng trong giỏ và xem mục *"Phương thức thanh toán"*.
- **Expected behavior**: Đồng nhất giữa metadata, checkout UI và backend (hoặc thêm tùy chọn `VNPAY` khi backend bật cấu hình VNPAY, hoặc gỡ quảng cáo VNPAY nếu chủ đích chưa mở).
- **Actual behavior**: Chỉ hiện 3 lựa chọn (`Tiền mặt khi nhận hàng`, `Chuyển khoản ngân hàng`, `Ví MoMo`).
- **Screenshot hoặc bằng chứng**: [`screenshots/checkout_quote_error_1440x900.png`](./screenshots/checkout_quote_error_1440x900.png).
- **Console/network error**: Không có.
- **Root cause**: `frontend/src/app/checkout/page.tsx:14-22` chỉ khai báo `type Payment = 'COD' | 'BANK_TRANSFER' | 'MOMO'`.
- **File source liên quan**: `frontend/src/app/checkout/page.tsx:14-22`, `frontend/src/app/layout.tsx:10-14`, `backend/src/modules/payments/*`
- **Phương án sửa**: Cung cấp endpoint `GET /api/payments/methods` trả các phương thức đang được cấu hình thực tế trên backend (COD, BANK_TRANSFER, MOMO, VNPAY) để `/checkout` render động và khớp 100% với cấu hình môi trường.
- **Acceptance criteria**: Các cổng thanh toán hiển thị trên `/checkout` khớp chính xác với danh sách cổng hoạt động ở backend và mô tả trong metadata.

---

### BUG-025 — Trang chủ hardcode chỉ hiển thị 3 danh mục (`gia-dung`, `dien-lanh`, `smart-home`), ẩn Tivi, Laptop & Phụ kiện
- **Bug ID**: `BUG-025`
- **Phân loại xác minh**: Đã xác nhận (Confirmed — code verified)
- **Route**: `/`
- **Mức độ**: `P3`
- **Mô tả**: `frontend/src/app/page.tsx:8,18,20` lọc cứng `const household = new Set(['gia-dung', 'dien-lanh', 'smart-home'])`, khiến 3 danh mục có thật trong `seed.ts` (`tivi-am-thanh`, `laptop-gaming`, `phu-kien`) và các sản phẩm flagship Sony Bravia / ASUS ROG (vốn đang bày trong Showroom 3D!) bị ẩn khỏi trang chủ.
- **Steps to reproduce**: Đọc `frontend/src/app/page.tsx:8-21` và đối chiếu với `backend/prisma/seed.ts:108-166`.
- **Expected behavior**: Hiển thị tất cả danh mục đang có sản phẩm publish (hoặc danh mục gốc từ backend) mà không lọc cứng bằng slug tĩnh; khi Admin tạo danh mục mới trong `/portal` (*Danh mục & ưu đãi*), danh mục đó xuất hiện được trên trang chủ.
- **Actual behavior**: Mọi danh mục ngoài 3 slug hardcode (kể cả danh mục mới do Admin tạo!) đều bị ẩn khỏi mục *"Mua theo danh mục"* trên trang chủ.
- **Screenshot hoặc bằng chứng**: Code verified `frontend/src/app/page.tsx:8-21`.
- **Console/network error**: Không có.
- **Root cause**: Hardcode `household` Set trong `HomePage`.
- **File source liên quan**: `frontend/src/app/page.tsx:8-22`, `frontend/src/app/portal/OperationsPortal.tsx:486-507`
- **Phương án sửa**: Bỏ lọc cứng `household` Set; hiển thị tất cả danh mục gốc có sản phẩm đang publish (hoặc sắp xếp theo ưu tiên cấu hình từ backend).
- **Acceptance criteria**: Khi Admin tạo danh mục mới và có sản phẩm publish, danh mục đó hiển thị tự động trên `/` và `/products`.

---

## Các lỗi Nghi ngờ (Suspected — cần xác minh lại sau khi Backend sống)

### BUG-026 [Nghi ngờ] — Chuyển đổi `@Query` kiểu `number` trong `ProductsController.findAll` có nguy cơ sinh `NaN` gây HTTP 400
- **Bug ID**: `BUG-026`
- **Phân loại xác minh**: Nghi ngờ (Suspected — chưa kiểm thử được trên live do `BUG-002`)
- **Route**: `GET /api/products`
- **Mức độ**: `P2`
- **Mô tả**: `ProductsController.findAll` khai báo nhiều `@Query('minPrice') minPrice?: number`, `@Query('page') page?: number` dạng primitive thay vì class DTO có `@IsOptional() @Type(() => Number)`. Khi kết hợp với global `ValidationPipe({ transform: true })` trong `main.ts:21-26`, nếu NestJS ép kiểu tham số rỗng `""` hoặc `undefined` thành `NaN`, kiểm tra `!Number.isFinite(value)` ở `ProductsService.findAll:39` sẽ trả HTTP 400 `'Bộ lọc hoặc số trang không hợp lệ'`.
- **Steps to reproduce**: Sau khi khôi phục backend, gọi `GET /api/products?minPrice=&page=1` và `GET /api/products`.
- **Expected behavior**: Trả HTTP 200; các tham số rỗng được bỏ qua an toàn.
- **Actual behavior**: Chưa thể xác minh trực tiếp trên production vì backend đang HTTP 500 (`BUG-002`).
- **Screenshot hoặc bằng chứng**: Phân tích source code `backend/src/modules/products/products.controller.ts:19-46` và `backend/src/modules/products/products.service.ts:34-43`.
- **Console/network error**: Chưa ghi nhận live.
- **Root cause**: Thiếu DTO class `ListProductsQueryDto` với `@Transform` xử lý chuỗi rỗng và `@Type(() => Number)`.
- **File source liên quan**:
  - `backend/src/modules/products/products.controller.ts:19-46`
  - `backend/src/modules/products/products.service.ts:34-43`
- **Phương án sửa**: Chuyển toàn bộ query params của `GET /api/products` sang `ListProductsQueryDto` sử dụng `class-validator` + `class-transformer` (chuyển `''` thành `undefined` trước khi ép `Number`), kèm unit test Jest cho các edge case query rỗng / âm / `min > max`.
- **Acceptance criteria**: `GET /api/products`, `GET /api/products?minPrice=&maxPrice=`, `GET /api/products?page=1&limit=20` đều trả HTTP 200; `minPrice > maxPrice` trả HTTP 400 có message rõ ràng.

---

### BUG-027 [Nghi ngờ] — Nguy cơ Hydration mismatch do gọi `Date.now()` trong render Flash Sale & chưa đồng bộ giá/tồn kho trên `/cart`
- **Bug ID**: `BUG-027`
- **Phân loại xác minh**: Nghi ngờ (Suspected — cần dữ liệu flash sale live để tái hiện)
- **Route**: `/`, `/products`, `/products/[slug]`, `/cart`
- **Mức độ**: `P2`
- **Mô tả**: `ProductCard.tsx:39` và `DetailActions.tsx:30` tính `new Date(product.flashSaleEndsAt).getTime() > Date.now()` trực tiếp trong hàm render, có thể gây React hydration mismatch (#418/#425) nếu thời điểm SSR và client lệch nhau qua mốc hết giờ Flash sale; đồng thời `/cart` hiển thị giá từ `localStorage` mà không kiểm tra lại giá/tồn kho mới nhất từ API.
- **Steps to reproduce**: Tạo một Flash sale sắp hết hạn (hoặc có sản phẩm trong giỏ đã thay đổi giá/hết tồn ở backend) rồi mở `/`, `/products/[slug]`, `/cart`.
- **Expected behavior**: Backend trả cờ `isFlashSaleActive` hoặc đồng bộ thời gian an toàn sau mount; `/cart` cảnh báo nếu giá hoặc tồn kho sản phẩm trong giỏ vừa thay đổi.
- **Actual behavior**: Chưa thể tái hiện trên production do backend đang lỗi `BUG-001`/`BUG-002`.
- **Screenshot hoặc bằng chứng**: Phân tích source code `frontend/src/components/ProductCard.tsx:39`, `frontend/src/app/products/[slug]/DetailActions.tsx:30`, `frontend/src/app/cart/page.tsx:13-20`.
- **Console/network error**: Chưa ghi nhận live.
- **Root cause**: Gọi `Date.now()` trực tiếp trong render path của Client Component được SSR trước.
- **File source liên quan**:
  - `frontend/src/components/ProductCard.tsx:39`
  - `frontend/src/app/products/[slug]/DetailActions.tsx:30`
  - `frontend/src/app/cart/page.tsx:13-25`
- **Phương án sửa**: Trả `isFlashSaleActive: boolean` trực tiếp từ `ProductsService` (tính theo server clock lúc query) và chỉ dùng `useEffect` timer trên client để ẩn badge khi hết hạn; ở `/cart` gọi nhẹ API xác thực giá/tồn nếu cần hoặc cảnh báo rõ khi giá cập nhật tại `/checkout`.
- **Acceptance criteria**: 0 React hydration warnings trên console với sản phẩm có Flash sale; thay đổi giá/tồn ở backend được phản ánh chính xác khi khách vào giỏ/checkout.
