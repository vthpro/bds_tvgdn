# WEB BDS V1.0 · TVGĐN

Website bất động sản cá nhân với trang công khai và quản trị `/admin`. Khách không cần tài khoản. Màu xanh ngọc, responsive; tên, logo, banner và liên hệ đổi trong cài đặt.

Mở `PREVIEW.html` để xem giao diện mẫu ngay trên trình duyệt, không cần chạy server. Có thể thử bộ lọc, trang chi tiết và quản trị mẫu; dữ liệu mẫu chỉ tồn tại trong phiên đang mở. Ảnh minh họa và font cần Internet.

## Chạy trên Windows / máy local

Cần Node.js 24 trở lên. Không cần cài thư viện để build, chạy server local và kiểm thử:

```powershell
npm run build
npm run check
npm test
npm run dev
```

- Website thật: `http://localhost:8787/`
- Quản trị local: `http://localhost:8787/admin`
- Xem mẫu: `http://localhost:8787/?demo=1`
- Quản trị mẫu sau khi đăng nhập: `http://localhost:8787/admin?demo=1`

Server local chỉ lắng nghe `127.0.0.1`. Trước lần đầu vào `/admin`, chạy `node scripts/create-admin.mjs` để tạo tài khoản, lưu mật khẩu được in ra rồi khởi động lại server nếu đang chạy. Phiên đăng nhập hết hạn sau 8 giờ hoặc khi server dừng. Tệp `.local/admin-account.json` chứa mã băm mật khẩu. Dữ liệu SQLite và ảnh local nằm trong `.local/`, đã loại khỏi Git. Để sao lưu local, dừng server rồi sao chép toàn bộ `.local/`.

Chế độ mẫu dùng dữ liệu minh họa riêng trong bộ nhớ, không ghi D1, không tạo lượt xem giả. Tải lại trang sẽ đặt lại dữ liệu mẫu. Website thật ban đầu trống; cần đăng bài và cài số liên hệ thật trước khi mở cho khách. Ảnh mẫu từ Unsplash, không phải ảnh xác nhận của tài sản đang bán.

## Công nghệ và cấu trúc

- `src/app.ts`: HTML5 + TypeScript, frontend không framework.
- `src/styles.css`: thành phần giao diện và điểm mở rộng Tailwind CSS.
- `src/worker.ts`: Cloudflare Worker ES module, API, SEO phía máy chủ và phục vụ ảnh.
- `src/security.ts`: xác minh Cloudflare Access JWT bằng Web Crypto, kiểm tra chữ ký RSA, issuer, audience, thời hạn và email.
- `db/schema.ts`, `drizzle/`: schema D1 và migration SQL, không có dữ liệu mẫu trong migration.
- `scripts/build.mjs`: biên dịch TS bằng Node 24, đóng gói frontend vào Worker; không có npm dependency ở runtime.
- `scripts/local-runtime.mjs`: adapter SQLite và thư mục ảnh, chạy cùng Worker để kiểm thử logic local.
- `dist/server/index.js`: bản Worker cho Sites hoặc Cloudflare Workers.
- `dist/pages/_worker.js`: bản Cloudflare Pages advanced mode.
- `tests/workflow.test.mjs`: kiểm thử API và bảo mật, không thay thế kiểm thử trình duyệt.

Để dùng Tailwind utilities hoặc kiểm tra kiểu đầy đủ, chạy `npm install`, sau đó `npm run build` và `npm run typecheck`. Khi Tailwind được cài, build tự chạy trình biên dịch Tailwind. Khi registry không truy cập được, thành phần CSS vẫn build được; không thể xác nhận TypeScript typecheck đầy đủ trong trường hợp đó.

## Thao tác quản trị

1. Vào Bài đăng → Tạo bài đăng.
2. Nhập tiêu đề, loại, giá VNĐ, diện tích, khu vực, địa chỉ và mô tả. Giá `0` hiển thị “Thỏa thuận”.
3. Kéo thả JPG/PNG/WebP tối đa 12 MB/ảnh. Ảnh tự chuyển WebP, cạnh dài tối đa 1920 px, dung lượng sau xử lý tối đa 1,5 MB. Không gửi ảnh gốc lên máy chủ.
4. Kéo đổi thứ tự hoặc dùng nút đưa ảnh về trước / lên đầu. Ảnh đầu là đại diện. Tối đa 20 ảnh tài sản và 10 ảnh pháp lý.
5. Che thông tin cá nhân trên giấy tờ trước khi chọn ảnh; hệ thống loại metadata, không tự che nội dung ảnh.
6. Dán link Maps và/hoặc iframe Google Maps. Mã iframe chỉ được lấy `src`, kiểm tra tên miền; không render HTML tùy ý.
7. Chọn Bản nháp / Đang hiển thị / Đã ẩn / Đã giao dịch; có thể đánh dấu nổi bật. Xem trước rồi lưu.
8. Trong Cài đặt: nhập tên, giới thiệu, logo, banner, điện thoại, Zalo và token Web Analytics tùy chọn.

Bài ẩn/nháp không xuất hiện trong API công khai hoặc trang chi tiết. Ảnh có URL riêng vẫn được giữ để không làm hỏng sao lưu; xóa bài không xóa ảnh. Không đưa giấy tờ chưa che thông tin lên kho ảnh.

## Thống kê

Bộ đếm dùng sự kiện backend. Mỗi IP + User-Agent + loại sự kiện + bài + giờ chỉ được ghi nhận một lần; bỏ qua User-Agent crawler phổ biến. Chỉ lưu hash có salt theo giờ, không lưu IP/User-Agent thô. Thống kê là lượt đã lọc trùng, không phải số người duy nhất. Lượt gọi/Zalo là lượt bấm, không xác nhận cuộc gọi hay giao dịch hoàn thành. Đây là biện pháp hạn chế lặp đơn giản; không cam kết ngăn mọi bot. Khi mở public, bổ sung quy tắc rate limit Cloudflare cho `/api/track` và `/api/admin/*` trong giới hạn gói đang dùng, không bật dịch vụ trả phí tự động.

Cloudflare Web Analytics độc lập với bộ đếm, chỉ chạy khi thêm token công khai trong Cài đặt. Không điền API Token Cloudflare vào form này.

## Sao lưu và khôi phục

Trong Cài đặt → Xuất dữ liệu: tải JSON gồm bài, cài đặt, lượt xem và sự kiện. Khôi phục yêu cầu xác nhận và thay thế dữ liệu trong một transaction. JSON tối đa 8 MB, 1000 bài và 10000 sự kiện mỗi lần khôi phục. Với dữ liệu lớn hơn, dùng D1 export/import theo hướng dẫn triển khai.

Ảnh R2 là phần riêng: JSON chứa đường dẫn, không chứa bytes. Sao lưu đầy đủ cần cả D1/JSON và toàn bộ bucket R2; xem `DEPLOYMENT.md`. Khi phục hồi sang môi trường khác, giữ nguyên tên object. Sao lưu trước mỗi đợt sửa lớn.

## Trạng thái bàn giao

Sites đã tạo dự án riêng tư, nhưng lần bàn giao này chưa xuất bản được: môi trường không phân giải DNS của máy chủ Git Sites. Mã nguồn và build local được cung cấp đầy đủ. Không có URL online đã được xác nhận. Công cụ trình duyệt không kết nối được localhost, nên kiểm thử hình ảnh và tương tác trình duyệt chưa hoàn tất; kiểm thử backend chạy trực tiếp trên Worker với SQLite đã đạt. Cấu hình Access thật cần domain/team/AUD/email của chủ website. API quản trị production đóng khi chưa có cấu hình hợp lệ. Không tự bật gói trả phí. Hướng dẫn triển khai Cloudflare Pages/D1/R2 nằm trong `DEPLOYMENT.md`.

# bds_tvgdn
