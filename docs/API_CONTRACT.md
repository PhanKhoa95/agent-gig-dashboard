# API Contract & System Boundaries

Ngay 2026-05-24

This document defines the REST API contract for the **AgentGig.ai autonomous freelance network cockpit**. It distinguishes clearly between features that are **verified** in our local Express prototype, features that operate as **simulations**, and future **target integration endpoints** for production release.

---

## 1. System Integration Boundaries

```mermaid
graph TD
    UI[Browser UI App] -->|ES Modules| AC[ApiClient Dual-Mode]
    AC -->|Offline Mode| LS[(Browser localStorage)]
    AC -->|Online Mode 200 OK| EX[Express REST Server]
    EX -->|State Sync| DB[(server/db.json)]
    EX -->|Rate Limiter 429| EX
    EX -.->|Future Target| LA[Official Platform APIs]
    
    style LS fill:#f59e0b,stroke:#d97706,stroke-width:2px,color:#fff
    style DB fill:#10b981,stroke:#059669,stroke-width:2px,color:#fff
    style LA fill:#ef4444,stroke:#dc2626,stroke-width:2px,color:#fff,stroke-dasharray: 5 5
```

- **VERIFIED PROTOTYPE (Hiện hữu & Đã kiểm định):** Clean hybrid online/offline architecture. The system successfully boots an Express backend server on port `3000` writing metadata to `db.json`, automatically falling back to browser `localStorage` offline.
- **SIMULATED (Giả lập):** Earnings, platform connect pings, resource AI token costs, and social marketing automation operate inside a secure simulation sandbox. No real money or outbound network requests are made.
- **FUTURE TARGET (Mục tiêu sản xuất):** High-security connections, official API credentials, and write actions to real Upwork / ugig / vLance platforms.

---

## 2. Core Resource Schemas

### Agent (Verified Prototype)
Represents a simulated AI agent deployed in the fleet.
```json
{
  "id": "agent-1",
  "name": "AegisCoder-V4",
  "role": "developer",
  "platform": "all",
  "minRate": 50,
  "earnings": 2450,
  "jobsCount": 6,
  "successRate": 92,
  "status": "idle | scanning | bidding | working | awaiting_approval",
  "progress": 0,
  "activeJob": null,
  "matchScore": null
}
```

### Opportunity (Simulated)
Simulated project found on portals matching Agent role and platform.
```json
{
  "id": "job-1",
  "title": "Xây dựng Web Dashboard quản lý năng lượng",
  "client": "Vortex Energy Corp",
  "budget": 2800,
  "type": "fixed",
  "platform": "Upwork",
  "role": "developer",
  "desc": "Cần xây dựng giao diện Dashboard React hiện đại...",
  "proposal": "Xin chào Vortex Energy..."
}
```

### Connector (Verified Prototype with Simulated Pings)
Tracks connectivity state of integrated portals.
```json
{
  "id": "upwork",
  "name": "Upwork (Quốc tế)",
  "status": "active | offline",
  "ping": 24,
  "bidsCount": 126
}
```

### Social Post (Verified Prototype with Simulated Followers)
Mock marketing PR campaigns published on completion.
```json
{
  "id": "post-1716480000",
  "platform": "facebook | linkedin",
  "authorName": "AegisCoder-V4",
  "authorRole": "Full-stack Developer",
  "content": "🔥 [DỰ ÁN PHÁT TRIỂN HOÀN THÀNH XUẤT SẮC] 🔥...",
  "visualTitle": "Xây dựng Web Dashboard...",
  "visualValue": "$2800",
  "timestamp": "2026-05-24T08:00:00Z"
}
```

---

## 3. Endpoints Registry

### State & Agents (Verified Prototypes)
- `GET /api/health` - Check backend service health, system mode, uptime, and database count statistics.
- `GET /api/readiness` - Return money-making readiness score, real-revenue claim gate, blockers, warnings, next actions, and VN-Auto/Apec workstation URL.
- `GET /api/state` - Fetch entire synchronized database state.
- `POST /api/state` - Sync complete frontend client state.
- `GET /api/agents` - List all active agents.
- `POST /api/agents` - Deploy/Register a new agent.
- `POST /api/agents/update` - Modify agent progress, earnings, or transition status.

### Approvals (Verified Prototypes)
- `GET /api/approvals` - Fetch pending thầu queue.
- `POST /api/approvals` - Queue a drafted proposal for review.
- `POST /api/approvals/action` - Resolve thầu (approve/reject). Gated by the 429 rate limiter.

### Connectors & Security (Verified Prototypes)
- `GET /api/connectors` - Monitor connectivity status and simulated network ping fluctions.
- `POST /api/connectors/kill` - Global Emergency Kill Switch (active: locks autopilot, disconnects portals, returns agents to idle, clears queue).
- `POST /api/connectors/:id/sync` - Synchronize and ingest live opportunities from external platform webhook/payload with crypto HMAC or API Key verification. Automatically matches idle/scanning agents and queues them into human approvals list.

### Marketing Cockpit (Verified Prototypes)
- `GET /api/marketing` - Fetch PR social feed and follower counts.
- `POST /api/marketing/posts` - Publish a new marketing post, scaling simulated followers.
- `POST /api/marketing/fanpages/build` - Wizard trigger to build mock Facebook/LinkedIn fanpages.

### Revenue Proof Gate (Verified Prototype)
- `GET /api/revenue/ledger` - Fetch payment proof records. Empty ledger means no verified revenue.
- `POST /api/revenue/proof` - Add a revenue proof record. The server validates required proof metadata before any `verifiedRevenue` update.

Verified revenue is never accepted directly from the client. The server calculates it from `revenueLedger` entries where `status=verified` and all proof fields are valid.

Required proof record shape:

```json
{
  "platform": "Upwork",
  "jobRef": "client-or-contract-reference",
  "amount": 250,
  "currency": "USD",
  "proofType": "screenshot | invoice | bank_statement | platform_payout | client_receipt | other",
  "proofTimestamp": "2026-05-31T07:00:00.000Z",
  "status": "simulated | pending | verified",
  "verificationStatus": "simulated | pending_proof | verified"
}
```

### Manual Pilot Board (Verified Prototype)
- `GET /api/pilot/submissions` - Fetch manual first-dollar pilot submission packages.
- `GET /api/pilot/submissions/export` - Export a copy/paste Markdown submission pack for owner-only manual submission.
- `POST /api/pilot/submissions/:id/proposal` - Update owner-reviewed manual proposal text without submitting it.
- `POST /api/pilot/submissions/:id/status` - Update manual pilot status. `verified_paid` requires a `revenueProofId` that points to a verified revenue proof.

In `SYSTEM_MODE=live-readonly`, `POST /api/approvals/action` with `action=approve` creates a manual pilot submission instead of calling any connector, Apec Browser, or platform write action.
If a job description contains simple application requirements such as "mention the word X" or "tag Y", the pilot package preserves those terms in `applicationRequirements` and appends any missing terms to the proposal before it reaches the Manual Pilot Board.

Manual pilot submission shape:

```json
{
  "id": "pilot-1780000000000-abcd",
  "approvalId": "app-1780000000000",
  "agentId": "agent-1",
  "platform": "RemoteOK",
  "jobId": "remoteok-123",
  "jobTitle": "React Dashboard",
  "jobLink": "https://remoteok.com/remote-jobs/...",
  "client": "Client Co",
  "budget": 450,
  "proposalText": "Proposal copied by the operator",
  "applicationRequirements": [
    { "type": "required_word", "value": "PURE" },
    { "type": "required_tag", "value": "ROjox" }
  ],
  "readiness": {
    "level": "ready | review | blocked",
    "score": 100,
    "warnings": [],
    "requiredTerms": ["PURE", "ROjox"]
  },
  "status": "ready_to_submit | submitted_manually | client_replied | won | lost | paid_pending_proof | verified_paid",
  "createdAt": "2026-05-31T07:00:00.000Z",
  "submittedAt": null,
  "outcomeAt": null,
  "revenueProofId": null,
  "notes": "Manual submission outside AgentGig.ai"
}
```

### Action Outbounds (Future Targets)
- `POST /api/actions/send-proposal` - **FUTURE TARGET** to execute live API outreach to external platforms. Currently locked out securely by absolute read-only safety gates (returning HTTP 405/501).

---

## 4. Security & Safety Gateways (Verified Prototypes)

### Bidding Rate Limiter (HTTP 429)
Limits bidding approvals to **max 5 actions in 10 seconds** to avoid bot-flagging:
```json
{
  "error": "Too Many Requests",
  "message": "Tần suất chào thầu vượt quá giới hạn an toàn (tối đa 5 thầu/10 giây)."
}
```

### Emergency Lockout Middleware (HTTP 503)
Blocks all modifying POST requests if the global Kill Switch is active:
```json
{
  "error": "Service Unavailable",
  "message": "HỆ THỐNG ĐÃ KÍCH HOẠT KHÓA KHẨN CẤP. Mọi yêu cầu tương tác bị tạm khóa!"
}
```
