# Sync State

Updated: 2026-06-06

## Folder

`C:\Users\pkhoa\OneDrive - ueh.edu.vn\Tai lieu\agent-gig-dashboard`

## Project Status

Status: Local safe prototype completion gate passed for ST-01 to ST-19; revenue proof gate, manual first-dollar pilot board, readiness scoring, and export pack are verified; ST-20 live-action pilot remains blocked. Standalone modular Python version of the AI Job-to-Cash engine has been completed and fully tested.

The application has evolved from a static prototype into a dual-mode client/server dashboard for the AgentGig.ai autonomous freelance network.

Current capabilities:
- Express REST API Backend (`server/server.js`) with persistent JSON database (`server/db.json`).
- Dual-Mode Client API (`js/api-client.js`) that runs online synced with backend, or gracefully falls back to local storage offline when server is unreachable.
- Human-in-the-loop Approval Queue to review AI-generated proposals before sending.
- Global Emergency Kill Switch with security masks to freeze operations and disconnect from simulated platform APIs instantly.
- Express Rate Limiter enforcing a maximum of 5 bids/10 seconds to prevent account bans, returning 429 errors which are safely handled and rolled back on the frontend.
- AI Revenue Optimization & Recommendation Engine calculating conversion rates, simulated API cost deductions, and proposing strategic fleet enhancements.
- Automated Social Marketing Cockpit with a Fanpage setup wizard and custom project PR post generator tailored to agent roles.
- Operational Authorization & Role Switcher supporting Owner, Operator, Reviewer, and Read-Only roles with secure action lockouts.
- Real-Time RSS Scraper (`server/scrapers/rss-scraper.js`) fetching and parsing actual jobs from public APIs (RemoteOK) and feeds.
- Custom Proposal Generator (`server/scrapers/proposal-generator.js`) automatically drafting professional Vietnamese proposals.
- Background Scheduler (`server/scheduler.js`) periodically matching idle agents to scanned jobs and queuing them for approval.
- Live Scanner UI Widget with real-time job feeds.
- Standalone zero-dependency Python AI Job-to-Cash engine (`ai_job_to_cash/`) featuring 18 modules (skills) for work classification, translation, summarization, content writing, presentation outline creator, native CSV data cleaning, research synthesize worker, QC validation, delivery packaging, payment tracking, learning memory, and sqlite database stats dashboard.
- Real HTTP connection in Python browser controller targeting local Apec Browser (port 20129) tabs and agent run endpoints with offline simulation fallbacks.
- Python unit test suite (`test_pipeline.py`) with 18 tests passing successfully.
- Jest Unit Test Suite covering domain entities, matching rules, simulation transitions, scraper parsing/normalization, proposal generation, scheduler matching, UI source contracts, API smoke, safety gates, and earn-first-dollar lifecycle.
- Success Task Registry imported into `docs/SUCCESS_TASKS.md` with MATRIX execution mapping in `docs/SUCCESS_TASKS_MATRIX_MAP.md`.
- Verified Revenue Proof Gate separates `simulatedEarnings` from `verifiedRevenue` and calculates real-money counters from valid proof records only.
- Manual Pilot Board turns live-readonly approvals into operator-owned submission packages with copy/open/status controls.
- Pilot readiness scoring flags low-budget and role-fit review cases before owner submission.
- Manual submission export pack is available through `/api/pilot/submissions/export` and `docs/FIRST_DOLLAR_SUBMISSION_PACK.md`.

## Active Risks

- Roadmap and launch docs overstate readiness if read as real platform pilot readiness.
- Connector layer is simulated; no real official platform connector has been verified.
- Backend API is a prototype and does not fully match the target API contract yet.
- Backend role/auth enforcement is not hardened beyond current app-level scaffolding.
- ST-20 live-action pilot remains blocked pending explicit approval and safety review.
- Manual RemoteOK-style submission is available, but actual proposal submission remains outside the repo.
- Current runtime state has 3 pilot packages and 0 approval queue items; only the Bored Panda `Video Editor` pilot is ready for first manual submission.
- Current UI/database simulated revenue values must not be represented as real money.
- Actual real-money claim remains blocked until external payment proof is added to the ledger.

## Current Mode

`mvp-api-prototype`

The system runs in a simulation/live-readonly boundary with backend/API scaffolding. Manual first-dollar pilot tracking is available; official platform write integrations remain blocked until API/import path, secrets handling, approval audit trail, and security review are complete.

## Latest Handoff

- Task ID: `20260531-140130-builder`
- Owner: Antigravity
- Packet: `.matrix/agent-sync/outbox/20260531-140130-builder.md`
- Goal: prepare a controlled real-money pilot gate without claiming simulated earnings as real revenue.
- Status: implemented locally by Codex through revenue proof gate, Manual Pilot Board, readiness scoring, and export pack; pending external manual submission/payment proof for any real-money claim.
