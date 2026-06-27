# Operations Runbook (Sổ Tay Vận Hành Hệ Thống)

Tài liệu này cung cấp hướng dẫn quy trình cấu hình, giám sát, khắc phục sự cố, và kiểm tra quyền hạn bảo mật cho hệ thống **AgentGig.ai autonomous freelance cockpit**.

---

## 1. Khởi Động Hệ Thống (System Startup)

### Cấu hình Backend Server
1. Cài đặt các thư viện phụ thuộc:
   ```powershell
   npm.cmd install
   ```
2. Khởi động REST API Server:
   ```powershell
   npm.cmd run server
   ```
   *Mặc định, server sẽ lắng nghe tại cổng `3000` và ghi đè CSDL bền vững vào tệp tin `server/db.json`.*

### Cấu hình Trình Duyệt Frontend
1. Nhấp đúp chuột hoặc chạy lệnh mở trang web:
   ```powershell
   Start-Process "index.html"
   ```
2. Xem tab Console (F12) để xác minh trạng thái kết nối:
   - **ONLINE (Trực tuyến):** Frontend sẽ hiển thị thông báo màu xanh lá trong nhật ký và tự động đồng bộ hóa mọi hoạt động của Agent với cơ sở dữ liệu backend.
   - **OFFLINE (Ngoại tuyến):** Nếu backend server dừng hoạt động, frontend tự động hạ cấp xuống chế độ ngoại tuyến sử dụng `localStorage` cục bộ, đảm bảo tính liên tục của trải nghiệm.

---

## 2. Quản Trị Quyền Hạn (User Role Privileges)

Để kiểm định an toàn phân quyền vận hành thực tế (Phase 6), Operator có thể sử dụng dropdown **PHÂN QUYỀN** trên Header để chuyển đổi giữa 4 vai trò:

| Quyền hạn | Bật/Tắt Autopilot | Kích hoạt Kill Switch | Duyệt thầu (Approve/Reject) | Bổ nhiệm Agent mới | Tạo Fanpage AI | Reset dữ liệu |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Owner (Chủ sở hữu)** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| **Operator (Vận hành)** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| **Reviewer (Kiểm duyệt)**| ✅ | ✅ | ✅ | ❌ | ❌ | ❌ |
| **Read-Only (Chỉ đọc)** | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |

*Khi chuyển sang tài khoản **Read-Only** hoặc **Reviewer**, các nút bấm tương ứng sẽ tự động chuyển sang màu xám mờ (lock class), hiển thị biểu tượng ổ khóa bảo mật và khóa hoàn toàn sự kiện click.*

---

## 3. Quy Trình Khóa Khẩn Cấp & Giải Phóng (Emergency Lockout & Release)

### Khi phát hiện rủi ro (Nghi ngờ tài khoản bị platform quét)
1. Nhấp vào nút **KILL SWITCH** màu đỏ trên Header.
2. Xác nhận lớp phủ đỏ mờ `.emergency-mask` hiển thị toàn màn hình và khóa toàn bộ click chuột.
3. Kiểm tra console hoặc db.json xác nhận trạng thái `"emergencyKillActive": true`.

### Khi khắc phục xong sự cố
1. Chuyển quyền tài khoản sang **Owner** hoặc **Operator**.
2. Nhấp nút **Giải Phóng Khóa Khẩn Cấp** trong hộp cảnh báo đỏ.
3. Hệ thống sẽ kết nối trực tuyến trở lại, mở khóa Autopilot checkbox.

---

## 4. Kiểm Soát Tần Suất Thầu (Rate Limit Recovery)

Khi Operator duyệt thầu quá nhanh (> 5 thầu/10 giây), server sẽ trả về lỗi **HTTP 429 Too Many Requests**. Giao diện sẽ:
1. Hiện cảnh báo an toàn màu vàng cảnh báo Operator thao tác quá nhanh.
2. Ghi logs màu đỏ vào Terminal.
3. Tự động trả đề xuất thầu về Hàng đợi và chuyển Agent về `awaiting_approval` để Operator không bị mất dữ liệu.

*Khắc phục: Operator chỉ cần chờ 10 giây và phê duyệt giãn cách thời gian.*

---

## 5. Khôi Phục Dữ Liệu Hạt Giống (Database Recovery & Reset)
1. Đăng nhập bằng quyền **Owner** hoặc **Operator**.
2. Click nút **Reset Demo** ở Fleet Header.
3. Xác nhận hộp thoại cảnh báo ➔ Hệ thống sẽ dọn sạch localStorage và gửi lệnh ghi đè trạng thái mặc định lên server.

---

## 6. Verified Revenue Procedure

Use this process before claiming the project has earned real money:

1. Keep the system in `live-readonly` while scanning, matching, and drafting proposals.
2. Owner manually confirms the target platform account, profile, proposal text, price, and submit action.
3. After a real job is paid outside the repo, collect non-secret proof such as invoice id, platform payout reference, bank statement reference, or screenshot reference.
4. Add the proof through the revenue ledger UI or `POST /api/revenue/proof`.
5. Set `status=verified` only when the proof has a platform/client reference, positive amount, currency, proof type, and timestamp.
6. Treat `simulatedEarnings` as demo data only. Treat `verifiedRevenue` as the only real-money counter.
