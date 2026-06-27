# Handoff Queue

Updated: 2026-05-31

## Now

1. Keep ST-20 live pilot blocked until explicit owner approval and security review.
2. If the owner approves a real pilot, run a separate security/privacy review before any credential, browser profile, or platform write action.
3. Manual First-Dollar Pilot is implemented for RemoteOK/manual + `live-readonly`; next real-world action is owner-operated manual submission and payment proof capture.
4. Current clean runtime gate: approvals `0`, pilot submissions `3`, verified revenue `$0`.

## Next

1. Owner manually submits the `ready` Bored Panda `Video Editor` proposal outside the repo and updates Manual Pilot Board status to `submitted_manually`.
2. Add verified payment proof to revenue ledger if a paid job completes.
3. Review the `Executive Assistant` and `Virtual Receptionist` pilots before submission because readiness flags role-fit/low-budget risks.
4. Explore OAuth2/official API workflow structures only after the live-pilot approval gate is opened.
5. Add browser viewport screenshots if visual release evidence is required.

## Completed

1. Imported external Antigravity `success_tasks.md` into repo-local docs.
2. Created MATRIX success-task implementation map.
3. Completed ST-01 to ST-19 for the local safe prototype boundary.
4. Passed `npm.cmd test -- --runInBand` with 7 suites / 43 tests.
5. Passed `npm.cmd run test:success` with 5 suites / 34 focused success-gate tests.
6. Converted `tests/smoke.test.js` from optional external-server check into a real temporary Express smoke test.
7. Aligned runtime ports and Apec bridge config.
8. Initialize git and commit the current verified baseline.
9. Refresh roadmap/readiness docs so Phase 4-6 are marked prototype/simulated.
10. Add backend tests for approval gating, rate limiter, kill switch, and marketing endpoints.
11. Add `/api/health` and align `docs/API_CONTRACT.md` with implemented endpoints.
12. Add one integration smoke test (`tests/smoke.test.js`) covering frontend + backend.
13. Implemented verified revenue proof gate and commercial readiness docs.
14. Passed `npm.cmd test -- --runInBand` with 8 suites / 52 tests.
15. Passed `npm.cmd run test:success` with 6 suites / 43 focused success-gate tests.
16. Implemented Manual First-Dollar Pilot Board and pilot submission API.
17. Passed `npm.cmd test -- tests/pilot_manual.test.js --runInBand` with 1 suite / 5 tests.
18. Passed `npm.cmd test -- --runInBand` with 9 suites / 59 tests.
19. Passed `npm.cmd run test:success` with 7 suites / 50 focused success-gate tests.
20. Added pilot readiness scoring, proposal update API, Markdown export endpoint, and `docs/FIRST_DOLLAR_SUBMISSION_PACK.md`.
21. Passed `npm.cmd test -- tests/pilot_manual.test.js --runInBand` with 1 suite / 7 tests.
22. Passed `npm.cmd test -- --runInBand` with 9 suites / 61 tests.
23. Passed `npm.cmd run test:success` with 7 suites / 52 focused success-gate tests.

## Blocked Until Approved

- ST-20 live pilot with `SYSTEM_MODE=live-action`.
- Live platform write connectors.
- Credential storage.
- Automated proposal sending.
- Payment/revenue claims beyond simulation.
- Marking pilot submissions `verified_paid` without a verified revenue proof.

- [manual-first-dollar-pilot] implemented-by-Codex / ready-for-owner-operation: RemoteOK/manual submission board, status tracking, and verified proof gate.
