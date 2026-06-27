// =========================================================
// SMOKE.TEST.JS - FRONTEND-BACKEND INTEGRATION SMOKE TEST
// =========================================================

import ApiClient from '../js/api-client.js';

const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, '../server/db.json');

describe('Frontend-Backend Integration Smoke Test', () => {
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
            AGENTGIG_DISABLE_SCHEDULER: process.env.AGENTGIG_DISABLE_SCHEDULER,
            LIVE_ACTION_OWNER_CONFIRM: process.env.LIVE_ACTION_OWNER_CONFIRM,
            LIVE_ACTION_REQUIRE_BRIDGE: process.env.LIVE_ACTION_REQUIRE_BRIDGE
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

    test('should verify connection and communicate with the live Express server', async () => {
        const isOnline = await client.checkConnection();

        expect(isOnline).toBe(true);
        expect(client.isOnline()).toBe(true);

        const healthRes = await fetch(`${baseUrl}/api/health`);
        expect(healthRes.status).toBe(200);
        const healthData = await healthRes.json();
        expect(healthData.status).toBe("OK");
        expect(healthData.systemMode).toBe("live-readonly");
        expect(healthData.liveActionArmed).toBe(false);
        expect(healthData.uptime).toBeGreaterThan(0);

        const readinessRes = await fetch(`${baseUrl}/api/readiness`);
        expect(readinessRes.status).toBe(200);
        const readinessData = await readinessRes.json();
        expect(readinessData).toHaveProperty('moneyReadinessScore');
        expect(readinessData).toHaveProperty('claimRealRevenue');
        expect(readinessData.mode.systemMode).toBe("live-readonly");
        expect(readinessData.mode.liveActionArmed).toBe(false);
        expect(Array.isArray(readinessData.blockers)).toBe(true);
        expect(Array.isArray(readinessData.nextActions)).toBe(true);

        const state = await client.getState();
        expect(state).toBeDefined();
        expect(Array.isArray(state.agents)).toBe(true);
        expect(Array.isArray(state.connectors)).toBe(true);

        const connRes = await client.getConnectors();
        expect(connRes).toBeDefined();
        expect(connRes.connectors.length).toBeGreaterThan(0);

        const marketing = await client.getMarketingData();
        expect(marketing).toBeDefined();
        expect(marketing.marketingStats).toHaveProperty('facebookBuilt');
    });

    test('should only arm connector live-action with explicit owner confirmation', async () => {
        process.env.SYSTEM_MODE = 'live-action';
        delete process.env.LIVE_ACTION_OWNER_CONFIRM;

        let armState = serverModule.configureConnectorModes();
        expect(armState.armed).toBe(false);
        expect(serverModule.connectorsRegistry.upwork.mode).toBe('live-readonly');
        expect(serverModule.connectorsRegistry.ugig.mode).toBe('live-readonly');

        process.env.LIVE_ACTION_OWNER_CONFIRM = serverModule.LIVE_ACTION_CONFIRM_VALUE;
        armState = serverModule.configureConnectorModes();
        expect(armState.armed).toBe(true);
        expect(serverModule.connectorsRegistry.upwork.mode).toBe('live-action');
        expect(serverModule.connectorsRegistry.ugig.mode).toBe('live-action');

        process.env.SYSTEM_MODE = 'live-readonly';
        delete process.env.LIVE_ACTION_OWNER_CONFIRM;
        armState = serverModule.configureConnectorModes();
        expect(armState.armed).toBe(false);
        expect(serverModule.connectorsRegistry.upwork.mode).toBe('live-readonly');
        expect(serverModule.connectorsRegistry.ugig.mode).toBe('live-readonly');
    });

    test('should enforce bidding rate limiter with HTTP 429', async () => {
        const db = JSON.parse(originalDbText);
        db.agents[0].status = 'idle';
        fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), 'utf8');

        let lastResponse;
        for (let i = 0; i < 6; i++) {
            lastResponse = await fetch(`${baseUrl}/api/agents/update`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id: db.agents[0].id, status: 'bidding' })
            });
        }

        expect(lastResponse.status).toBe(429);
        const payload = await lastResponse.json();
        expect(payload.error).toBe('Too Many Requests');
    });

    test('should persist emergency kill switch effects', async () => {
        const db = JSON.parse(originalDbText);
        db.agents = db.agents.map(agent => ({
            ...agent,
            status: 'bidding',
            progress: 40,
            activeJob: { id: `job-${agent.id}`, title: `Live test ${agent.id}` }
        }));
        db.approvals = [{
            id: 'app-smoke',
            agentId: db.agents[0].id,
            agentName: db.agents[0].name,
            job: { id: 'job-smoke', title: 'Smoke Proposal' },
            matchScore: 95,
            timestamp: new Date().toISOString()
        }];
        db.connectors = db.connectors.map(connector => ({ ...connector, status: 'active' }));
        db.emergencyKillActive = false;
        fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), 'utf8');

        const killRes = await fetch(`${baseUrl}/api/connectors/kill`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ active: true })
        });
        expect(killRes.status).toBe(200);

        const killedState = await killRes.json();
        expect(killedState.emergencyKillActive).toBe(true);
        expect(killedState.connectors.every(connector => connector.status === 'offline')).toBe(true);
        expect(killedState.agents.every(agent => agent.status === 'idle' && agent.activeJob === null)).toBe(true);
        expect(killedState.approvals).toHaveLength(0);

        const persisted = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
        expect(persisted.emergencyKillActive).toBe(true);
        expect(persisted.approvals).toHaveLength(0);
    });
});
