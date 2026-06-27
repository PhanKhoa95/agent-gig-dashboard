# MATRIX Agent Sync

This folder is the coordination area for AgentGig.ai work inside this single project root.

Source-of-truth project folder:

```text
C:\Users\pkhoa\OneDrive - ueh.edu.vn\Tai lieu\agent-gig-dashboard
```

## Rules

- Keep one source-of-truth folder for this project.
- Do not record secrets, API keys, cookies, tokens, customer data, or payment data here.
- Update `SYNC_STATE.md` when project status changes.
- Update `OWNERSHIP.md` before parallel agents edit overlapping areas.
- Update `HANDOFF_QUEUE.md` with concrete next tasks only.
- Update `VALIDATION_LOG.md` after checks.

## Current Project Mode

Current mode is `simulation`.

Live connector work is blocked until approval workflow, audit log, connector rules, and security review are implemented.

## Windows Launcher

Run this from the project root when you want a quick local coordination check:

```bat
run-codex-antigravity-sync.bat
```

It verifies the required `.matrix/agent-sync/` files, writes `LAST_SYNC_CHECK.md`, and reports whether this folder is currently a git repository. It does not run a live sync daemon and does not automate Antigravity UI actions.
