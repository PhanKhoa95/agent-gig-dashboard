# Security And Privacy Architecture

Ngay 2026-05-23

## Security Position

AgentGig.ai aims to automate money-making workflows, so trust boundaries must be explicit. The system can assist with analysis and drafting early, but live actions need approval, logging, and permission checks.

## Data Classes

Public/demo data:
- Mock jobs.
- Demo agents.
- Simulated revenue.

Operator data:
- Agent names.
- Strategy settings.
- Minimum rate.
- Approval decisions.

Platform data:
- Job listings.
- Client names.
- Proposal drafts.
- Connector metadata.

Sensitive data:
- API keys.
- OAuth tokens.
- Customer messages.
- Payment or contract data.
- Personal data from clients or freelancers.

## Non-Negotiables

- Do not commit secrets.
- Do not load cookie/token dumps into the app.
- Do not automate live platform actions without explicit approval.
- Do not present simulated revenue as guaranteed real revenue.
- Do not store platform passwords in local source files.
- Do not send private client data to external AI without a clear policy.

## Permission Model

Future roles:

Owner:
- Configure workspace, connectors, billing, and live-action policy.

Operator:
- Create agents, review proposals, approve actions if allowed.

Reviewer:
- Review drafts and fulfillment outputs.

Readonly:
- View dashboard and metrics.

## Approval Rules

Approval is required for:

- Sending a proposal.
- Messaging a client.
- Changing profile/account settings.
- Accepting or declining a contract.
- Uploading deliverables to a client platform.
- Any action that can affect money, reputation, or account standing.

Approval record must include:

- Who approved.
- What content/action was approved.
- Target platform/account.
- Timestamp.
- Connector mode.
- Related event ids.

## Secrets

Phase 0-2:
- No secrets should exist.

Phase 3+:
- Use `.env.local` for local development.
- Add `.env.example` with placeholder names only.
- Use platform secret manager for deployment.
- Redact secrets in logs.

## Logging

Keep:
- Event type.
- Actor.
- Target.
- Mode.
- Timestamp.
- Non-sensitive metadata.

Avoid:
- Passwords.
- Full tokens.
- Raw cookies.
- Full private client conversations unless retention policy exists.

## AI Data Boundary

Before using external AI for real data:

- Identify what data is sent.
- Redact unnecessary personal data.
- Record provider/model/config.
- Add opt-in or operator confirmation for sensitive payloads.
- Keep generated drafts reviewable.

## Phase Gates

Phase 0:
- Demo mode label.
- No live connector.

Phase 1:
- Local demo persistence only.
- Reset data control.

Phase 2:
- Tests around state and action modes.

Phase 3:
- API rejects live action without approval.
- Audit log schema exists.

Phase 4:
- Connector secrets outside repo.
- Read-only connector before live action.
- Security review before live mode.

Phase 5:
- Roles, retention, incident response, export/delete process.

## Incident Controls

Minimum future controls:

- Disable connector.
- Pause all agents.
- Export event log.
- Mark action as failed/reverted when possible.
- Rotate affected credentials.
- Review approval trail.

