# AgentGig.ai Architecture

Ngay 2026-05-23

## Mission

AgentGig.ai la revenue automation cockpit cho operator dieu khien doi AI agent tim co hoi kiem tien, xep hang job, soan proposal, ho tro fulfillment, va toi uu loi nhuan theo du lieu.

Kien truc phai giu 2 muc tieu cung luc:

- Tang toc pipeline kiem tien bang tu dong hoa.
- Giu operator co quyen kiem soat voi moi hanh dong live co rui ro ve tai khoan, tien, uy tin, hoac du lieu khach hang.

## Current Architecture

Trang hien tai la static browser app:

```text
index.html
css/style.css
js/agents.js
js/app.js
docs/MATRIX_PROJECT_PLAN.md
```

Current runtime intent:

```text
index.html
  -> css/style.css
  -> js/agents.js     domain-ish model + mock job library
  -> js/app.js        DOM rendering + simulation loop + form handlers
```

Current runtime status: `index.html` now loads `js/agents.js` before `js/app.js`, so the dashboard has a wired simulation runtime.

## Target Architecture

Target gan nhat la monolith frontend co domain modules ro rang. Backend/API chi duoc them sau khi demo MVP chay tot.

```text
Browser UI
  -> Domain models
  -> Application services
  -> Local persistence
  -> Event log
  -> Optional backend API
  -> Safe platform connectors
```

### Layers

Presentation:
- Render dashboard, forms, tables, filters, modal review, charts, and logs.
- Khong chua business rules quan trong ngoai mapping UI state.

Domain:
- Agent, Opportunity, Proposal, Bid, Contract, FulfillmentTask, RevenueMetric, AgentEvent.
- Chua invariant: status transitions, score ranges, approval requirement, action modes.

Application services:
- Opportunity scoring.
- Proposal drafting.
- Simulation engine.
- Approval workflow.
- Fulfillment planning.
- Revenue analytics.

Persistence:
- Phase 1: `localStorage` cho demo state.
- Phase 3+: backend database cho agents, opportunities, proposals, events, approvals, metrics.

Connectors:
- Phase 0-2: mock/manual import only.
- Phase 4+: read-only connector truoc, live-action connector sau.
- Khong dung cookie dump, stolen token, hay hidden browser session reuse.

Observability:
- Append-only event log.
- Connector health.
- Error queue.
- Revenue funnel metrics.

Governance:
- Mode gates: `simulation`, `manual-review`, `live-readonly`, `live-action`.
- Human approval bat buoc truoc action live co anh huong tai khoan, khach hang, tien, hoac proposal.

## Revenue Automation Flow

```text
Opportunity source
  -> Normalize opportunity
  -> Score and risk-check
  -> Draft proposal
  -> Operator review
  -> Approved action
  -> Fulfillment assist
  -> Delivery record
  -> Revenue analytics
  -> Learning loop
```

## Action Modes

`simulation`:
- Mock data only.
- Khong ket noi tai khoan that.
- Dung cho demo, UX, training, and tests.

`manual-review`:
- Co the import job/opportunity tu file hoac copy-paste.
- AI tao score/proposal draft.
- Operator tu gui ben ngoai he thong.

`live-readonly`:
- Connector co the doc job/opportunity tu nguon duoc phep.
- Khong gui proposal, message, bid, hoac thay doi tai khoan.

`live-action`:
- Connector co the chuan bi va thuc thi action live.
- Chi cho phep sau approval, audit log, rate limit, and kill switch.

## Core Entities

Agent:
- Identity, role, platform scope, min rate, status, success metrics.

Opportunity:
- Source, platform, client, budget, skills, deadline, raw text, normalized fields.

Score:
- Fit score, revenue score, risk score, confidence, reasons.

Proposal:
- Draft text, assumptions, estimate, deliverables, revision status, approval status.

AgentEvent:
- Append-only record for every state change or action.

RevenueMetric:
- Bid count, win count, gross revenue, cost estimate, net profit estimate, conversion rate.

## Safety Boundary

The product can automate analysis, drafting, ranking, and assistive work early.

The product must not automate live account actions until these are present:

- Explicit connector mode.
- Official or allowed integration path.
- Operator approval workflow.
- Audit log.
- Rate limit and kill switch.
- Secret storage outside repo.
- Security/privacy review.

## Architecture Decisions

ADR-001: Start static, migrate only when needed.
- Keep current static app for Phase 0.
- Introduce Vite/TypeScript when module boundaries and tests become important.

ADR-002: Event log is the source of operational truth.
- Dashboard metrics should be derivable from events once backend exists.
- Current counters can remain in memory for simulation.

ADR-003: Live action is gated by approval.
- The default product mode is assistive automation, not blind autonomous outreach.

ADR-004: Connectors are adapters, not business logic.
- Scoring, approval, and revenue optimization stay inside core services.

## Immediate Architecture Gaps

- No test harness.
- No separation between UI rendering and simulation rules.
- No API contract or connector implementation yet.
- No backend persistence beyond localStorage.
- No automated validation for the current demo flow.
- The folder is not a git repository yet.
