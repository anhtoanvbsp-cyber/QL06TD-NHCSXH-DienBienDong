# Dịch vụ đồng bộ mẫu 06TD

Tệp `Code.gs` là mã thay thế cho dự án Apps Script `1v6XaetBKdrwhL1FDRYLO2s2ylc8wB-6v-b8R82kvwYwPlKsW7E0KLYtZ`.

## Phạm vi

- Bảng đích: `1_64muyijk9bCbxF6pAwnrK6ER1-5MNXIWOlthcxwGtk`.
- Mã món vay ở cột G. Chỉ đồng bộ bốn trường: ngày bàn giao kế toán (L), kế toán đã nhận (M), ghi chú (N), CBTD nhận ngày (O).
- Mỗi lần ghi chỉ đổi các ô được yêu cầu của một món vay; đối chiếu giá trị cũ trước khi ghi. Khi hai người cùng sửa một ô, dịch vụ trả `CONFLICT_<tên trường>` để người dùng kiểm tra, không ghi đè.
- Dịch vụ từ chối tab có cấu trúc cột khác và tab tổng hợp sai sót.
- Chỉ email `anhtoanvbsp@gmail.com` được phép mặc định. Có thể thêm email cán bộ trong Script Properties, khóa `HTNV_ALLOWED_EMAILS`, các email cách nhau bằng dấu phẩy. Người dùng cũng cần quyền truy cập bảng Google Sheet.

## Triển khai

1. Sao lưu mã `Code.gs` cũ của dự án Apps Script.
2. Thay nội dung bằng tệp `Code.gs` ở cùng thư mục này và lưu.
3. Chọn **Deploy → Manage deployments → Edit → New version**.
4. Chọn **Web app**, **Execute as: User accessing the web app**. Chỉ cấp truy cập cho các tài khoản Google được phép; không chọn chế độ truy cập ẩn danh.
5. Mở URL `/dev` để kiểm tra bằng tài khoản quản trị. Đầu đọc trạng thái phải trả `HTNV_06TD_SYNC_V2` và `authorized: true`; tài khoản không được phép phải nhận `ACCESS_DENIED`.
6. Sau khi thử nghiệm dữ liệu giả, mới triển khai phiên bản `/exec` và cập nhật HTNV cùng trang Google Sites. Mã HTNV hiện tại chưa hỗ trợ giao thức V2, nên riêng việc triển khai Apps Script chưa bật đồng bộ hai chiều.

## Điều kiện còn phải xác nhận

Ứng dụng HTNV dùng WebView trên máy Windows. Cần kiểm tra luồng đăng nhập Google và khả năng gửi yêu cầu từ WebView tới Apps Script. Nếu trình duyệt chặn yêu cầu khác nguồn, cần chuyển phần đồng bộ sang dịch vụ có xác thực riêng; không chuyển Web App sang quyền truy cập ẩn danh để khắc phục.
