// =========================================================
// AI-JOB-CASH.TEST.JS - INTEGRATION TESTS FOR AI JOB-TO-CASH ENGINE
// =========================================================

const fs = require('fs');
const path = require('path');

// Mock the RSS scraper module at the top level before requiring scheduler or server modules
jest.mock('../server/scrapers/rss-scraper', () => {
    const original = jest.requireActual('../server/scrapers/rss-scraper');
    return {
        ...original,
        scrapeAllFeeds: jest.fn().mockResolvedValue([])
    };
});

const { detectAiAllowed } = require('../server/scrapers/ai-allowed-detector');
const { scoreJob } = require('../server/scrapers/job-scorer');
const rssScraper = require('../server/scrapers/rss-scraper');

const DB_PATH = path.join(__dirname, '../server/db.json');

describe('AI Job-to-Cash Engine Integration', () => {
    let serverModule;
    let baseUrl;
    let originalDbText;
    let originalEnv;

    beforeAll(async () => {
        // Save database & environment state
        originalDbText = fs.readFileSync(DB_PATH, 'utf8');
        originalEnv = {
            PORT: process.env.PORT,
            SYSTEM_MODE: process.env.SYSTEM_MODE,
            AGENTGIG_DISABLE_SCHEDULER: process.env.AGENTGIG_DISABLE_SCHEDULER
        };

        process.env.PORT = '0'; // Assign dynamic free port
        process.env.SYSTEM_MODE = 'live-readonly';
        process.env.AGENTGIG_DISABLE_SCHEDULER = 'true';

        // Load Express Server module
        serverModule = require('../server/server.js');

        if (!serverModule.server.listening) {
            await new Promise(resolve => serverModule.server.once('listening', resolve));
        }
        const port = serverModule.server.address().port;
        baseUrl = `http://127.0.0.1:${port}`;
    });

    afterAll(done => {
        // Restore database & environment state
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

    describe('AI Allowed Detector Unit Logic', () => {
        test('detects explicit AI allowance', () => {
            const res = detectAiAllowed('Looking for AI content creator', 'Write articles using ChatGPT and other AI tools.');
            expect(res.status).toBe(true);
            expect(res.confidence).toBe(0.9);
            expect(res.riskLevel).toBe('low');
            expect(res.reason.toLowerCase()).toContain('chatgpt');
        });

        test('detects explicit AI prohibition', () => {
            const res = detectAiAllowed('Academic essay writer', 'Write a paper. Absolutely NO AI or ChatGPT allowed.');
            expect(res.status).toBe(false);
            expect(res.confidence).toBe(0.95);
            expect(res.riskLevel).toBe('medium');
            expect(res.reason).toContain('no ai');
        });

        test('detects high-risk/fraud content', () => {
            const res = detectAiAllowed('Need help with bypass captcha', 'We need a script to solve recaptcha and automate logins.');
            expect(res.status).toBe(false);
            expect(res.confidence).toBe(0.95);
            expect(res.riskLevel).toBe('high');
            expect(res.reason).toContain('captcha');
        });

        test('defaults to neutral status if no indicators', () => {
            const res = detectAiAllowed('Simple React App', 'Help build a custom buttons module.');
            expect(res.status).toBe(true);
            expect(res.confidence).toBe(0.6);
            expect(res.riskLevel).toBe('low');
            expect(res.reason).toContain('trung lập');
        });
    });

    describe('Job Scorer Unit Logic', () => {
        test('returns score of 0 for AI prohibited jobs', () => {
            const job = { title: 'No AI content', budget: 1000 };
            const aiAllowed = { status: false, riskLevel: 'medium', reason: 'Explicitly prohibited' };
            const score = scoreJob(job, aiAllowed);
            expect(score.total).toBe(0);
        });

        test('scores AI friendly jobs high', () => {
            const job = {
                title: 'Need artificial intelligence translation',
                desc: 'A long document translation project involving high-tech vocabulary. It should take about 5 hours. We accept machine generated work as long as it has a manual quality check.',
                budget: 800
            };
            const aiAllowed = detectAiAllowed(job.title, job.desc);
            const score = scoreJob(job, aiAllowed);
            
            // Expected score calculations:
            // AI Allowed (accepted/requested AI): 20
            // Technical fit (matches translation - level 1): 20
            // Clarity (length 170 > 100): 8
            // Budget (800 >= 500): 15
            // Deadline & comm & risk: 10 + 10 + 10 = 30
            // Total: 20 + 20 + 8 + 15 + 30 = 93
            expect(score.total).toBe(93);
        });
    });

    describe('Scheduler filtering and drop behavior', () => {
        test('drops jobs with score < 70 or not allowed', async () => {
            const originalDbText = fs.readFileSync(DB_PATH, 'utf8');
            const db = JSON.parse(originalDbText);
            db.approvals = [];
            db.emergencyKillActive = false;
            db.agents = [{
                id: 'agent-scheduler-test',
                name: 'Test-Agent',
                role: 'developer',
                roleLabel: 'Full-stack Developer',
                platform: 'all',
                minRate: 25,
                earnings: 0,
                jobsCount: 0,
                successRate: 90,
                status: 'idle',
                progress: 0,
                activeJob: null
            }];
            fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), 'utf8');

            const scheduler = require('../server/scheduler');

            const mockJobs = [
                {
                    id: 'job-score-low',
                    source: 'test',
                    platform: 'Upwork',
                    title: 'Help React bug',
                    client: 'Low Client',
                    budget: 10,
                    type: 'fixed',
                    role: 'developer',
                    desc: 'Short fix.' // Description too short, low budget, default AI allowed -> score will be < 70
                },
                {
                    id: 'job-ai-prohibited',
                    source: 'test',
                    platform: 'Upwork',
                    title: 'Write Academic Assignment - NO AI',
                    client: 'Prohibited Client',
                    budget: 1000,
                    type: 'fixed',
                    role: 'developer',
                    desc: 'Must be written completely manually. No AI tools, no ChatGPT.' // AI prohibited -> score 0
                },
                {
                    id: 'job-eligible',
                    source: 'test',
                    platform: 'Upwork',
                    title: 'React Dashboard with AI automation',
                    client: 'Good Client',
                    budget: 1500,
                    type: 'fixed',
                    role: 'developer',
                    desc: 'We are looking to design and build a React dashboard that integrates openAI and automatic backend scheduling tools. This is a solid corporate freelance work opportunity.'
                }
            ];

            rssScraper.scrapeAllFeeds.mockResolvedValueOnce(mockJobs);

            await scheduler.scan();

            const updatedDb = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
            fs.writeFileSync(DB_PATH, originalDbText, 'utf8');

            // Only job-eligible should be matched and put into approvals (score >= 70, AI allowed)
            // job-score-low and job-ai-prohibited should be dropped
            expect(updatedDb.approvals).toHaveLength(1);
            expect(updatedDb.approvals[0].job.id).toBe('job-eligible');
        });
    });

    describe('Payment Tracker REST API Persistence', () => {
        test('saves submittedAt, approvedAt, availableAt, withdrawnAt, and paymentNote fields', async () => {
            const db = JSON.parse(originalDbText);
            const pilotId = `pilot-${Date.now()}`;
            db.pilotSubmissions = [{
                id: pilotId,
                jobId: 'job-123',
                jobTitle: 'Payment Test Job',
                platform: 'Upwork',
                client: 'Pay Corp',
                budget: 1000,
                jobType: 'fixed',
                jobRole: 'developer',
                proposalText: 'Hello',
                status: 'ready_to_submit',
                agentId: 'agent-1',
                agentName: 'AegisCoder'
            }];
            fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), 'utf8');

            const payload = {
                status: 'paid_pending_proof',
                submittedAt: '2026-06-01T12:00:00.000Z',
                approvedAt: '2026-06-02T12:00:00.000Z',
                availableAt: '2026-06-03T12:00:00.000Z',
                withdrawnAt: '2026-06-04T12:00:00.000Z',
                paymentNote: 'Test payment received on MB bank.'
            };

            const res = await fetch(`${baseUrl}/api/pilot/submissions/${pilotId}/status`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            expect(res.status).toBe(200);
            const body = await res.json();
            expect(body.success).toBe(true);
            expect(body.submission.status).toBe('paid_pending_proof');
            expect(body.submission.submittedAt).toBe(payload.submittedAt);
            expect(body.submission.approvedAt).toBe(payload.approvedAt);
            expect(body.submission.availableAt).toBe(payload.availableAt);
            expect(body.submission.withdrawnAt).toBe(payload.withdrawnAt);
            expect(body.submission.paymentNote).toBe(payload.paymentNote);

            // Re-read DB to confirm persistence
            const updatedDb = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
            const persisted = updatedDb.pilotSubmissions.find(s => s.id === pilotId);
            expect(persisted.submittedAt).toBe(payload.submittedAt);
            expect(persisted.approvedAt).toBe(payload.approvedAt);
            expect(persisted.availableAt).toBe(payload.availableAt);
            expect(persisted.withdrawnAt).toBe(payload.withdrawnAt);
            expect(persisted.paymentNote).toBe(payload.paymentNote);
        });
    });
});
