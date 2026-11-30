# Kết quả kiểm tra bàn giao

Ngày: 28/11/2026.

- Build Worker và Cloudflare Pages output: đạt bằng Node 24, không cài thêm npm.
- Kiểm tra cú pháp server, browser bundle, local server: đạt.
- 17 kiểm thử backend: đạt (16 trường hợp trong 1 bài kiểm thử luồng tổng thể).
- Dữ liệu: SQLite riêng trong thư mục tạm cho test, xóa sau test; không thêm dữ liệu vào production.
- Kiểm thử chữ ký Access RSA/JWT chạy với key thử nghiệm, không sử dụng tài khoản thật.
- Khôi phục kiểm tra cả bài, cài đặt, lượt xem và sự kiện liên hệ.
- Chưa xác minh trình duyệt: công cụ không kết nối được localhost.
- Chưa chạy TypeScript typecheck đầy đủ / Tailwind utility compiler: npm registry không phân giải được DNS. Bản CSS thành phần được build trực tiếp.
- Chưa triển khai production Cloudflare của chủ website: thiếu tài khoản, binding và thông số Access.
- Chưa xuất bản Sites: máy chủ Git Sites không phân giải được DNS từ môi trường thực thi. Dự án Sites đã tạo, không có deployment online thành công.

Các bước kiểm tra thủ công còn lại trước khi vận hành được nêu trong `DEPLOYMENT.md`. Không có dịch vụ trả phí được tự kích hoạt.
