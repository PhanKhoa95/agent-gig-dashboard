# Money-Making Recovery Plan

Mục tiêu: biến AgentGig.ai từ dashboard thử nghiệm thành hệ vận hành kiếm tiền có kiểm soát. Kế hoạch này ưu tiên doanh thu thật, bằng chứng thật, và tránh ảo tưởng "automation đã gửi/thắng job".

## Vai Trò Hệ Thống

- AgentGig Dashboard là control plane: quét job, ưu tiên, tạo proposal, review, duyệt, ghi proof.
- VN-Auto/Apec Browser là automation workstation: mở browser, chạy agent, điền form, thực thi tác vụ đã được duyệt.
- `run-all.bat` là đường chạy an toàn `live-readonly`.
- `run-live-action.bat` chỉ dùng sau khi Owner xác nhận và workstation sẵn sàng.

## Niche Ưu Tiên 14 Ngày Đầu

Chỉ chọn tối đa 2 nhóm để tránh loãng offer:

1. AI agent / workflow automation cho lead generation, operations, support.
2. Landing page / web conversion cho SaaS, agency, creator, local business.

Tạm không scale sang video, TVC, content đại trà, app UI/UX, hoặc ý tưởng kinh doanh chung cho đến khi có ít nhất 1 proof doanh thu thật.

## KPI Hằng Ngày

- 20 cơ hội được scanner/import và lọc lại thủ công.
- 5 proposal đủ điều kiện được đưa vào Approval Queue hoặc Manual Pilot Board.
- 3 proposal được Owner chỉnh và nộp thủ công ngoài repo.
- 1 follow-up/ngày cho proposal đã gửi nếu nền tảng cho phép.
- Mỗi payment thật phải được ghi vào Revenue Proof Ledger bằng proof không chứa secret.

## Gate Kiếm Tiền Thật

Không được claim dự án kiếm tiền thật nếu `/api/readiness` trả:

- `claimRealRevenue=false`
- `verifiedRevenue=0`
- còn blocker `No externally verified revenue proof has been recorded.`

Chỉ claim đúng số tiền nằm trong `verifiedRevenue`, sau khi Owner xác minh proof ngoài đời.

## Gate Live-Action

Chỉ bật `run-live-action.bat` khi đủ điều kiện:

- Owner đã review account, platform terms, proposal, pricing, và risk.
- VN-Auto/Apec workstation đang chạy ở `http://127.0.0.1:20129`.
- `LIVE_ACTION_OWNER_CONFIRM=APPROVED_LIVE_ACTION_2026`.
- Workstation offline phải fail, không được báo simulation success.
- Sau khi approve, kiểm tra log connector trước khi xem như action đã thực thi.

## Kill Criteria

Dừng automation và quay lại manual nếu xảy ra một trong các điểm sau:

- 20 proposal không có reply.
- Account bị warning, captcha, lock, hoặc giới hạn hành vi.
- Workstation fail 2 lần liên tiếp trong live-action.
- Proposal tạo sai yêu cầu bắt buộc của job.
- Có dữ liệu khách hàng, payment, cookie, token, hoặc private message bị ghi vào repo.

## Việc Cần Làm Tiếp

1. Tạo 2 portfolio case thật cho 2 niche ưu tiên.
2. Chuẩn hóa 3 proposal template theo từng niche.
3. Thêm checklist review proposal trước khi nộp.
4. Chuyển `server/db.json` sang database riêng nếu chạy nhiều process hoặc nhiều operator.
5. Thêm auth server-side trước khi expose ra mạng public.
