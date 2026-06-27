// =========================================================
// AI-PROPOSAL.TEST.JS - TEST AI BIDDING BRAIN INTEGRATION
// =========================================================

const fs = require('fs');
const path = require('path');
const aiService = require('../server/services/ai-service');

const DB_PATH = path.join(__dirname, '../server/db.json');

describe('AI Bidding Brain and proposal generation', () => {
    let serverModule;
    let baseUrl;
    let originalDbText;
    let originalEnv;
    let postRequestSpy;

    const seedDb = () => {
        const db = JSON.parse(originalDbText);
        db.settings = {
            aiProvider: "9router",
            aiModel: "auto",
            customSystemPrompt: "Test custom system prompt"
        };
        db.pilotSubmissions = [
            {
                id: 'pilot-test-ai-01',
                status: 'ready_to_submit',
                jobTitle: 'AI Proposal React Job',
                platform: 'Upwork',
                client: 'Test Client',
                budget: 500,
                jobType: 'fixed',
                notes: 'Test description',
                jobRole: 'developer',
                agentId: 'agent-1',
                agentName: 'AegisCoder-V4',
                agentRole: 'developer',
                proposalText: 'Original proposal text',
                updatedAt: new Date().toISOString()
            }
        ];
        fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), 'utf8');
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

        serverModule = require('../server/server.js');

        if (!serverModule.server.listening) {
            await new Promise(resolve => serverModule.server.once('listening', resolve));
        }
        const port = serverModule.server.address().port;
        baseUrl = `http://127.0.0.1:${port}`;
    });

    afterAll(done => {
        fs.writeFileSync(DB_PATH, originalDbText, 'utf8');
        if (postRequestSpy) postRequestSpy.mockRestore();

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
        seedDb();
        if (postRequestSpy) postRequestSpy.mockRestore();
    });

    test('GET /api/settings returns settings', async () => {
        const res = await fetch(`${baseUrl}/api/settings`);
        expect(res.status).toBe(200);
        const body = await res.json();
        expect(body.aiProvider).toBe('9router');
        expect(body.aiModel).toBe('auto');
        expect(body.customSystemPrompt).toBe('Test custom system prompt');
    });

    test('POST /api/settings updates settings', async () => {
        const newSettings = {
            aiProvider: 'openai',
            aiModel: 'gpt-4o',
            customSystemPrompt: 'Updated custom system prompt'
        };

        const res = await fetch(`${baseUrl}/api/settings`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(newSettings)
        });

        expect(res.status).toBe(200);
        const body = await res.json();
        expect(body.success).toBe(true);
        expect(body.settings.aiProvider).toBe('openai');
        expect(body.settings.aiModel).toBe('gpt-4o');
        expect(body.settings.customSystemPrompt).toBe('Updated custom system prompt');

        const db = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
        expect(db.settings.aiProvider).toBe('openai');
    });

    test('POST /api/pilot/submissions/:id/regenerate-ai generates proposal via 9Router', async () => {
        const mockResponseText = "This is a bespoke AI regenerated proposal.";
        postRequestSpy = jest.spyOn(aiService, 'postRequest').mockResolvedValue(JSON.stringify({
            choices: [
                {
                    message: {
                        content: mockResponseText
                    }
                }
            ]
        }));

        const res = await fetch(`${baseUrl}/api/pilot/submissions/pilot-test-ai-01/regenerate-ai`, {
            method: 'POST'
        });

        expect(res.status).toBe(200);
        const body = await res.json();
        expect(body.success).toBe(true);
        expect(body.submission.proposalText).toBe(mockResponseText);

        const db = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
        expect(db.pilotSubmissions[0].proposalText).toBe(mockResponseText);
        expect(postRequestSpy).toHaveBeenCalled();
    });

    test('POST /api/pilot/submissions/:id/regenerate-ai falls back to template on 9Router failure', async () => {
        postRequestSpy = jest.spyOn(aiService, 'postRequest').mockRejectedValue(new Error("Connection refused"));

        const res = await fetch(`${baseUrl}/api/pilot/submissions/pilot-test-ai-01/regenerate-ai`, {
            method: 'POST'
        });

        expect(res.status).toBe(200);
        const body = await res.json();
        expect(body.success).toBe(true);
        // The fallback should return a valid string containing elements from agent/job
        expect(body.submission.proposalText).toContain('AegisCoder-V4');
        expect(postRequestSpy).toHaveBeenCalled();
    });
});
