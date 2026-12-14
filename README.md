# Cam và Trang – web quản lý cá nhân

Web hồng pastel có mèo Cam: to-do theo khung giờ, thói quen, mục tiêu năm/tháng, Pomodoro tự động,
nhật ký có ảnh, phiếu bé iu ngoan, email nhắc 3 lần mỗi ngày và trợ lý AI "Cam".

## Dành cho người đưa web lên VPS

1. Cài Docker và Docker Compose trên VPS.
2. Chép cả thư mục này lên VPS.
3. Chép file `.env.example` thành `.env` rồi điền (file `.env` chứa mật khẩu và khóa nên không được gửi cho ai):
   - `JWT_SECRET`, `MINIO_ACCESS_KEY`, `MINIO_SECRET_KEY`: đổi thành chuỗi ngẫu nhiên dài (ví dụ `openssl rand -hex 32`).
   - `AI_API_KEY`: khóa 9router của bạn (địa chỉ và tên combo `chang-chanh` đã điền sẵn).
   - `APP_PASSWORD`: mật khẩu vào web (đổi trước khi dùng).
   - `SMTP_PASS`: mật khẩu ứng dụng Gmail để gửi email (Google Account > Bảo mật > Xác minh 2 bước > Mật khẩu ứng dụng). Để trống thì web vẫn chạy nhưng không gửi được email.
   - `WEB_PORT`: cổng mở web (mặc định 27182 — số ít gặp để không trùng app khác trên VPS; nếu vẫn trùng thì đổi sang số khác từ 1024 đến 65535).
   - Nếu chạy qua https thì đặt `COOKIE_SECURE=true`.
4. Chạy: `docker compose up -d --build`
5. Mở `http://IP-VPS:27182`. Nên đặt thêm https (Caddy hoặc nginx có chứng chỉ) để dùng ngoài nhà an toàn.

Dữ liệu nằm trong hai volume Docker (`mongo-data` cho dữ liệu, `minio-data` cho ảnh).
Cập nhật bản mới: chép đè mã nguồn rồi chạy lại `docker compose up -d --build`.

## Ghi chú kỹ thuật ngắn
- Giao diện: React + TypeScript. Máy chủ: NestJS + TypeScript. Dữ liệu: MongoDB. Ảnh: MinIO.
- Khóa AI (9router) chỉ nằm trong `.env` ở máy chủ, trình duyệt không thấy.
- Múi giờ cố định Việt Nam (UTC+7). Ngày được chốt lúc 12h trưa hôm sau.
- Chạy thử quy tắc chấm phiếu: `cd backend && npm install && npm test`.
