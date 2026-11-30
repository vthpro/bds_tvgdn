# Triển khai Cloudflare Pages + Workers + D1 + R2

## Chuẩn bị

Chủ website cần tài khoản Cloudflare và quyền quản lý Pages, D1, R2, Zero Trust Access. Không đưa token vào mã nguồn hoặc commit `.dev.vars`. Kiểm tra điều khoản và hạn mức hiện tại trong dashboard trước khi tạo tài nguyên. Một số dịch vụ có free tier nhưng có thể yêu cầu thiết lập billing; hướng dẫn này không tự kích hoạt hoặc chi tiêu.

Tài liệu chính thức:

- https://developers.cloudflare.com/pages/functions/advanced-mode/
- https://developers.cloudflare.com/pages/functions/bindings/
- https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/
- https://developers.cloudflare.com/d1/wrangler-commands/
- https://developers.cloudflare.com/r2/objects/download-objects/

## 1. Build và kiểm thử local

```powershell
npm run build
npm run check
npm test
npm run dev
```

Kiểm tra desktop 1440×900 và mobile 390×844: tìm kiếm, bộ lọc, mở chi tiết, phóng ảnh, gọi/Zalo, tạo/sửa/ẩn bài, lưu nháp, tải ảnh, cài đặt, backup/restore. Không dùng dữ liệu cá nhân thật trong thử nghiệm.

Máy có Internet có thể cài công cụ phát triển qua `npm install`. `npm run typecheck` yêu cầu các devDependencies. Local adapter sử dụng SQLite thật nhưng không phải trình giả lập đầy đủ D1/R2; sau đó cần smoke test staging Cloudflare.

## 2. Tạo và cấu hình D1

Trong dashboard tạo D1 `an-cu-bds`. Điền database ID vào `wrangler.pages.jsonc` (Pages) và `wrangler.jsonc` (Workers tùy chọn). Không thay đổi tên binding `DB`.

```powershell
npx wrangler login
npx wrangler d1 migrations apply DB --remote --config wrangler.pages.jsonc
```

Lệnh trên áp dụng migration cho tài khoản đã đăng nhập; chỉ chạy sau khi xác nhận đúng database trong cấu hình. Các migration chỉ tạo schema, không có dữ liệu mẫu.

## 3. Bucket R2

Tạo bucket `an-cu-bds-images` nếu tài khoản của bạn cho phép theo cấu hình chi phí đã chọn. Không cần bật bucket public hay R2.dev. Worker phục vụ ảnh qua `/media/<key>`. Không dùng Cloudflare Images trả phí. Giữ tên binding `BUCKET`.

## 4. Cloudflare Pages

Tạo Pages project Direct Upload. Output là `dist/pages`. Cấu hình hai runtime binding trong Settings → Bindings:

| Binding | Loại | Tài nguyên |
| --- | --- | --- |
| DB | D1 database | an-cu-bds |
| BUCKET | R2 bucket | an-cu-bds-images |

Chạy:

```powershell
npx wrangler pages deploy dist/pages --project-name an-cu-bds --config wrangler.pages.jsonc
```

Luôn chỉ định `--config wrangler.pages.jsonc` khi triển khai Pages; file `wrangler.jsonc` dành cho triển khai Worker độc lập. Toàn bộ HTML, CSS, JS, ảnh và API do `_worker.js` xử lý; `ASSETS` không bắt buộc cho output hiện tại. Khi dùng file cấu hình, điền biến Access vào cấu hình này hoặc cơ chế variables tương ứng của Cloudflare, tránh bị ghi đè bằng giá trị trống trong lần deploy sau.

## 5. Cloudflare Access cho quản trị

Gắn custom domain cho Pages. Trong Cloudflare Zero Trust tạo self-hosted application cho hai đường dẫn trên domain:

- `your-domain.vn/admin*`
- `your-domain.vn/api/admin/*`

Đặt policy Allow với email quản trị cụ thể. Không bảo vệ `/` hoặc `/bds/*` bằng Access. Nếu có domain phụ hoặc `pages.dev`, backend vẫn bắt buộc JWT hợp lệ nên không thể đi vòng qua domain để sửa dữ liệu.

Trong Pages → Settings → Variables and Secrets đặt:

| Biến | Giá trị |
| --- | --- |
| AUTH_MODE | access |
| ACCESS_TEAM_DOMAIN | ten-team.cloudflareaccess.com |
| ACCESS_AUD | Application Audience (AUD) từ Access |
| ADMIN_EMAILS | admin@example.com; nhiều email phân tách bằng dấu phẩy |

Hai path nên cùng ứng dụng Access và cùng AUD. Không đặt `LOCAL_DEV` hoặc `LOCAL_AUTH` trên production. Deploy lại sau thay đổi binding/variables. Backend kiểm tra chữ ký RS256 từ JWKS chính thức, issuer, audience, thời hạn và email. Thiếu cấu hình, token sai hoặc email ngoài danh sách: trả 401. Không có mật khẩu được lưu bởi ứng dụng.

## 6. Kiểm thử trên staging

- Không có Access token: mọi API quản trị trả 401 và không đọc/ghi dữ liệu.
- Đăng nhập đúng email: tạo nháp → thêm ảnh → công khai → sửa → ẩn → đã giao dịch → xóa có xác nhận.
- Kiểm tra public không cần tài khoản, bài nháp/ẩn trả 404 ở trang chi tiết.
- Kiểm tra ảnh WebP, album pháp lý, URL Maps, cuộc gọi/Zalo và thẻ Open Graph trên bài thật.
- Xem biểu đồ và thống kê; refresh nhiều lần không tăng lặp trong cùng giờ.
- Xuất backup, khôi phục trên database staging, xác nhận ảnh vẫn mở.
- Kiểm tra DevTools ở mobile không có overflow ngang, console lỗi hoặc request 500.

## 7. Sao lưu đầy đủ

JSON trong UI phù hợp quy mô nhỏ. D1 export phù hợp dữ liệu lớn:

```powershell
npx wrangler d1 export DB --remote --output backup.sql --config wrangler.pages.jsonc
```

Tải toàn bộ object R2 qua dashboard hoặc công cụ S3 tương thích đã được chủ website cấu hình. Lưu `backup.sql`, bản JSON và thư mục ảnh cùng thời điểm. Khi phục hồi trên tài khoản khác, import D1, đưa ảnh trở lại R2 với nguyên key, gắn lại binding. Tệp sao lưu chứa nội dung và thông tin liên hệ; lưu trong nơi riêng tư.

## Giới hạn vận hành

Không mua domain, bật gói trả phí, bật bucket công khai hoặc tự tạo R2 API credential. Theo dõi mức sử dụng D1/R2/Workers trên dashboard. Phiên bản này không có tài khoản khách, thanh toán, chat trực tiếp hoặc hệ thống môi giới đa người dùng.
