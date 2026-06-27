# Module Map

Ngay 2026-05-23

## Current Files

| Path | Role | Current status |
| --- | --- | --- |
| `index.html` | Static UI shell and dashboard markup | Runtime scripts linked, filters, reset, and modal markup integrated. |
| `css/style.css` | Dark glass UI theme, responsive rules, modal/filter styles | Fully verified, responsive and polished glassmorphic styling. |
| `js/agents.js` | Agent class, role metadata, seed agents, mock job library | Domain and data logic, hybrid Node.js export added for tests. |
| `js/app.js` | DOM rendering, simulation loop, localStorage, filters, reset, modal, counters, chart updates | Fully operational, handles all state & UX logic. Browser validation passed. |
| `docs/MATRIX_PROJECT_PLAN.md` | Product plan and revenue automation ladder | Authoritative planning doc |
| `.matrix/agent-sync/*` | MATRIX coordination state | Setup baseline created |

## Current Runtime Dependencies

```text
js/app.js
  depends on INITIAL_AGENTS from js/agents.js
  depends on Agent from js/agents.js
  depends on getRandomJobForAgent from js/agents.js
  manipulates DOM from index.html
```

Required load order:

```html
<script src="js/agents.js"></script>
<script src="js/app.js"></script>
```

## Target Module Boundaries

Phase 1 can stay as browser JavaScript but should separate responsibilities:

| Future module | Responsibility |
| --- | --- |
| `src/domain/agent.*` | Agent entity, status values, rate and role metadata |
| `src/domain/opportunity.*` | Opportunity/job shape, platform metadata |
| `src/domain/proposal.*` | Proposal draft, approval state, revision metadata |
| `src/domain/event.*` | AgentEvent schema and event names |
| `src/services/simulationEngine.*` | Deterministic demo state transitions |
| `src/services/opportunityScoring.*` | Fit score, risk score, revenue score |
| `src/services/proposalDrafting.*` | Draft proposal from opportunity and agent profile |
| `src/services/revenueAnalytics.*` | Funnel metrics and profit/revenue calculations |
| `src/stores/demoStore.*` | localStorage seed, save, reset, migrate |
| `src/ui/renderers.*` | Render cards, logs, counters, chart, filters |
| `src/connectors/*` | Safe adapter layer for external sources |
| `tests/*` | Unit and browser smoke tests |

## Ownership Rules

- Domain modules should not read or write the DOM.
- Services should return data and events, not HTML strings.
- UI renderers can format text but should not decide win/loss or approval policy.
- Connectors can fetch or submit through allowed APIs but cannot bypass approval workflow.
- Metrics should be derived from state/events, not manually patched in multiple places.

## Migration Order

1. Record browser validation for the current wired runtime.
2. Extract seed data and constants from `js/agents.js`.
3. Extract simulation tick logic from `js/app.js`.
4. Add tests around scoring and status transitions.
5. Move to `src/` and package tooling if complexity justifies it.

## Known Coupling To Reduce

- `app.js` owns state, DOM rendering, chart logic, simulation, logs, and form handling.
- Agent cards are rendered through template strings with business labels embedded.
- Revenue chart reads from mutable weekly array.
- Proposal copy and job mock data live together.
- No central event log yet.
