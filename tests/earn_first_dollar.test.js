// =========================================================
// EARN_FIRST_DOLLAR.TEST.JS - END-TO-END SIMULATED LIFECYCLE
// =========================================================

import { SimulationEngine } from '../js/modules/simulation-engine.js';
import { Agent } from '../js/modules/agent.js';
import { generateMarketingCopy } from '../js/modules/marketing.js';

describe('End-to-End Automated Freelance Lifecycle - Earn First $1+', () => {
    let mockApi;
    let logs = [];
    let stateChanges = 0;
    let earningsEvents = [];
    let socialCampaigns = [];

    beforeEach(() => {
        logs = [];
        stateChanges = 0;
        earningsEvents = [];
        socialCampaigns = [];

        mockApi = {
            isOnline: () => false,
            addApproval: jest.fn(),
            publishSocialPost: jest.fn().mockResolvedValue({ success: true })
        };
    });

    test('should automatically scan, draft, bid, work, earn first payment, and publish marketing campaign', async () => {
        // 1. Create a specialized developer AI Agent with a 100% simulated win rate for this test
        const agent = new Agent('agent-e2e', 'AutoEarner-Bot', 'developer', 'upwork', 45, 0, 100);
        const approvals = [];
        
        // 2. Initialize the SimulationEngine with direct callback hooks
        const engine = new SimulationEngine({
            agents: [agent],
            approvals,
            api: mockApi,
            callbacks: {
                onLog: (msg, type) => {
                    logs.push(`[${type.toUpperCase()}] ${msg}`);
                },
                onStateChange: () => {
                    stateChanges++;
                },
                onEarningsWon: (prev, curr, wonCount, val) => {
                    earningsEvents.push({ prev, curr, wonCount, val });
                },
                onApprovalAdded: (approval) => {
                    approvals.push(approval);
                },
                onSocialPostGenerated: (agent, job) => {
                    const postPayload = generateMarketingCopy(agent, job);
                    socialCampaigns.push(postPayload);
                }
            }
        });

        // Enable autopilot in simulation engine
        engine.setAutopilotActive(true);

        // --- STEP 1: INITIAL STATE (IDLE) ---
        expect(agent.status).toBe('idle');
        expect(agent.earnings).toBe(0);
        expect(agent.jobsCount).toBe(0);

        // --- STEP 2: AUTOPILOT TICK 1 (IDLE -> SCANNING) ---
        let result = await engine.tick(0, 0, [0, 0, 0, 0, 0, 0, 0]);
        expect(agent.status).toBe('scanning');
        expect(logs).toContainEqual(expect.stringContaining('Khởi động Radar'));

        // --- STEP 3: AUTOPILOT TICK 2 (SCANNING -> AWAITING APPROVAL) ---
        result = await engine.tick(result.totalEarnings, result.jobsWonCount, result.weeklyRevenue);
        expect(agent.status).toBe('awaiting_approval');
        expect(agent.activeJob).not.toBeNull();
        expect(approvals.length).toBeGreaterThanOrEqual(1);
        expect(logs).toContainEqual(expect.stringContaining('Phát hiện dự án phù hợp'));
        expect(logs).toContainEqual(expect.stringContaining('Đề xuất thầu (Proposal) đã chuẩn bị xong'));

        // --- STEP 4: OPERATOR PHÊ DUYỆT (AWAITING APPROVAL -> BIDDING) ---
        const pendingApproval = approvals[0];
        expect(pendingApproval).toBeDefined();
        agent.updateStatus('bidding');
        logs.push('[SYSTEM] Operator ĐÃ PHÊ DUYỆT đề xuất. Kích hoạt chào thầu live!');

        // --- STEP 5: AUTOPILOT TICK 3 (BIDDING -> WORKING) ---
        result = await engine.tick(result.totalEarnings, result.jobsWonCount, result.weeklyRevenue);
        expect(agent.status).toBe('working');
        expect(agent.progress).toBe(0);
        expect(logs).toContainEqual(expect.stringContaining('THẮNG THẦU!'));

        // --- STEP 6: WORK PROGRESSION (TICKS 4 to 7) ---
        // Progress: 0% -> 25%
        result = await engine.tick(result.totalEarnings, result.jobsWonCount, result.weeklyRevenue);
        expect(agent.status).toBe('working');
        expect(agent.progress).toBe(25);
        expect(logs).toContainEqual(expect.stringContaining('25%'));

        // Progress: 25% -> 50%
        result = await engine.tick(result.totalEarnings, result.jobsWonCount, result.weeklyRevenue);
        expect(agent.status).toBe('working');
        expect(agent.progress).toBe(50);
        expect(logs).toContainEqual(expect.stringContaining('50%'));

        // Progress: 50% -> 75%
        result = await engine.tick(result.totalEarnings, result.jobsWonCount, result.weeklyRevenue);
        expect(agent.status).toBe('working');
        expect(agent.progress).toBe(75);
        expect(logs).toContainEqual(expect.stringContaining('75%'));


        // Progress: 75% -> 100% (Completed!)
        const initialJobBudget = agent.activeJob.budget;
        result = await engine.tick(result.totalEarnings, result.jobsWonCount, result.weeklyRevenue);
        
        // --- STEP 7: JOB COMPLETED & EARNINGS DELIVERED ---
        expect(agent.status).toBe('idle');
        expect(agent.progress).toBe(0);
        expect(agent.activeJob).toBeNull();
        expect(agent.earnings).toBe(initialJobBudget);
        expect(agent.jobsCount).toBe(1);

        // Verify total earnings counter in state has been credited
        expect(result.totalEarnings).toBe(initialJobBudget);
        expect(result.jobsWonCount).toBe(1);
        expect(earningsEvents.length).toBe(1);
        expect(earningsEvents[0].val).toBe(initialJobBudget);

        // --- STEP 8: AUTOMATED SELF-MARKETING ---
        expect(socialCampaigns.length).toBe(1);
        expect(socialCampaigns[0].authorName).toBe('AutoEarner-Bot');
        expect(socialCampaigns[0].visualValue).toBe(`$${initialJobBudget.toLocaleString()}`);
        expect(logs).toContainEqual(expect.stringContaining('HỢP ĐỒNG HOÀN THÀNH XUẤT SẮC!'));

        // Print final simulation timeline log
        console.log('\n--- SIMULATED AUTOMATED FREELANCE TIMELINE ---');
        logs.forEach(log => console.log(log));
        console.log('---------------------------------------------\n');
    });
});
