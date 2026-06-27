# Sổ tay Vận hành Pilot: Cổng kích hoạt doanh thu thực tế (docs/PILOT_RUNBOOK.md)

Tài liệu này hướng dẫn cách chạy thử nghiệm thực tế (Pilot) để tìm kiếm và kiếm doanh thu thật mà không ảnh hưởng tới tính an toàn của tài khoản sàn freelance hoặc hệ thống tự động.

> [!WARNING]
> Mặc định hệ thống luôn chạy ở chế độ **live-readonly** hoặc **simulation**.
> KHÔNG ĐƯỢC TỰ Ý CHUYỂN SANG **live-action** HOẶC LƯU TRỮ SECRET KEYS/CREDENTIALS TRÊN REPOSITORY.

---

## 1. Quyết định của Chủ sở hữu (Owner Decisions)

Các quyết định dưới đây **bắt buộc** phải do Operator/Owner phê duyệt thủ công ngoài mã nguồn, Antigravity không được phép tự động thực hiện:

| Quyết định | Nội dung cần phê duyệt thủ công |
| :--- | :--- |
| **Nền tảng kiếm tiền thật** | Lựa chọn giữa Upwork, Fiverr, vLance, Freelancer, hoặc Ugig.net. |
| **Tài khoản vận hành** | Xác định tài khoản cá nhân/doanh nghiệp cụ thể được liên kết qua Apec Browser. |
| **Hồ sơ & Portfolio** | Các thông tin kỹ năng, bio, và danh mục sản phẩm được phép hiển thị/gửi đi. |
| **Proposal thầu** | Nội dung cụ thể của thư thầu (proposal text) cho từng công việc trước khi nhấn Approve. |
| **Bật/Tắt Live-Action** | Việc chuyển đổi cổng kết nối từ `live-readonly` sang `live-action` phải được sự chấp thuận của Owner. |
| **Minh chứng doanh thu** | Loại bằng chứng thanh toán (sao kê ngân hàng, ảnh chụp số dư, hóa đơn) dùng để xác minh doanh thu. |

---

## 2. Các hành động cần thực hiện ngoài Repository (Out-of-Repo Checklist)

Để thực hiện Pilot kiếm tiền thật, người vận hành phải hoàn thành các bước chuẩn bị bên ngoài thư mục mã nguồn:

1. **Chuẩn bị Automation Workstation (VN-Auto/Apec Browser / 9Router)**:
   - Khởi chạy VN-Auto/Apec Browser như workstation tự động làm việc cục bộ tại cổng `20129`.
   - Workstation này là nơi mở phiên browser, chạy agent, điền form/proposal, và thực thi thao tác đã được Owner duyệt.
   - Thiết lập cấu hình vân tay trình duyệt sạch và đăng nhập tài khoản freelance mục tiêu.
2. **Kiểm duyệt hồ sơ (Profile Review)**:
   - Đảm bảo portfolio và kinh nghiệm trên sàn trùng khớp với mô tả năng lực của AI Agent được bổ nhiệm.
3. **Soạn thảo mẫu Proposal (Proposal Templates)**:
   - Sử dụng các mẫu đề xuất được đề xuất bởi AI nhưng phải hiệu chỉnh thủ công để tăng tỷ lệ phản hồi và phù hợp với thực tế.
4. **Xác nhận dòng tiền thanh toán (Payment Gateway Confirmation)**:
   - Đăng ký ngân hàng nội địa hoặc ví điện tử (Payoneer, PayPal) để rút tiền an toàn từ sàn.

---

## 3. Chỉ tiêu của đợt Pilot (Pilot Targets & Gating)

Thử nghiệm Pilot đầu tiên được giới hạn chặt chẽ theo các chỉ tiêu an toàn:

- **Giới hạn số lượng đề xuất**:
  - Gửi tối đa **3 đến 5 proposals** được Operator duyệt thủ công qua màn hình Hàng Đợi Duyệt (`#approval-queue-container`).
- **Ghi nhận Doanh thu thực tế**:
  - Chỉ ghi nhận doanh thu vào ô **"Doanh thu thực tế"** (`#global-verified-revenue`) khi có **bằng chứng thanh toán được xác thực** (Payment Proof).
  - Bằng chứng thanh toán hợp lệ bao gồm:
    - Ảnh chụp màn hình giao dịch chuyển tiền thành công từ sàn freelance (Screenshot).
    - Hóa đơn thanh toán của khách hàng (Invoice).
    - Sao kê tài khoản ngân hàng ghi nhận số dư tăng thêm (Bank Statement).

---

## 4. Quy trình Vận hành RemoteOK/manual Từng bước

### Bước 1: Quét Job thực tế
- Người dùng nhấn nút **"Quét Ngay"** (`#btn-scan-now`) trên dashboard.
- Hệ thống sẽ gọi API Scraper kéo tin tuyển dụng thực tế từ các RSS feeds hoặc API sàn về hàng đợi.
- Scanner ưu tiên các job có khả năng kiếm tiền theo thứ tự:
  1. Xây dựng Branding.
  2. Thiết kế Agent / AI automation.
  3. Thiết kế hệ thống / kiến trúc SaaS.
  4. Thiết kế web, landing page, sales page.
  5. Thiết kế app, UI/UX, Figma prototype.
  6. Thiết kế video, TVC, video quảng cáo bằng AI.
  7. Xây dựng nội dung, content strategy, SEO, email/script.
  8. Cơ hội kinh doanh, ý tưởng kinh doanh, nhu cầu thị trường, mô hình doanh thu.
- Mỗi job được gắn `moneyPriorityScore`, `moneyPriorityCategory`, và `moneyPriorityLabel`; scheduler sẽ đưa job ưu tiên cao vào hàng đợi trước job thường.

### Bước 2: Ghép nối Agent & Tạo đề xuất thầu
- AI Agent rảnh rỗi sẽ khớp kỹ năng và tự động soạn thảo Proposal tiếng Việt.
- Đề xuất được đẩy vào **Hàng Đợi Duyệt Đề Xuất** (`#approval-cards-container`).

### Bước 3: Operator phê duyệt thủ công
- Operator mở Proposal Modal xem chi tiết tin tuyển dụng và thư thầu.
- Hiệu chỉnh nội dung proposal thầu bên ngoài nếu cần, sau đó nhấn **Phê duyệt (Approve)** hoặc **Từ chối (Reject)**.
- Ở `live-readonly`, nút **Phê duyệt** không gửi proposal. Nó chỉ tạo một bản ghi trong **Manual Pilot Board** với trạng thái `ready_to_submit`.

### Bước 4: Nộp thủ công ngoài repo
- Mở **Manual Pilot Board** (`#manual-pilot-board`).
- Xem **Readiness** trước khi nộp. Chỉ gửi các gói `ready`; các gói `review` cần kiểm tra lại budget, link job, hoặc chất lượng proposal.
- Nhấn **Export pack** để mở bản Markdown copy/paste gồm job link, proposal, required terms, warnings, và completion rule.
- Snapshot hiện tại đã được lưu tại `docs/FIRST_DOLLAR_SUBMISSION_PACK.md`.
- Nhấn **Copy proposal** để copy nội dung proposal.
- Nhấn **Mở job** để mở job gốc, sau đó người vận hành tự nộp proposal trên nền tảng ngoài repo.
- Sau khi nộp, cập nhật trạng thái sang `submitted_manually`.
- Khi khách phản hồi, cập nhật `client_replied`, `won`, `lost`, hoặc `paid_pending_proof`.
- Không bật `live-action`, không gọi VN-Auto/Apec workstation, không lưu credential trong repo.

### Bước 5: Xác minh bằng chứng & Ghi sổ Ledger
- Khi hợp đồng hoàn thành và nhận tiền về tài khoản ngân hàng/ví điện tử ngoài đời thực:
  - Mở widget **Sổ Nhật Ký Minh Chứng Doanh Thu** trên Dashboard.
  - Chọn **Thêm Bằng Chứng**, nhập đầy đủ thông tin: Sàn, Khách hàng, Số tiền, Loại tiền (USD/VND), Loại minh chứng (screenshot/invoice/bank_statement), và chọn trạng thái **Đã xác minh (Verified)**.
  - Nhấn **Lưu Proof**. Hệ thống sẽ tự cập nhật tổng tiền kiếm được vào mục **Doanh thu thực tế** trên Header.
  - Chỉ khi proof hợp lệ tồn tại, API mới cho phép chuyển pilot submission sang `verified_paid`.

---

## 6. Quy trình Live-Action Có Xác Nhận Owner

Chỉ dùng luồng này sau khi Owner đã xác nhận điều khoản nền tảng, tài khoản vận hành, proposal review, kill switch, rate limit, và VN-Auto/Apec Automation Workstation.

1. Khởi chạy VN-Auto/Apec Browser ngoài repo như automation workstation và đảm bảo API local nghe tại `http://127.0.0.1:20129`.
2. Nếu muốn script tự mở VN-Auto/Apec, set biến môi trường `VN_AUTO_PATH` trỏ tới file `.exe` hợp lệ trước khi chạy.
3. Đóng các cửa sổ backend/frontend cũ từ `run-all.bat`, rồi chạy `run-live-action.bat`.
   - Dashboard live-action mặc định mở ở `http://localhost:8002/?api=http://localhost:8012`; có thể đổi bằng biến môi trường `FRONTEND_PORT`.
4. Gõ chính xác `LIVE-ACTION` khi script hỏi xác nhận.
5. Mở dashboard và chỉ bấm **Phê duyệt** sau khi đã đọc proposal/job.
6. Nếu workstation không phản hồi, connector trả lỗi `Apec Bridge Unavailable`; hệ thống không đánh dấu live-action là thành công.

Không chỉnh `run-all.bat` sang live-action. `run-all.bat` vẫn là đường chạy an toàn `live-readonly`.
