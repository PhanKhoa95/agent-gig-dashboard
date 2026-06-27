# Connector Architecture

Ngay 2026-05-23

## Purpose

Connectors bring opportunities into AgentGig.ai and, later, execute approved actions. They are the riskiest part of the system and must be isolated from core business rules.

## Allowed Integration Paths

Allowed:
- Official APIs.
- User-approved exports/imports.
- Webhooks provided by the platform.
- Email parsing when the mailbox owner grants access.
- Manual copy-paste/import for early MVP.

Not allowed:
- Stolen or exported cookies.
- Raw browser session reuse.
- Hidden automated login without consent.
- Scraping that violates platform terms.
- Storing platform passwords or tokens in repo files.

## Connector Modes

`mock`:
- Uses local sample data.
- Safe for development and demo.

`manual-import`:
- Operator imports job data manually.
- No live account access.

`read-only`:
- Connector reads allowed opportunity data.
- Cannot send messages, bids, proposals, or profile changes.

`live-action`:
- Connector can perform approved actions only.
- Requires audit log, rate limit, and kill switch.
- Dashboard remains the control plane. VN-Auto/Apec Browser is the automation workstation where browser sessions, agent execution, form filling, and approved work actions happen.

## VN-Auto/Apec Automation Workstation

Treat VN-Auto/Apec Browser as the local workstation for work execution, not as the primary dashboard. The dashboard decides what is approved; the workstation performs the browser-side task after the live-action gate is armed.

Rules:

- Keep credentials, cookies, profiles, and payment data inside the workstation or platform-approved vaults, not inside this repo.
- Use only accounts and workflows the Owner controls and the platform permits.
- If the workstation API is unavailable, connector execution must fail instead of reporting a fake successful proposal.
- Keep a manual review step before any proposal or client-facing action.

## Connector Interface

Every connector should expose:

```text
id
displayName
mode
health()
syncOpportunities()
normalizeOpportunity(raw)
prepareAction(action)
executeApprovedAction(action, approval)
disable()
```

## First Connector Strategy

Start with manual import or mock connector.

Then choose one real source for read-only integration based on:

- Clear permission path.
- Low credential risk.
- Stable data format.
- High value opportunity feed.
- Easy disable/rollback.

## Connector Event Requirements

Every connector operation creates events:

- `connector.health.checked`
- `connector.sync.started`
- `connector.sync.completed`
- `connector.sync.failed`
- `opportunity.detected`
- `proposal.action.prepared`
- `proposal.action.executed`
- `connector.disabled`

## Risk Controls

- Per-connector rate limits.
- Per-platform allowlist.
- Dry-run mode.
- Kill switch.
- Read-only default.
- No live action without approval.
- Redacted logs.
- Secret storage outside repo.

## Connector Readiness Gate

A connector is not ready for live action until:

- Read-only sync works.
- Dry-run action works.
- Approval workflow works.
- Audit events are complete.
- Secrets are managed outside repo.
- Operator can disable connector quickly.
