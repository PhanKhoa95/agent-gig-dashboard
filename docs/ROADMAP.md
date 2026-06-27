# AgentGig.ai Product Roadmap

Ngay 2026-05-24

This document defines the evolutionary roadmap for the **AgentGig.ai autonomous freelance network cockpit**. It classifies all system features into four distinct development tiers to prevent ambiguity and ensure operational safety.

---

## 1. System Feature Classifications

### [VERIFIED] (Hiện Hữu & Đã Kiểm Định)
Features that have been fully coded, refactored into modular browser ES Modules (ESM), and are covered by automated unit & integration testing suites under Jest.
- Dual-mode local persistence (Express API Server / offline `localStorage` fallback).
- Human-in-the-loop queue approvals workflow.
- Secure operational authorization roles & lockout middleware.
- In-memory Bidding Rate Limiter (`HTTP 429`) & Emergency Kill Switch lockout.

### [PROTOTYPE] (Bản Thử Nghiệm Giao Diện)
Visual components built using premium dark HSL tailormade glassmorphic UI.
- Dark theme SVG Chart, metrics counters, filter tabs.
- Social media followers cards, Social PR campaign feeds.
- Chrome/Safari mobile responsive formatting.

### [SIMULATED] (Cơ Chế Giả Lập)
Logical loops that simulate platform operations safely without making outbound live connections.
- Autopilot opportunity detection from job mock library.
- Fluctuating platform connectivity health ping times.
- AI token resource cost subtracting from revenue estimates ($0.15/proposal + $0.25/campaign post) to compute Net Profit.

### [TARGET] (Mục Tiêu Tương Lai)
Future targets required to move out of the local simulation sandbox.
- Connecting to official platform OAuth2 APIs for active proposal submission.
- Real webhooks subscription for live job listening feeds.
- Hardened database schemas & secure environment variables credentials storage.

---

## 2. Phased Milestones Registry

## Phase 0 - Running Demo [COMPLETED 2026-05-23]
- **[PROTOTYPE]**: Static dashboard shell displaying 3 seed agents.
- **[SIMULATED]**: Autopilot checkbox starts mock scanner ticks and logs terminal messages.
- **[VERIFIED]**: Script loader tags correctly linked in HTML.

## Phase 1 - Usable Demo MVP [COMPLETED 2026-05-23]
- **[VERIFIED]**: `localStorage` persistence saves fleet state dynamically; data recovery is gated by an absolute **Reset Demo** command.
- **[PROTOTYPE]**: Event-delegated Proposal Modal popups showing AI drafts, platform tags, and client budgets.
- **[VERIFIED]**: Fleet filtering widgets on roles & status.

## Phase 2 - Modular App And Tests [COMPLETED 2026-05-23]
- **[VERIFIED]**: Refactored the monolithic script into highly reusable browser ES Modules (`agent.js`, `job-library.js`, `simulation-engine.js`, `marketing.js`).
- **[VERIFIED]**: Configured Jest testing harness backed by `@babel/preset-env` compiling browser modules locally. Passed 100% of test suites.

## Phase 3 - API Boundary [COMPLETED 2026-05-23]
- **[VERIFIED]**: Formulated clean REST endpoints on Express. Full state synchronization is saved to database `server/db.json` when online.
- **[VERIFIED]**: Implemented human-in-the-loop pending queue. AI-drafted proposals are strictly locked until operator clicks **Phê duyệt**.

## Phase 4 - Safe Platforms Integration & Kill Switch [COMPLETED 2026-05-23]
- **[VERIFIED]**: Integrated Neon-red **Emergency Kill Switch** with full-screen lockout mask, returning agents to idle and wiping queues instantly.
- **[VERIFIED]**: Backend Rate Limiter rejects rapid clicks exceeding **5 bids per 10 seconds** with `HTTP 429 Too Many Requests`.
- **[SIMULATED]**: Portal connectivity statuses (Upwork, ugig.net, vLance) simulate network latency with realistic fluctuations (15ms - 60ms).

## Phase 5 - Revenue Optimization [COMPLETED 2026-05-23]
- **[SIMULATED]**: AI resource tokens costs ($0.15/proposal + $0.25/social post) are automatically deducted from earnings to calculate **Net Profit**.
- **[VERIFIED]**: Automated marketing content generator compiles personalized PR drafts upon contract completions.
- **[PROTOTYPE]**: Optimization cockpit widgets displaying стратегическое conversion rates and recommended fleet roles.

## Phase 6 - Pilot Readiness [COMPLETED 2026-05-23]
- **[VERIFIED]**: Authorization matrix supporting Owner, Operator, Reviewer, and Read-Only roles. Controls are securely disabled via lock classes.
- **[VERIFIED]**: Operations runbook and launch checklists drafted. End-to-end integration test suite fully verified.

---

## Phase 7 - OAuth Integration & Read-Only Gateways [COMPLETED 2026-05-24]
- **[VERIFIED]**: Secure Secrets Management using `dotenv` and `.env` template exclusion to isolate platform credentials safely.
- **[VERIFIED]**: Abstract class connector architecture (`BaseConnector`) and registry supporting multiple platforms.
- **[VERIFIED]**: Upwork webhook with crypto HMAC-SHA256 timing-safe signature verification.
- **[VERIFIED]**: ugig connector with HTTP API Key verification.
- **[VERIFIED]**: Secure REST API `/api/connectors/:id/sync` matching incoming verified jobs with eligible idle/scanning agents and queuing them in approvals list.
- **[VERIFIED]**: Absolute read-only safety gates (`live-readonly` mode) blocking live outbound bids with `Method Not Allowed` / `[SECURITY BLOCK]` lockouts.
- **[VERIFIED]**: Comprehensive unit and integration test harness under Jest verifying signature handshakes, key validations, normalized payloads, and outbound safety blocks.

---

- [VERIFIED]: Real-Time RSS Scraper (`server/scrapers/rss-scraper.js`) fetching and parsing actual jobs from public APIs (RemoteOK) and feeds.
- [VERIFIED]: Custom Proposal Generator (`server/scrapers/proposal-generator.js`) automatically drafting professional Vietnamese proposals.
- [VERIFIED]: Background Scheduler (`server/scheduler.js`) periodically matching idle agents to scanned jobs and queuing them for approval.
- [PROTOTYPE]: Live Scanner UI Widget with pulsing emerald radar animation and real-time job feeds.

---

## 3. Production Target Milestones (Phases 9+)

### Phase 9 - Live Bidding Actions & Apec Browser Automation Execution [TARGET / BLOCKED]
- **[TARGET]**: Enable official proposal submissions to platform APIs, protected by strict operator review logs.
- **[TARGET / BLOCKED]**: Evaluate Apec Browser/VN-Auto only through explicit owner-approved, consent-based browser sessions or official APIs. Exported-cookie/session reuse and unapproved account automation are out of bounds.
- **[TARGET]**: Implement a hardened audit trail of outbound bidding requests to guarantee full operational control and prevent account bans.
- **[TARGET]**: Harden database schemas & secure environment variables credentials storage for production environments.

### Phase 10 - Success Task Validation Gate [COMPLETED 2026-05-27]
- **[VERIFIED]**: Imported and validated the 20-task checklist in `docs/SUCCESS_TASKS.md`.
- **[VERIFIED]**: ST-01 to ST-19 passed within the local safe prototype boundary.
- **[VERIFIED]**: `npm.cmd test -- --runInBand` passed 7 suites / 43 tests.
- **[VERIFIED]**: `npm.cmd run test:success` passed 5 suites / 34 focused success-gate tests.
- **[BLOCKED]**: ST-20 live pilot remains blocked until security, approval, audit, and consent gates are explicitly cleared.

