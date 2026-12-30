# PuzzleLab Demo — bản dựng tĩnh

Bản thử nghiệm không cần tên miền hay dịch vụ lưu trữ từ xa. Cài các phụ thuộc bằng `npm ci`, sau đó chạy `npm run dev` trong thư mục dự án. Cấu hình nằm trong `src/config/site.ts`. Mặc định trang dùng `PuzzleLab Demo`, origin `http://localhost:4321` và địa chỉ minh họa `contact@example.com`.

## Trước khi công khai

1. Đặt `PUBLIC_SITE_URL` là origin HTTPS chính thức, `PUBLIC_SITE_NAME` là tên trang và `PUBLIC_CONTACT_EMAIL` là hộp thư có người nhận. Không đưa bí mật vào biến công khai. Kiểm tra lại ngày cập nhật chính sách trong cấu hình khi nội dung thực sự thay đổi.
2. Rà soát bản dịch của các trang Giới thiệu, Quyền riêng tư, Cookie, Điều khoản và Liên hệ. Các trang này không thay thế tư vấn pháp lý ở thị trường phát hành. Liên kết `mailto:` mở ứng dụng thư do người dùng chọn, không có máy chủ nhận biểu mẫu trên trang.
3. Chạy `npm run check && npm run test && npm run build && npm run audit:seo`. Kiểm tra `dist/robots.txt`, `dist/sitemap-index.xml`, `dist/sitemap-0.xml` và canonical của cả hai ngôn ngữ. Hai trang tiến trình không nằm trong sitemap. Không gửi URL của bản demo tới công cụ tìm kiếm.
4. Phục vụ nội dung `dist/` từ thư mục gốc của máy chủ tĩnh có hỗ trợ `index.html` và đường dẫn kết thúc bằng `/`. Không cần cơ sở dữ liệu hoặc tiến trình ứng dụng. Dùng HTTPS, đặt cache dài hạn chỉ cho tài nguyên có tên băm trong `/_astro/` và áp dụng các header bảo mật tương đương `public/_headers` nếu máy chủ không hỗ trợ tệp này.
5. Dữ liệu cục bộ thuộc về từng origin. Nếu đổi từ bản thử sang tên miền thật, người chơi tự chọn sao lưu ở `/vi/progress/` rồi khôi phục ở origin mới. Không tự chuyển dữ liệu trình duyệt.
