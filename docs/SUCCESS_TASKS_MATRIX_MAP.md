# MATRIX Success Task Implementation Map

Updated: 2026-05-27

Purpose: convert the external Antigravity `success_tasks.md` list into a repo-local MATRIX execution map with owner paths, sequencing, risk gates, and validation commands.

## Implementation Slices

| Slice | Task IDs | Goal | Primary owner paths | Validation |
| --- | --- | --- | --- | --- |
| Scanner hardening | ST-01 to ST-05 | Confirm RSS source selection, network failure tolerance, parsing, budget extraction, and role classification. | `server/scrapers/rss-scraper.js`, `server/scheduler.js`, `tests/scraper.test.js`, `.env.example` | `npm.cmd test -- tests/scraper.test.js` plus manual invalid-feed check. |
| Matching and proposals | ST-06 to ST-08 | Keep approvals queue bounded, remove duplicate opportunities, improve Vietnamese proposal templates. | `server/scheduler.js`, `server/scrapers/proposal-generator.js`, `server/server.js`, `tests/smoke.test.js` | Queue saturation test, duplicate scan test, proposal fixture review. |
| Safety controls | ST-09 to ST-11 | Validate 429 limiter, kill switch persistence, and Apec/VN-Auto workstation fallback without live credentials. | `server/server.js`, `js/app.js`, `tests/connectors.test.js`, `tests/smoke.test.js` | `npm.cmd test -- tests/connectors.test.js tests/smoke.test.js`; manual kill-switch UI check. |
| Frontend sync | ST-12 to ST-15 | Verify polling, UI terminal logs, filters, and responsive behavior. | `js/api-client.js`, `js/app.js`, `css/style.css`, `index.html` | Browser smoke across desktop/mobile plus `/api/state` polling observation. |
| Persistence and roles | ST-16 to ST-17 | Confirm offline fallback and role lockouts. | `js/api-client.js`, `js/app.js`, `server/server.js`, `tests/smoke.test.js` | Backend-offline reload test and role matrix click test. |
| Test gate | ST-18 to ST-19 | Re-run current automated confidence suite. | `tests/*.test.js`, `package.json` | `npm.cmd test -- tests/earn_first_dollar.test.js`; `npm.cmd test -- --runInBand`. |
| Live pilot boundary | ST-20 | Keep live proposal sending blocked until owner approval and security review. | `docs/SECURITY_PRIVACY.md`, `docs/CONNECTORS.md`, `docs/LAUNCH_READINESS.md`, `docs/RELEASE_CHECKLIST.md` | No live-action command. Requires explicit approval, official API/consent path, audit trail, and rollback plan. |

## Current MATRIX Priority

1. Import and preserve the task list in `docs/SUCCESS_TASKS.md`. Done on 2026-05-27.
2. Run ST-18 and ST-19 to establish a fresh test baseline. Done on 2026-05-27.
3. Validate ST-01 to ST-17 against current code and mark each task as pass/fail with evidence. Done on 2026-05-27.
4. Convert failed validations into small implementation tasks. Done for the local safe boundary.
5. Keep ST-20 blocked until a separate live-pilot review is approved.

## Fresh Evidence

| Task | Result | Evidence |
| --- | --- | --- |
| ST-01 to ST-05 | pass | `tests/scraper.test.js` validates HTTP 410 graceful fallback, complex XML parsing, fixed/hourly/USD/EUR/VND budgets, stable IDs, and `other` role fallback. |
| ST-06 to ST-08 | pass | `tests/scraper.test.js` validates max-10 approvals, duplicate/unknown-role skip behavior, and at least 6 proposal templates per role. |
| ST-09 to ST-11 | pass | `tests/smoke.test.js` validates HTTP 429 and kill-switch persistence; `tests/connectors.test.js` validates Apec bridge port `20129` and safe simulation fallback. |
| ST-12 to ST-17 | pass | `tests/ui-contract.test.js` validates source contracts for 3-second polling, terminal log sync, filters, responsive guards, offline localStorage fallback, and visible role lockouts. |
| ST-18 | pass | `tests/earn_first_dollar.test.js` passed the simulated first-dollar lifecycle on 2026-05-27. |
| ST-19 | pass | `npm.cmd test -- --runInBand` passed 7 suites / 43 tests on 2026-05-27; `npm.cmd run test:success` passed 5 suites / 34 focused tests. |
| ST-20 | blocked | No live proposal submission, credential use, account automation, or `SYSTEM_MODE=live-action` run was performed. |

## Validation Commands

```powershell
npm.cmd test -- tests/earn_first_dollar.test.js
npm.cmd test -- --runInBand
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .matrix\agent-sync\check-codex-antigravity-sync.ps1
```

## Risk Gates

- Do not run `SYSTEM_MODE=live-action` as part of this task list import.
- Do not use browser cookies, exported sessions, hidden credentials, or account automation shortcuts.
- Treat Apec Browser port `20129` as a local integration bridge that must be mocked or consent-driven until approved.
- Treat revenue as simulated until official connectors, approval logs, and payment/account risk checks are complete.

## Handoff Output Expected From Next Agent

The next Codex/Antigravity pass should update this file or `docs/SUCCESS_TASKS.md` with one of:

- `pass`: command/manual evidence and date.
- `fail`: failing assertion, affected file, and proposed fix.
- `blocked`: missing credential, missing approval, unavailable service, or live-action boundary.
