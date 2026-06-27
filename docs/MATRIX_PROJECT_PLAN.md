# MATRIX Project Plan: AgentGig.ai Dashboard

Ngay 2026-05-23

## Scoped Request

MATRIX se lap ke hoach dua `agent-gig-dashboard` tu prototype dashboard tinh thanh mot MVP co the demo, kiem thu, va mo rong dan thanh he thong quan ly AI agent san viec freelance.

Trong pham vi hien tai, uu tien dung dashboard demo truoc, sau do moi tach backend/API va connector nen tang. Chua trien khai tu dong dang nhap, quet web bang cookie, hay gui proposal that len san viec cho den khi co tich hop chinh thuc, chap thuan nguoi dung, va log kiem soat.

## Product Ambition

Tham vong cua du an la tu dong hoa viec kiem tien: bien AgentGig.ai thanh mot revenue automation cockpit, noi operator co the cau hinh doi AI agent de tim co hoi, danh gia kha nang thang, soan proposal, ho tro lam viec, theo doi doanh thu, va toi uu lai chien luoc kiem tien theo du lieu.

Muc tieu thuc te khong phai la "may in tien" hay loi hua thu nhap dam bao. Muc tieu la tu dong hoa nhung phan lap lai trong mot pipeline kiem tien hop phap va co the kiem soat:

- Tim co hoi phu hop.
- Loc rui ro va xep hang co hoi.
- Soan proposal/draft deliverable.
- De operator approve truoc khi hanh dong live.
- Ho tro thuc thi cong viec bang AI.
- Theo doi doanh thu, chi phi, ty le thang, va loi nhuan.
- Hoc tu ket qua de de xuat chien luoc tot hon.

## Revenue Automation Ladder

Level 0 - Simulation:
- Dashboard demo agent san job, bid, work, earn bang du lieu mock.
- Dung de ban y tuong va kiem tra UX.

Level 1 - Opportunity Intelligence:
- Lay/nhap co hoi tu cac nguon duoc phep.
- Cham diem job theo role, budget, ky nang, thoi gian, rui ro, va kha nang thang.
- Operator chi tap trung vao co hoi tot nhat.

Level 2 - Proposal Automation:
- AI tao proposal draft, cau hoi lam ro, estimate, va delivery plan.
- Operator review/sua/approve.
- He thong hoc tu proposal thang/thua.

Level 3 - Human-Approved Outreach:
- He thong co the chuan bi action live, nhung can approval truoc khi gui.
- Moi action live co audit log, source, noi dung, timestamp, va nguoi phe duyet.

Level 4 - Fulfillment Assist:
- Agent ho tro lam viec sau khi thang job: tao outline, code, copy, phan tich, checklist ban giao.
- Operator van kiem duyet chat luong va deadline.

Level 5 - Revenue Optimization:
- Dashboard de xuat nen dau tu agent nao, role nao, nen tang nao, gia nao, va proposal style nao.
- Toi uu theo loi nhuan rong, khong chi theo doanh thu.

## Current State

- App hien co 4 file chinh: `index.html`, `css/style.css`, `js/agents.js`, `js/app.js`.
- UI da co khung dashboard: header, metric cards, chart SVG, form tao agent, danh sach agent, log terminal.
- `js/agents.js` co data model agent va mock job library.
- `js/app.js` co simulation engine: autopilot, bidding, working, earnings, chart update, deploy agent form, localStorage, filters, reset demo, and proposal modal.
- `index.html` da nap `js/agents.js` va `js/app.js`.
- README and architecture docs exist.
- Co `package.json` voi local server scripts, nhung chua co automated test, backend, auth, audit log, or live connector.
- Repo chua phai git repository tai thoi diem kiem tra.

## Assumptions

- Nguoi dung muc tieu ban dau la operator/founder muon xem va dieu khien doi AI agent san viec.
- San pham nen bat dau nhu demo noi bo, khong tu nhan la he thong co the gui thau that tren Upwork/vLance/ugig neu chua co API/permission.
- MVP nen uu tien minh bach: agent dang lam gi, vi sao de xuat job, proposal se gui noi dung gi, operator co quyen approve/pause.
- Tich hop san viec that phai dung official API, import/export duoc phep, hoac workflow human-in-the-loop; khong dung cookie/token dump hay browser session reuse.

## Non-Goals For The First Pass

- Khong xay he thong tu dong dang nhap tai khoan san viec.
- Khong gui proposal that, nhan thanh toan that, hay thay nguoi dung ky hop dong.
- Khong xu ly du lieu khach hang that neu chua co mo hinh bao mat, quyen truy cap, va audit log.
- Khong chuyen sang kien truc phuc tap truoc khi prototype chay on dinh.

## Implementation Slices

### Phase 0 - Stabilize Static Prototype

Goal: mo trang len la dashboard chay duoc, khong loi console, operator co the bat/tat autopilot demo.

Owner paths:
- `index.html`
- `js/agents.js`
- `js/app.js`
- `css/style.css`
- `README.md`

Tasks:
- Confirm `js/agents.js` loads before `js/app.js` in `index.html`.
- Confirm "simulation/demo mode" is visible in UI and docs.
- Keep `README.md` aligned with local run path and MVP scope.
- Kiem tra lai mobile layout, dac biet header controls, form, agent list, log terminal.
- Fix bat ky loi console nao xuat hien khi mo `index.html`.

Validation:
- Mo `index.html` trong browser, bat autopilot, xem agent cards/logs/counters/chart cap nhat.
- Tao agent moi va xac nhan agent count tang.
- Console khong co runtime error.

Rollback:
- Neu script gay loi render, co the go 2 dong script moi trong `index.html` va quay lai trang tinh.

### Phase 1 - Usable Demo MVP

Goal: bien demo thanh dashboard co luong thao tac ro rang, du lieu mock co the reset/persist, va operator hieu trang thai tung agent.

Owner paths:
- `js/agents.js`
- `js/app.js`
- `css/style.css`
- `docs/MODULE_MAP.md`
- `docs/ROADMAP.md`

Tasks:
- Tach state thanh cac module nho: agent store, job matcher, simulation engine, UI renderer.
- Them persistence local bang `localStorage` cho agent list, earnings, bid/job counters.
- Them nut reset demo data, pause all, resume all.
- Them job detail/proposal preview truoc khi agent "bid" trong demo.
- Them filter theo status, role, platform.
- Chuan hoa copy: phan biet "detected", "drafted proposal", "simulated win", "completed".
- Them empty/error states cho agent list va logs.

Validation:
- Refresh trang van giu state local.
- Reset demo data dua ve seed ban dau.
- Autopilot khong tao duplicate interval khi toggle nhieu lan.
- UI khong tran text tren viewport desktop va mobile.

Rollback:
- Neu persistence gay state hong, xoa localStorage key va quay ve seed data.

### Phase 2 - Project Structure And Test Harness

Goal: dat nen mong ky thuat de phat trien lau dai.

Owner paths:
- `package.json`
- `src/`
- `tests/`
- `docs/ARCHITECTURE.md`
- `docs/MODULE_MAP.md`

Tasks:
- Quyet dinh giu static JS hay chuyen sang Vite + TypeScript. Khuyen nghi: chuyen khi bat dau them test/module lon.
- Tao module domain: `Agent`, `Job`, `Bid`, `AgentEvent`, `SimulationTick`.
- Tao service layer: matcher, proposal draft simulator, earnings calculator, event log store.
- Them test unit cho matcher, state transition, counter/chart data.
- Them smoke test browser cho luong: load page -> deploy agent -> toggle autopilot -> log updated.

Validation:
- `npm run lint`
- `npm test`
- `npm run build`
- smoke browser pass tren desktop va mobile viewport.

Rollback:
- Neu migration Vite lam tre MVP, giu static files va chi them test bang Playwright sau.

### Phase 3 - Backend/API Boundary

Goal: tach dashboard khoi logic dieu phoi de chuan bi tich hop du lieu that.

Owner paths:
- `server/` hoac `api/`
- `src/adapters/`
- `docs/API_CONTRACT.md`
- `docs/SECURITY_PRIVACY.md`

Tasks:
- Dinh nghia API contract cho agents, jobs, proposals, events, metrics.
- Them event log bat bien: moi hanh dong cua agent phai co actor, timestamp, source, status.
- Them config connector theo allowlist nen tang.
- Them che do `mock`, `manual-review`, `live-readonly`, `live-action` rieng biet.
- Bat buoc human approval truoc moi hanh dong live co the gui proposal, lien he khach, hoac thay doi tien.

Validation:
- API schema test.
- Permission test cho live actions.
- Audit log test: khong co action nao thieu actor/timestamp/source.

Rollback:
- Tat connector live bang config va quay ve `mock` mode.

### Phase 4 - Safe Platform Integrations

Goal: ket noi san viec theo cach co chap thuan, co quyen, va co the kiem soat.

Owner paths:
- `src/connectors/`
- `server/connectors/`
- `docs/CONNECTORS.md`
- `docs/OPS_RUNBOOK.md`

Tasks:
- Danh gia tung nen tang: official API, export/import hop le, webhook, email parsing, hay manual upload.
- Xay connector dau tien o che do read-only: lay job list/metadata duoc phep.
- Them scoring pipeline: role fit, budget fit, risk flags, required skills, proposal confidence.
- Them proposal draft, nhung mac dinh de operator review/approve.
- Them rate limit, retry policy, connector health, va kill switch.

Validation:
- Connector health check.
- Dry-run khong gui action live.
- Log day du moi job/proposal draft.
- Security review khong luu credential raw trong repo.

Rollback:
- Disable connector trong config, giu dashboard doc du lieu mock.

### Phase 5 - Commercial Readiness

Goal: dua san pham tu MVP demo sang ban co the van hanh noi bo hoac pilot co kiem soat.

Owner paths:
- `docs/LAUNCH_READINESS.md`
- `docs/COMMERCIAL_READINESS.md`
- `docs/OPERATIONS_RUNBOOK.md`
- `docs/CODEX_REMINDERS.md`

Tasks:
- Them auth/roles: owner, operator, reviewer, readonly.
- Them workspace/team model neu co nhieu nguoi dung.
- Them billing/revenue model sau khi co pilot hypothesis ro.
- Them dashboard health: connector status, queue backlog, approval SLA, error rate.
- Them data retention, export/delete, va incident response.
- Viet runbook van hanh: setup, backup, restart, disable live connector, investigate failed bids.

- Manual pilot checklist voi du lieu gia lap hoac du lieu duoc phep.

Rollback:
- Duy tri che do demo/read-only neu chua dat gate an toan.

### Phase 7 - OAuth Integration & Read-Only Gateways [COMPLETED 2026-05-24]
Goal: Secure API key validation, timing-safe webhook HMAC verification, and strict read-only safety gates.

### Phase 8 - Real-Time RSS Scraper, Custom Proposal Generator & Scheduler [COMPLETED 2026-05-24]
Goal: Build real gig scraper parsing public APIs, dynamic Vietnamese proposal generator, background matcher scheduler, and pulsing radar scanner UI.

## Files And Modules

Current files:
- `index.html`: shell UI, external fonts/icons, dashboard markup.
- `css/style.css`: theme, layout, cards, terminal, responsive rules.
- `js/agents.js`: domain-ish model and mock jobs.
- `js/app.js`: DOM rendering, simulation state, event handlers.

Suggested future modules:
- `src/domain/agent.ts`: agent entity and status rules.
- `src/domain/job.ts`: job/proposal/value objects.
- `src/services/simulationEngine.ts`: deterministic state transitions.
- `src/services/jobMatcher.ts`: match scoring and filters.
- `src/services/eventLog.ts`: append-only event model.
- `src/adapters/localStorageStore.ts`: browser persistence.
- `src/connectors/*`: platform-specific read-only/live adapters.
- `tests/*`: unit and browser smoke tests.

Architecture docs:
- `docs/ARCHITECTURE.md`: system layers, modes, safety boundaries, target architecture.
- `docs/MODULE_MAP.md`: current file responsibilities and target module map.
- `docs/API_CONTRACT.md`: future backend/API resource contract.
- `docs/CONNECTORS.md`: connector rules, modes, and readiness gates.
- `docs/SECURITY_PRIVACY.md`: data classes, secrets, approvals, and privacy controls.
- `docs/ROADMAP.md`: phase gates from running demo to pilot readiness.
- `MATRIX_HANDOFF.md`: current blocker list and next execution handoff.

## Risks

- Runtime validation still needs browser evidence after setup.
- Product risk: copy implies autonomous real bidding and earnings; needs demo/live boundary.
- Safety risk: live freelance automation can violate platform terms or user trust if done through scraping/session reuse.
- Data risk: future connectors may handle personal, payment, or client data.
- Maintainability risk: all UI/state logic currently sits in a single `app.js`.
- Verification risk: no tests, no package scripts, no browser smoke checks yet.

## Validation Gates

- Gate 0: static demo loads and autopilot simulation works.
- Gate 1: localStorage demo state, reset, filters, and proposal preview work.
- Gate 2: lint/test/build pipeline exists and passes.
- Gate 3: API contract and audit log coverage pass.
- Gate 4: first connector works in read-only/dry-run mode.
- Gate 5: launch/commercial/security docs are complete enough for pilot.

## Next MATRIX Skill

Recommended sequence:

1. `matrix-frontend-flow-planner` for dashboard workflow, states, responsive UX, and operator approval flow.
2. `matrix-test-strategy-planner` for smoke/unit test plan after Phase 0.
3. `matrix-backend-api-planner` before introducing server/API.
4. `matrix-security-privacy-reviewer` before any live connector, credential handling, or external platform action.
5. `matrix-launch-readiness` only after MVP is demonstrably stable.

## Codex Next Tasks

Immediate next implementation pass:

1. Link the JS runtime files in `index.html`.
2. Add `README.md` with run/demo instructions and scope boundary.
3. Add visible demo-mode wording in UI.
4. Open the app in browser and verify autopilot/form/log/chart.
5. Create `docs/MODULE_MAP.md` after the first code cleanup.

Suggested first acceptance criteria:

- User opens `index.html` and sees seeded agents instead of loading placeholder.
- Autopilot toggle changes states and writes live logs.
- Adding a new agent updates the fleet immediately.
- No browser console errors.
- README explains this is demo/simulation mode and how to move toward live connectors safely.
