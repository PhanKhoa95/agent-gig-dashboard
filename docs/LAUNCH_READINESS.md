# Launch Readiness Checklist (Danh Sách Sẵn Sàng Ra Mắt)

Tài liệu này đánh giá tính sẵn sàng của hệ thống **AgentGig.ai autonomous freelance cockpit** trước khi chuyển từ giai đoạn Sandbox giả lập sang giai đoạn chạy thử nghiệm Pilot thực tế.

---

## 1. Architectural Integrity (Tính Nhất Quán Kiến Trúc)
- [x] Phân tách rõ ràng giữa Core domain logic (`js/agents.js`) và Interaction rendering layer (`js/app.js`).
- [x] Khởi tạo REST API server Express (`server/server.js`) hỗ trợ persist dữ liệu bền vững qua JSON file.
- [x] Tạo ApiClient lai (`js/api-client.js`) tự động chuyển đổi qua lại giữa Online và Offline (localStorage) khi mất kết nối backend.
- [x] Đồng bộ hóa toàn bộ trạng thái tiếp thị, followers, và bài đăng PR dự án.

## 2. Security & Operations Isolation (Bảo Mật & Ranh Giới Vận Hành)
- [x] **Simulation Badge:** Nhãn cảnh báo "SIMULATION" hiển thị rõ ràng trên logo Header ở tất cả các chế độ chạy thử nghiệm để tránh hiểu lầm pháp lý.
- [x] **Emergency Kill Switch:** Cơ chế khóa khẩn cấp hoạt động tốt, chặn đứng autopilot, trả các agent về `idle`, và phủ màn bảo vệ đỏ.
- [x] **Express Emergency Middleware:** Server tự động chặn các request POST ghi nhận sửa đổi khi kill switch đang hoạt động.
- [x] **Bidding Rate Limiter:** Backend giới hạn tần suất 5 thầu/10 giây, phản hồi lỗi 429 để bảo vệ tài khoản thực tế khỏi bị platform khóa bot.
- [x] **User Role Authorizations:** Phân cấp rõ quyền hạn người dùng (Owner, Operator, Reviewer, Read-only) để kiểm soát rủi ro thao tác sai.

## 3. Revenue Marketing Engine (Tối Ưu & Tiếp Thị)
- [x] **Fanpage AI Auto-Builder:** Quy trình setup wizard khởi tạo Fanpage AI với logo, cover và bio tự động hoạt động mượt mà.
- [x] **AI Social Post Generator:** Khi Agent hoàn thành việc 100%, hệ thống tự soạn bài đăng PR tối ưu theo đúng chuyên môn chuyên trách của Agent và chèn các thẻ hashtag chuẩn.
- [x] **AI Revenue Recommender:** Bộ phân tích gợi ý chiến lược hiển thị real-time tỷ lệ chuyển đổi, tính toán lợi nhuận ròng sau chi phí API Token, và đề xuất phân phối tài nguyên tối ưu.

## 4. Test Harness & Build Verification (Kiểm Thử Tự Động)
- [x] Cấu hình Jest unit testing chạy tốt.
- [x] Suite kiểm thử trong `tests/agents.test.js` kiểm tra lớp Agent, match job theo vai trò đạt tỷ lệ vượt qua 100% (Pass).
- [x] Các tệp JavaScript được cấu hình export lai (Node.js & Trình duyệt) an toàn, không có lỗi runtime/console khi tải trang.

## 5. Revenue Proof Gate

- [x] Dashboard separates simulated earnings from verified revenue.
- [x] `verifiedRevenue` is calculated from valid `revenueLedger` proof records only.
- [x] Invalid verified ledger records do not count toward real revenue.
- [x] Client-supplied `verifiedRevenue` and drifted `totalEarnings` values are not trusted.
- [x] `live-readonly` connectors remain unable to submit live proposals.
- [ ] Real first-dollar claim remains blocked until owner supplies external payment proof.
