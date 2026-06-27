// =========================================================
// REVENUE.TEST.JS - INTEGRATION TESTS FOR REVENUE PROOF GATE
// =========================================================

import ApiClient from '../js/api-client.js';

const fs = require('fs');
const path = require('path');
const UpworkConnector = require('../server/connectors/upwork-connector');
const UgigConnector = require('../server/connectors/ugig-connector');

const DB_PATH = path.join(__dirname, '../server/db.json');

describe('Revenue Proof Gate and Live Read-only integration tests', () => {
    let client;
    let serverModule;
    let baseUrl;
    let originalDbText;
    let originalEnv;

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

        serverModule = require('../server/server.js');

        if (!serverModule.server.listening) {
            await new Promise(resolve => serverModule.server.once('listening', resolve));
        }
        const port = serverModule.server.address().port;
        baseUrl = `http://127.0.0.1:${port}`;
        client = new ApiClient(baseUrl);
        await client.checkConnection();
    });

    afterAll(done => {
        fs.writeFileSync(DB_PATH, originalDbText, 'utf8');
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
        fs.writeFileSync(DB_PATH, originalDbText, 'utf8');
        serverModule.biddingRateLimiter.reset();
    });

    test('should fetch initial revenue ledger', async () => {
        const ledger = await client.getRevenueLedger();
        expect(Array.isArray(ledger)).toBe(true);
    });

    test('should reject add revenue proof with missing mandatory fields', async () => {
        // Missing currency & proofType
        const invalidEntry = {
            platform: 'Upwork',
            jobRef: 'Ref-123',
            amount: 150
        };

        const res = await fetch(`${baseUrl}/api/revenue/proof`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(invalidEntry)
        });

        expect(res.status).toBe(400);
        const body = await res.json();
        expect(body.error).toBe('Bad Request');
        expect(body.fields).toEqual(expect.arrayContaining(['currency', 'proofType']));
    });

    test('should reject verified status if missing timestamp or proof type', async () => {
        const invalidEntry = {
            platform: 'Upwork',
            jobRef: 'Ref-123',
            amount: 150,
            currency: 'USD',
            proofType: '',
            status: 'verified'
        };

        const res = await fetch(`${baseUrl}/api/revenue/proof`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(invalidEntry)
        });

        expect(res.status).toBe(400);
        const body = await res.json();
        expect(body.fields).toEqual(expect.arrayContaining(['proofType', 'proofTimestamp']));
    });

    test('should reject invalid proof amount, status, and proof type', async () => {
        const invalidEntry = {
            platform: 'Upwork',
            jobRef: 'Ref-Invalid',
            amount: 0,
            currency: 'USD',
            proofType: 'receipt',
            status: 'paid',
            proofTimestamp: new Date().toISOString()
        };

        const res = await fetch(`${baseUrl}/api/revenue/proof`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(invalidEntry)
        });

        expect(res.status).toBe(400);
        const body = await res.json();
        expect(body.fields).toEqual(expect.arrayContaining(['amount', 'status', 'proofType']));
    });

    test('should successfully add verified proof and dynamically update verifiedRevenue', async () => {
        const validEntry = {
            platform: 'Fiverr',
            jobRef: 'ClientFiverr-001',
            amount: 250,
            currency: 'USD',
            proofType: 'screenshot',
            status: 'verified',
            proofTimestamp: new Date().toISOString()
        };

        const res = await client.addRevenueProof(validEntry);
        expect(res).toBeDefined();
        expect(res.success).toBe(true);
        expect(res.entry.platform).toBe('Fiverr');
        expect(res.entry.status).toBe('verified');
        expect(res.stats.verifiedRevenue).toBeGreaterThanOrEqual(250);

        // Verify it was persisted in getRevenueLedger
        const ledger = await client.getRevenueLedger();
        const found = ledger.find(e => e.jobRef === 'ClientFiverr-001');
        expect(found).toBeDefined();
        expect(found.amount).toBe(250);
        expect(found.status).toBe('verified');
        expect(found.verificationStatus).toBe('verified');
    });

    test('should reject POST /api/state if verified entries in revenueLedger are invalid', async () => {
        const db = JSON.parse(originalDbText);
        db.revenueLedger = [{
            platform: '', // Invalid empty platform
            jobRef: 'Job-99',
            amount: 500,
            currency: 'USD',
            proofType: 'invoice',
            status: 'verified',
            proofTimestamp: new Date().toISOString()
        }];

        const res = await fetch(`${baseUrl}/api/state`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(db)
        });

        expect(res.status).toBe(400);
        const body = await res.json();
        expect(body.error).toBe('Bad Request');
        expect(body.fields).toEqual(expect.arrayContaining(['platform']));
    });

    test('should not count invalid verified revenue loaded from db.json', async () => {
        const db = JSON.parse(originalDbText);
        db.stats = {
            totalEarnings: 9999,
            simulatedEarnings: 321,
            verifiedRevenue: 9999,
            bidsSentCount: 7,
            jobsWonCount: 2
        };
        db.revenueLedger = [{
            platform: '',
            jobRef: 'Invalid-Job',
            amount: 500,
            currency: 'USD',
            proofType: 'invoice',
            status: 'verified',
            proofTimestamp: new Date().toISOString()
        }];
        fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), 'utf8');

        const res = await fetch(`${baseUrl}/api/state`);
        expect(res.status).toBe(200);
        const body = await res.json();
        expect(body.stats.simulatedEarnings).toBe(321);
        expect(body.stats.totalEarnings).toBe(321);
        expect(body.stats.verifiedRevenue).toBe(0);
    });

    test('should ignore client supplied verifiedRevenue and keep totalEarnings simulated-only', async () => {
        const db = JSON.parse(originalDbText);
        db.stats = {
            totalEarnings: 9999,
            simulatedEarnings: 100,
            verifiedRevenue: 9999,
            bidsSentCount: 5,
            jobsWonCount: 1
        };
        db.revenueLedger = [];

        const res = await fetch(`${baseUrl}/api/state`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(db)
        });

        expect(res.status).toBe(200);
        const body = await res.json();
        expect(body.db.stats.simulatedEarnings).toBe(100);
        expect(body.db.stats.totalEarnings).toBe(100);
        expect(body.db.stats.verifiedRevenue).toBe(0);
    });

    test('should prove connectors in live-readonly mode cannot submit proposals', async () => {
        const upwork = new UpworkConnector();
        const ugig = new UgigConnector();

        expect(upwork.mode).toBe('live-readonly');
        expect(ugig.mode).toBe('live-readonly');

        const mockAction = {
            agentId: 'agent-1',
            jobId: 'opp-101',
            proposalText: 'Sample pitch'
        };

        const upworkResult = await upwork.executeApprovedAction(mockAction, {});
        expect(upworkResult.success).toBe(false);
        expect(upworkResult.error).toBe('Method Not Allowed');
        expect(upworkResult.message).toContain('[SECURITY BLOCK]');

        const ugigResult = await ugig.executeApprovedAction(mockAction, {});
        expect(ugigResult.success).toBe(false);
        expect(ugigResult.error).toBe('Method Not Allowed');
        expect(ugigResult.message).toContain('[SECURITY BLOCK]');
    });
});
