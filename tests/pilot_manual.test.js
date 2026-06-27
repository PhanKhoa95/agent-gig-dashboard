// =========================================================
// PILOT_MANUAL.TEST.JS - MANUAL FIRST-DOLLAR PILOT GATE
// =========================================================

const fs = require('fs');
const path = require('path');

const UpworkConnector = require('../server/connectors/upwork-connector');
const UgigConnector = require('../server/connectors/ugig-connector');

const DB_PATH = path.join(__dirname, '../server/db.json');

describe('Manual first-dollar pilot in live-readonly mode', () => {
    let serverModule;
    let baseUrl;
    let originalDbText;
    let originalEnv;
    let upworkSpy;
    let ugigSpy;

    const seedManualApproval = () => {
        const db = JSON.parse(originalDbText);
        const job = {
            id: 'remoteok-manual-001',
            source: 'remoteok-api',
            platform: 'Upwork',
            title: 'RemoteOK Manual Pilot React Dashboard',
            client: 'Manual Client Co',
            budget: 450,
            type: 'fixed',
            role: 'developer',
            desc: 'Manual pilot opportunity sourced from RemoteOK-style scan. Please mention the word **PURE** and tag ROjox when applying.',
            proposal: 'Hello Manual Client Co, I can build this dashboard with a safe manual pilot workflow.',
            link: 'https://remoteok.com/remote-jobs/remote-manual-pilot-001'
        };

        db.agents = [{
            id: 'agent-manual-1',
            name: 'ManualPilot-Agent',
            role: 'developer',
            roleLabel: 'Full-stack Developer',
            avatar: 'fa-solid fa-code',
            platform: 'all',
            minRate: 25,
            earnings: 0,
            jobsCount: 0,
            successRate: 90,
            status: 'awaiting_approval',
            activeJob: job,
            progress: 0,
            matchScore: 96
        }];
        db.approvals = [{
            id: 'app-manual-1',
            agentId: 'agent-manual-1',
            agentName: 'ManualPilot-Agent',
            job,
            matchScore: 96,
            timestamp: new Date().toISOString()
        }];
        db.logs = [];
        db.pilotSubmissions = [];
        db.revenueLedger = [];
        db.emergencyKillActive = false;
        fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), 'utf8');
        return db;
    };

    beforeAll(async () => {
        originalDbText = fs.readFileSync(DB_PATH, 'utf8');
        originalEnv = {
            PORT: process.env.PORT,
            SYSTEM_MODE: process.env.SYSTEM_MODE,
            AGENTGIG_DISABLE_SCHEDULER: process.env.AGENTGIG_DISABLE_SCHEDULER
        };

        process.env.PORT = '0';
        process.env.SYSTEM_MODE = 'live-readonly';
        process.env.AGENTGIG_DISABLE_SCHEDULER = 'true';

        upworkSpy = jest.spyOn(UpworkConnector.prototype, 'executeApprovedAction');
        ugigSpy = jest.spyOn(UgigConnector.prototype, 'executeApprovedAction');

        serverModule = require('../server/server.js');

        if (!serverModule.server.listening) {
            await new Promise(resolve => serverModule.server.once('listening', resolve));
        }
        const port = serverModule.server.address().port;
        baseUrl = `http://127.0.0.1:${port}`;
    });

    afterAll(done => {
        fs.writeFileSync(DB_PATH, originalDbText, 'utf8');
        upworkSpy.mockRestore();
        ugigSpy.mockRestore();

        if (serverModule) {
            serverModule.scheduler.stop();
            serverModule.biddingRateLimiter.reset();
        }

        for (const [key, value] of Object.entries(originalEnv)) {
            if (value === undefined) {
                delete process.env[key];
            } else {
                process.env[key] = value;
            }
        }

        if (serverModule && serverModule.server.listening) {
            serverModule.server.close(done);
        } else {
            done();
        }
    });

    beforeEach(() => {
        seedManualApproval();
        upworkSpy.mockClear();
        ugigSpy.mockClear();
        serverModule.biddingRateLimiter.reset();
    });

    test('approve in live-readonly creates a manual pilot submission instead of platform write', async () => {
        const res = await fetch(`${baseUrl}/api/approvals/action`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ agentId: 'agent-manual-1', action: 'approve' })
        });

        expect(res.status).toBe(200);
        const body = await res.json();
        expect(body.success).toBe(true);
        expect(body.manualPilot).toBe(true);
        expect(body.pilotSubmission.status).toBe('ready_to_submit');
        expect(body.pilotSubmission.jobLink).toContain('remoteok.com');
        expect(body.pilotSubmission.proposalText).toContain('PURE');
        expect(body.pilotSubmission.proposalText).toContain('ROjox');
        expect(body.pilotSubmission.readiness.requiredTerms).toEqual(['PURE', 'ROjox']);

        expect(upworkSpy).not.toHaveBeenCalled();
        expect(ugigSpy).not.toHaveBeenCalled();

        const db = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
        expect(db.approvals).toHaveLength(0);
        expect(db.pilotSubmissions).toHaveLength(1);
        expect(db.agents[0].status).toBe('idle');
        expect(db.logs[0].message).toContain('KHÔNG gửi proposal tự động');
        expect(db.logs[0].message).not.toContain('Kích hoạt thầu live');
    });

    test('pilot submission proposal can be updated without changing status', async () => {
        const approveRes = await fetch(`${baseUrl}/api/approvals/action`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ agentId: 'agent-manual-1', action: 'approve' })
        });
        const approved = await approveRes.json();

        const updateRes = await fetch(`${baseUrl}/api/pilot/submissions/${approved.pilotSubmission.id}/proposal`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                proposalText: 'Updated manual proposal with PURE and ROjox included for compliance.',
                applicationRequirements: [
                    { type: 'required_word', value: 'PURE' },
                    { type: 'required_tag', value: 'ROjox' }
                ],
                notes: 'Owner-reviewed revision.'
            })
        });

        expect(updateRes.status).toBe(200);
        const body = await updateRes.json();
        expect(body.submission.status).toBe('ready_to_submit');
        expect(body.submission.proposalText).toContain('Updated manual proposal');
        expect(body.submission.notes).toBe('Owner-reviewed revision.');
        expect(body.submission.readiness.warnings.map(w => w.code)).not.toContain('missing_application_requirement');
    });

    test('manual pilot export returns a copy/paste submission pack', async () => {
        await fetch(`${baseUrl}/api/approvals/action`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ agentId: 'agent-manual-1', action: 'approve' })
        });

        const exportRes = await fetch(`${baseUrl}/api/pilot/submissions/export`);
        expect(exportRes.status).toBe(200);
        expect(exportRes.headers.get('content-type')).toContain('text/markdown');
        const pack = await exportRes.text();
        expect(pack).toContain('AgentGig First-Dollar Manual Submission Pack');
        expect(pack).toContain('RemoteOK Manual Pilot React Dashboard');
        expect(pack).toContain('PURE');
        expect(pack).toContain('Only mark `verified_paid`');
    });

    test('status transition updates manual pilot timestamps', async () => {
        const approveRes = await fetch(`${baseUrl}/api/approvals/action`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ agentId: 'agent-manual-1', action: 'approve' })
        });
        const approved = await approveRes.json();

        const statusRes = await fetch(`${baseUrl}/api/pilot/submissions/${approved.pilotSubmission.id}/status`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: 'submitted_manually', notes: 'Submitted by owner outside the repo.' })
        });

        expect(statusRes.status).toBe(200);
        const body = await statusRes.json();
        expect(body.submission.status).toBe('submitted_manually');
        expect(body.submission.submittedAt).toBeTruthy();
        expect(body.submission.notes).toBe('Submitted by owner outside the repo.');
    });

    test('invalid pilot status is rejected', async () => {
        const approveRes = await fetch(`${baseUrl}/api/approvals/action`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ agentId: 'agent-manual-1', action: 'approve' })
        });
        const approved = await approveRes.json();

        const statusRes = await fetch(`${baseUrl}/api/pilot/submissions/${approved.pilotSubmission.id}/status`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: 'auto_submit_live' })
        });

        expect(statusRes.status).toBe(400);
        const body = await statusRes.json();
        expect(body.error).toBe('Bad Request');
        expect(body.allowedStatuses).toContain('ready_to_submit');
    });

    test('verified_paid is rejected without verified revenue proof', async () => {
        const approveRes = await fetch(`${baseUrl}/api/approvals/action`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ agentId: 'agent-manual-1', action: 'approve' })
        });
        const approved = await approveRes.json();

        const statusRes = await fetch(`${baseUrl}/api/pilot/submissions/${approved.pilotSubmission.id}/status`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: 'verified_paid' })
        });

        expect(statusRes.status).toBe(400);
        const body = await statusRes.json();
        expect(body.fields).toEqual(['revenueProofId']);
    });

    test('verified_paid passes when revenueProofId points to verified proof', async () => {
        const approveRes = await fetch(`${baseUrl}/api/approvals/action`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ agentId: 'agent-manual-1', action: 'approve' })
        });
        const approved = await approveRes.json();

        const proofRes = await fetch(`${baseUrl}/api/revenue/proof`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                platform: 'RemoteOK/manual',
                jobRef: 'remoteok-manual-001',
                amount: 450,
                currency: 'USD',
                proofType: 'invoice',
                proofTimestamp: new Date().toISOString(),
                status: 'verified'
            })
        });
        const proof = await proofRes.json();

        const statusRes = await fetch(`${baseUrl}/api/pilot/submissions/${approved.pilotSubmission.id}/status`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: 'verified_paid', revenueProofId: proof.entry.id })
        });

        expect(statusRes.status).toBe(200);
        const body = await statusRes.json();
        expect(body.submission.status).toBe('verified_paid');
        expect(body.submission.revenueProofId).toBe(proof.entry.id);
    });
});
