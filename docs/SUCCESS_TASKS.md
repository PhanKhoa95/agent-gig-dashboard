# AgentGig Dashboard Success Tasks

Updated: 2026-05-27

Source imported from:
`C:\Users\pkhoa\.gemini\antigravity\brain\fd4516bb-895d-4f28-bca1-605f451ea753\success_tasks.md`

This file is the project-local copy of the 20 success tasks that must be tracked before AgentGig Dashboard can move from a safe local revenue-automation prototype toward any real pilot.

Status legend:

- `[todo]`: task still needs implementation or validation.
- `[pass]`: task has fresh validation evidence in this pass.
- `[validate]`: behavior appears represented in the repo and needs current evidence.
- `[blocked]`: task requires explicit approval, credentials, live account access, or safety review.

## Completion Evidence

As of 2026-05-27, ST-01 to ST-19 are completed for the local safe prototype boundary. ST-20 remains blocked because it would perform or prepare live platform action.

Validation evidence:

- `npm.cmd test -- --runInBand`: passed 7 suites / 43 tests on 2026-05-27.
- `npm.cmd run test:success`: passed 5 suites / 34 focused success-gate tests on 2026-05-27.
- `tests/smoke.test.js` now starts a temporary Express server instead of skipping when no server is already running.
- Local runtime ports are aligned: frontend `8000`, backend API `3000`, Apec/VN-Auto workstation `20129`.

## 1. Scraping & Parsing

### ST-01 - Verify `UPWORK_RSS_URL` in `.env`

Status: `[pass]`

Goal: When the user sets a personal Upwork RSS URL in `.env`, the scanner must use that source and avoid broken default feeds.

Check: Change `.env`, restart the server, and confirm terminal/server logs show the new scan source.

Primary paths: `server/scrapers/rss-scraper.js`, `server/scheduler.js`, `.env.example`

### ST-02 - Handle HTTP 410 Gone gracefully

Status: `[pass]`

Goal: RSS/network failures must not crash `server/scheduler.js`; other sources should continue working.

Check: Run with an invalid or expired feed and confirm the server logs the issue without hanging.

Primary paths: `server/scrapers/rss-scraper.js`, `server/scheduler.js`, `tests/scraper.test.js`

### ST-03 - Upgrade RSS XML parsing

Status: `[pass]`

Goal: `parseRssXml` must extract title, description, link, and `pubDate` correctly when feeds contain HTML or special characters.

Check: Add or run scraper tests against complex XML fixtures.

Primary paths: `server/scrapers/rss-scraper.js`, `tests/scraper.test.js`

### ST-04 - Improve budget estimation

Status: `[pass]`

Goal: `extractBudget` should recognize hourly, fixed, USD, EUR, VND, and related budget expressions reliably.

Check: Unit tests with multiple job-description budget formats.

Primary paths: `server/scrapers/rss-scraper.js`, `tests/scraper.test.js`

### ST-05 - Improve role classification

Status: `[pass]`

Goal: `detectRole` should classify `developer`, `copywriter`, and `analyst` accurately, and return `other` when confidence is too low.

Check: Verify translation, education, or unrelated jobs are not mislabeled as `developer`.

Primary paths: `server/scrapers/rss-scraper.js`, `tests/scraper.test.js`

## 2. AI Matching & Proposal Generation

### ST-06 - Cap approvals queue at 10 projects

Status: `[pass]`

Goal: Scheduler matching should stop adding proposals when the approvals queue reaches 10 items.

Check: Simulate 20 matched jobs and confirm at most 10 approvals are queued.

Primary paths: `server/scheduler.js`, `server/server.js`, `tests/smoke.test.js`

### ST-07 - Prevent duplicate bids

Status: `[pass]`

Goal: Repeated scans must not queue the same job twice by ID or title.

Check: Run two scans on the same static source and confirm approval count does not increase.

Primary paths: `server/scheduler.js`, `server/db.json`, `tests/smoke.test.js`

### ST-08 - Improve Vietnamese proposal quality

Status: `[pass]`

Goal: `proposal-generator.js` should support `{client}`, `{budget}`, and `{title}` placeholders, with at least 6 natural Vietnamese templates per role.

Check: Inspect generated proposals in UI and unit tests for grammar, placeholder replacement, and role fit.

Primary paths: `server/scrapers/proposal-generator.js`, `tests/scraper.test.js`

## 3. Safety Gates & Kill Switch

### ST-09 - Verify bidding rate limiter

Status: `[pass]`

Goal: More than 5 approval actions within 10 seconds must return HTTP 429 and leave the agent/UI in a safe state.

Check: Approve repeatedly through API or UI and confirm the queue/agent state recovers.

Primary paths: `server/server.js`, `js/app.js`, `tests/smoke.test.js`

### ST-10 - Verify emergency kill switch and warning overlay

Status: `[pass]`

Goal: Kill switch must put connectors offline, agents idle, clear approvals, show the red overlay, and persist server state.

Check: Trigger Kill Switch in UI and confirm `server/db.json` reflects the lock state.

Primary paths: `server/server.js`, `js/app.js`, `css/style.css`, `tests/smoke.test.js`

### ST-11 - Verify Apec Browser Automation Workstation on port 20129

Status: `[pass]`

Goal: Approved proposals should attempt the VN-Auto/Apec Browser workstation safely and fail or fall back according to the configured live-action safety gate.

Check: Mock success and network-failure cases without using live account credentials.

Primary paths: `server/server.js`, `tests/connectors.test.js`, `tests/smoke.test.js`

## 4. Frontend & Real-Time Sync

### ST-12 - Verify `/api/state` polling every 3 seconds

Status: `[pass]`

Goal: Frontend should poll `/api/state` every 3 seconds without lag, flashing, or log overflow.

Check: Observe Network/console while backend state changes.

Primary paths: `js/api-client.js`, `js/app.js`, `server/server.js`

### ST-13 - Sync terminal logs to UI

Status: `[pass]`

Goal: Server scanner and matching logs should appear in the UI terminal and auto-scroll to the newest entry.

Check: Trigger manual scan and confirm live terminal updates.

Primary paths: `server/scheduler.js`, `server/server.js`, `js/app.js`

### ST-14 - Verify real-time Fleet Grid filters

Status: `[pass]`

Goal: Role/status filters should update the agent card list without interrupting background processing.

Check: Filter by `Developer` and `Scanning` during background activity.

Primary paths: `js/app.js`, `css/style.css`, `tests/smoke.test.js`

### ST-15 - Verify responsive glassmorphism UI

Status: `[pass]`

Goal: Dark glass UI must remain readable and stable across mobile, tablet, and desktop widths.

Check: Browser smoke or manual viewport checks for overflow and overlapping text.

Primary paths: `index.html`, `css/style.css`, `js/app.js`

## 5. Data Persistence & Fallbacks

### ST-16 - Verify offline fallback

Status: `[pass]`

Goal: If the Express server on port 3000 is offline, the dashboard should degrade to localStorage simulation mode.

Check: Stop backend, reload frontend, and confirm agents can still run simulated workflows.

Primary paths: `js/api-client.js`, `js/app.js`, `tests/smoke.test.js`

### ST-17 - Verify user role authorization

Status: `[pass]`

Goal: Read-Only locks all action controls; Reviewer can approve/reject and use kill switch only; Operator/Owner have full access.

Check: Switch roles in UI and attempt each restricted action.

Primary paths: `js/app.js`, `server/server.js`, `tests/smoke.test.js`

## 6. Testing & Pilot Run

### ST-18 - Run earn-first-dollar E2E simulation

Status: `[pass]`

Goal: `tests/earn_first_dollar.test.js` should pass the simulated first-dollar automation lifecycle.

Check:

```powershell
npm.cmd test -- tests/earn_first_dollar.test.js
```

Evidence: Passed on 2026-05-27, 1 test / 1 suite.

Primary paths: `tests/earn_first_dollar.test.js`

### ST-19 - Run all Jest tests

Status: `[pass]`

Goal: All Jest suites should pass without compile or logic errors.

Check:

```powershell
npm.cmd test -- --runInBand
```

Evidence: Passed on 2026-05-27, 7 suites / 43 tests. `tests/smoke.test.js` now starts a temporary Express server and verifies live API health, state, connector, marketing, rate-limiter, and kill-switch behavior.

Primary paths: `tests/*.test.js`

### ST-20 - Real pilot with live action

Status: `[blocked]`

Goal: Move from simulation/read-only to one approved live proposal only after safety, account, connector, and audit gates pass.

Required approval: explicit human approval from the project owner before any live platform submission, browser profile automation, credential use, payment-related claim, or external write action.

Safety boundary:

- Prefer official APIs and consent-based login.
- Do not reuse exported cookies or bypass platform controls.
- Require audit logs, rollback notes, account-risk review, and kill-switch validation before pilot.

Primary paths: `docs/SECURITY_PRIVACY.md`, `docs/CONNECTORS.md`, `docs/LAUNCH_READINESS.md`, `docs/RELEASE_CHECKLIST.md`
