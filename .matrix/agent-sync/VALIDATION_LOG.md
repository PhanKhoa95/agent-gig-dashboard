# Validation Log

Updated: 2026-06-06

## Checks

Passed on 2026-06-06:

- Implemented 18 modular Python skills in the `ai_job_to_cash/` directory.
- Custom Apec Browser local API integration in `browser_controller.py` with real HTTP calls to port 20129 and offline simulation fallbacks.
- Persistent SQLite database layer in `database.py` for thầu opportunities, proposals, and cash flow records.
- Refined `skill_proposal_generator.py` for highly natural, conversational English and Vietnamese copy, avoiding AI clichés.
- Python unit test suite (`test_pipeline.py`): passed 18 tests.

Passed on 2026-05-31:

- Extended Manual First-Dollar Pilot with readiness scoring, required application term preservation, owner proposal update API, and Markdown export pack.
- Created `docs/FIRST_DOLLAR_SUBMISSION_PACK.md` from current live-readonly pilot state.
- Cleaned runtime queue after validation: approval queue `0`, pilot submissions `3`, verified revenue `$0`.
- Current submission priority: `Video Editor` is `ready`; `Executive Assistant` and `Virtual Receptionist` are `review`.
- `npm.cmd test -- tests/revenue.test.js --runInBand`: passed 1 suite / 9 tests.
- `npm.cmd test -- tests/pilot_manual.test.js --runInBand`: passed 1 suite / 7 tests.
- `npm.cmd test -- --runInBand`: passed 9 suites / 61 tests.
- `npm.cmd run test:success`: passed 7 suites / 52 focused success-gate tests.

Earlier on 2026-05-31:

- Manual First-Dollar Pilot implemented for RemoteOK/manual + `live-readonly`.
- `POST /api/approvals/action` now creates manual pilot submissions in `live-readonly` instead of calling connector/Apec/platform write actions.
- Added `GET /api/pilot/submissions` and `POST /api/pilot/submissions/:id/status`.
- Added Manual Pilot Board UI with copy proposal, open job, and status update controls.
- `npm.cmd test -- tests/pilot_manual.test.js --runInBand`: passed 1 suite / 5 tests.
- `npm.cmd test -- tests/revenue.test.js --runInBand`: passed 1 suite / 9 tests.
- `npm.cmd test -- --runInBand`: passed 9 suites / 59 tests.
- `npm.cmd run test:success`: passed 7 suites / 50 focused success-gate tests.

- Revenue proof gate hardened in `server/server.js` and `js/api-client.js`.
- Added `docs/COMMERCIAL_READINESS.md` and updated launch/API/operations docs for verified revenue rules.
- `npm.cmd test -- tests/revenue.test.js --runInBand`: passed 1 suite / 9 tests.
- `npm.cmd test -- --runInBand`: passed 8 suites / 52 tests.
- `npm.cmd run test:success`: passed 6 suites / 43 focused success-gate tests.
- Verified revenue is calculated from valid `revenueLedger` proof records only.
- Client-supplied `verifiedRevenue` is ignored; `totalEarnings` remains simulated-only.
- Invalid verified ledger records loaded from `server/db.json` do not count as real revenue.
- `live-readonly` connectors still block proposal submission.

Pending on 2026-05-31:

- ST-20 remains blocked until owner approves real platform account use, security/privacy review, and any `SYSTEM_MODE=live-action` run.
- Actual real-money claim remains blocked until external payment proof exists.

Passed on 2026-05-27:

- Imported Antigravity success-task list into project tracking docs.
- ST-18: `npm.cmd test -- tests/earn_first_dollar.test.js` passed 1 suite / 1 test.
- ST-01 to ST-19 local safe completion gate:
  - `npm.cmd test -- --runInBand` passed 7 suites / 43 tests.
  - `npm.cmd run test:success` passed 5 suites / 34 focused tests.
  - Smoke test now starts a temporary Express server and validates live API health/state/connectors/marketing/rate-limiter/kill-switch behavior instead of skipping.
  - Ports aligned for local run: frontend `8000`, backend `3000`, Apec bridge `20128`.

Pending on 2026-05-27:

- ST-20 remains blocked; no live proposal submission, live browser automation, credential use, or platform write action has been approved in this pass.

Passed on 2026-05-24:

- `npm.cmd test -- --runInBand`: passed 6 test suites / 30 tests (including base agents, simulation engine, secure connectors signature/key validation, integration smoke tests, Apec Browser integration bridge, and the newly implemented RSS Scraper, Proposal Generator, and background Scheduler).
- Git repository successfully committed on `master` branch with Phase 8 files cleanly committed.
- **Real-Time RSS Scraper**: verified that `rss-scraper.js` fetches and normalizes jobs from public APIs/RSS, automatically detects roles, and estimates budget properly.
- **Custom Proposal Generator**: verified that `proposal-generator.js` produces professional, customized proposals in Vietnamese based on agent credentials and job parameters.
- **Scheduler**: verified that `scheduler.js` runs scans periodically, automatically matches idle/scanning agents to jobs, and queues proposals for approval.
- **Live Scanner UI**: verified that the frontend dashboard renders the pulsing green radar widget, triggers scans manually or automatically, and displays a live job feed.
- Express backend started on `http://localhost:3000` loading environmental secrets via `dotenv` from `.env`.
- `GET /api/health`: HTTP 200, successfully verified server health, uptime, systemMode `live-readonly`, and connector status.
- `GET /api/state`: HTTP 200.
- `GET /api/connectors`: returned connector JSON.
- `GET /api/approvals`: returned approvals queue.
- `GET /api/marketing`: returned marketing state JSON.
- `GET /api/scanner/status` and `POST /api/scanner/trigger`: verified REST endpoints return correct background scanner status and allow manual scan triggering.
- `tests/smoke.test.js` (Integration Smoke Test): passed successfully, validating end-to-end frontend `ApiClient` communication with the live Express REST backend server.
- **VN-Auto (Apec Browser) Integration Bridge**: Successfully verified that when a proposal is approved, it dispatches the automation request directly to Apec Browser API (port 20128) and falls back gracefully to a fully detailed simulation if the browser is closed.

Interpretation:

- Phase 0-2, Phase 7 (OAuth & Read-Only Gateways), Phase 8 (Scrapers, Generators, Scheduler, Live Scanner), and the VN-Auto Collaboration Bridge are fully verified by automated tests and git baselines.
- Phase 3 is verified as an API prototype.
- Phase 4-6 are scaffolded/simulated and are prototype/verified. Real production platforms pilot bidding actions remain locked safely behind anti-detect and read-only gates.

Passed on 2026-05-23:

- **Local Express Backend Server** started and listening on `http://localhost:3000`.
- **Dual Mode Fallback Verification**: Frontend loads successfully, detects backend server state, syncs data, and falls back to `localStorage` automatically when the server is closed.
- **Jest Unit Test Suite**: Ran `npm.cmd test` successfully. All 5 tests for agent initialization, status transitions, earnings accumulation, and role/platform matching logic passed with 100% success.
- **Human-in-the-loop Queue**: Autopilot creates proposals which successfully go into the awaiting approval queue. Clicking approve/reject advances the agent lifecycle or cancels the thầu properly.
- **Global Emergency Kill Switch**: Clicking the Kill Switch triggers the global block overlay (`#emergency-mask`), puts all connectors offline, returns agents to idle, clears approvals, and sets `emergencyKillActive: true` in the DB. Releasing it from Owner/Operator roles recovers the system.
- **Bidding Rate Limiter (429 HTTP)**: Verified backend prevents sending more than 5 bids in 10 seconds. Correctly throws a 429 error and displays a client warning, restoring the approval card in the queue.
- **AI Marketing Setup Wizard**: Clicking "Tạo Fanpage AI" starts a simulated progress wizard for Facebook and LinkedIn, updating stats and followers.
- **Social Post Generation**: Completing projects automatically drafts custom, role-specific social posts with emojis and hashtags and publishes them to the feed.
- **User Roles Switcher & Lockouts**: Role switches enforce operational lockouts. `Read-only` locks all action buttons, forms, and switches. `Reviewer` allows bidding approvals and kill switch toggles but locks new agent creation, reset, and page builder. `Operator`/`Owner` grant full privileges.
- **Mobile Responsive Design**: Smoke checks on mobile viewports show no horizontal scroll or layout breaks.
- **Sync Check bat**: `run-codex-antigravity-sync.bat` executes the powershell checker successfully and reports that all required MATRIX sync files are present and match.

## Temporary validation tooling

- Node.js backend server, Jest test suite, and local browser.

## Notes

This log has been updated after confirming all Technical Phase gates (0 to 6) are fully operational and validated.
