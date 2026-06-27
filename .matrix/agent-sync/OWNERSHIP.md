# Ownership Map

Updated: 2026-05-23

## Active Owner

Codex/MATRIX owns current setup and validation pass.

## Path Groups

| Path | Owner | Notes |
| --- | --- | --- |
| `index.html` | Codex/MATRIX | UI shell, script wiring, simulation controls |
| `css/style.css` | Codex/MATRIX | Dashboard styling and responsive behavior |
| `js/agents.js` | Codex/MATRIX | Agent model and mock opportunity data |
| `js/app.js` | Codex/MATRIX | Simulation engine, persistence, rendering, modal, filters |
| `docs/*` | Codex/MATRIX | Architecture, roadmap, security, connector docs |
| `MATRIX_HANDOFF.md` | Codex/MATRIX | Project-level handoff |
| `.matrix/agent-sync/*` | MATRIX | Coordination state |

## Conflict Rule

Before another agent edits `index.html`, `css/style.css`, `js/app.js`, or `js/agents.js`, update this file and assign a non-overlapping path group.

