# Release Checklist

Project: agent-gig-dashboard
Profile: generic

## Mục đích

Khóa phiên bản một cách có kiểm soát trước khi bàn giao, publish hoặc tiếp tục phát triển. Checklist này giúp Codex không chỉ đạt điểm cấu trúc mà còn giữ vệ sinh release và git.

## Điều kiện trước release

| Gate | Cần đạt | Trạng thái |
| --- | --- | --- |
| Cấu trúc | `validate-plugin` hoặc validator đúng profile chạy OK | ❌ FAIL (1 errors) |
| Skill | Tất cả `skills/*/SKILL.md` chạy `validate-skill` OK | ✅ PASS |
| Doctor | `doctor` đạt `ready`, không lỗi chặn | ❌ FAIL (50 errors) |
| Quality gate | `quality-gate` đạt `sẵn sàng cho Codex` hoặc `ready` | ❌ FAIL (13 missing structure docs) |
| Test | Test suite hiện có chạy OK | ✅ PASS (0 tests) |
| Git | Worktree chỉ chứa thay đổi thuộc release này | ⚠️ WARNING (git failed) |
| Docs | README, module map, audit, doctor, plugin map đã cập nhật | TODO |
| Secrets | Không có API key, token, payment credential hoặc dữ liệu riêng tư | ✅ PASS |

## Quy trình khóa phiên bản

1. Chạy validation, doctor, quality gate và test suite.
2. Kiểm tra `git status --short` để xác nhận không có file ngoài phạm vi.
3. Cập nhật `MATRIX_SYSTEM_AUDIT.md`, `MATRIX_DOCTOR.md` và `MATRIX_PLUGIN_MAP.md`.
4. Stage các file thuộc release.
5. Commit với thông điệp rõ phạm vi.
6. Chỉ tạo tag/publish khi người phụ trách xác nhận version và kênh phân phối.

## Không được làm

- Không commit secrets, API keys, token, payment credentials hoặc private customer data.
- Không dùng `git reset --hard` hoặc discard thay đổi của người dùng để làm sạch release.
- Không gọi release là production-ready nếu legal, security, privacy hoặc commercial review còn mở.
- Không publish plugin khi marketplace entry hoặc manifest chưa được kiểm tra.

## Handoff cho Codex

- Nếu validation fail, sửa lỗi nhỏ nhất trước rồi chạy lại toàn bộ gate.
- Nếu git có thay đổi ngoài phạm vi, báo rõ file nào cần người dùng quyết định.
- Nếu release cần tag hoặc publish, hỏi người phụ trách trước khi thực hiện.