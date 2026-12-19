# Cam và Trang – web quản lý cá nhân

Web hồng pastel có mèo Cam: to-do theo khung giờ, thói quen, mục tiêu năm/tháng, Pomodoro tự động,
nhật ký có ảnh, phiếu bé iu ngoan, email nhắc 3 lần mỗi ngày và trợ lý AI "Cam".

## Dành cho người đưa web lên VPS

1. Cài Docker và Docker Compose trên VPS.
2. Chép cả thư mục này lên VPS.
3. Chép file `.env.example` thành `.env` rồi điền (file `.env` chứa mật khẩu và khóa nên không được gửi cho ai):
   - `JWT_SECRET`, `MINIO_ACCESS_KEY`, `MINIO_SECRET_KEY`: đổi thành chuỗi ngẫu nhiên dài (ví dụ `openssl rand -hex 32`).
   - `AI_API_KEY`: khóa 9router của bạn (địa chỉ và tên combo `chang-chanh` đã điền sẵn).
   - `APP_PASSWORD`: mật khẩu vào web của **vợ** (đổi trước khi dùng).
   - `HUSBAND_PASSWORD`: mật khẩu của **chồng** (phải khác mật khẩu của vợ). Nhập đúng mật khẩu nào thì web tự vào đúng vai đó.
   - `SMTP_PASS`: mật khẩu ứng dụng Gmail để gửi email (Google Account > Bảo mật > Xác minh 2 bước > Mật khẩu ứng dụng). Để trống thì web vẫn chạy nhưng không gửi được email.
   - `WEB_PORT`: cổng mở web (mặc định 27182 — số ít gặp để không trùng app khác trên VPS; nếu vẫn trùng thì đổi sang số khác từ 1024 đến 65535).
   - Nếu chạy qua https thì đặt `COOKIE_SECURE=true`.
4. Chạy: `docker compose up -d --build`
5. Mở `http://IP-VPS:27182`. Nên đặt thêm https (Caddy hoặc nginx có chứng chỉ) để dùng ngoài nhà an toàn.

Dữ liệu nằm trong hai volume Docker (`mongo-data` cho dữ liệu, `minio-data` cho ảnh).
Cập nhật bản mới: chép đè mã nguồn rồi chạy lại `docker compose up -d --build`.

## Phiếu bé vợ ngoan (vai chồng)
- Chồng đăng nhập bằng `HUSBAND_PASSWORD`: xem được việc, thói quen và phiếu bé iu ngoan hằng ngày của vợ (chỉ xem), **không** xem được nhật ký, ghi chú học tập hay trò chuyện với Cam của vợ.
- Mỗi tuần (thứ Hai → Chủ nhật) vợ đạt ít nhất **5/7** phiếu bé iu ngoan thì chồng được viết 1 phiếu bé vợ ngoan kèm thưởng (mặc định 100.000đ, chỉnh ở Cài đặt của chồng).
- Phiếu được trang trí ngẫu nhiên và chỉnh được: hình dáng, màu, họa tiết, viền, chữ (font viết tay nghệ thuật), hình dán, ảnh, kéo thả/xoay/phóng to.
- Sau khi gửi phiếu, chồng quét mã QR để chuyển khoản rồi up ảnh minh chứng; vợ thấy bộ sưu tập phiếu và bảng chuyển khoản theo từng tuần, có thông báo khi nhận phiếu / nhận tiền (và email nếu đã cấu hình SMTP).
- Mã QR nhận tiền là ảnh `backend/assets/qr.png`. Muốn đổi sang tài khoản khác thì thay file ảnh này rồi chạy lại `docker compose up -d --build`.

## Ghi chú kỹ thuật ngắn
- Giao diện: React + TypeScript. Máy chủ: NestJS + TypeScript. Dữ liệu: MongoDB. Ảnh: MinIO.
- Khóa AI (9router) chỉ nằm trong `.env` ở máy chủ, trình duyệt không thấy.
- Múi giờ cố định Việt Nam (UTC+7). Ngày được chốt lúc 12h trưa hôm sau.
- Chạy thử quy tắc chấm phiếu: `cd backend && npm install && npm test`.
