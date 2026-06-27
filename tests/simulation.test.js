// =========================================================
// SIMULATION.TEST.JS - UNIT TESTS FOR SIMULATION ENGINE
// =========================================================

import { SimulationEngine } from '../js/modules/simulation-engine.js';
import { Agent } from '../js/modules/agent.js';

describe('SimulationEngine state transitions tests', () => {
    let mockApi;

    beforeEach(() => {
        mockApi = {
            isOnline: () => false,
            addApproval: jest.fn()
        };
    });

    test('should not transition states if autopilot is inactive', async () => {
        const agent = new Agent('agent-1', 'Test Agent', 'developer');
        const approvals = [];
        
        const engine = new SimulationEngine({
            agents: [agent],
            approvals,
            api: mockApi
        });

        // Set active status
        engine.setAutopilotActive(false);

        const result = await engine.tick(100, 1, [100, 0, 0, 0, 0, 0, 100]);
        expect(agent.status).toBe('idle');
        expect(result.totalEarnings).toBe(100);
    });

    test('should transition agent status from idle to scanning when autopilot is active', async () => {
        const agent = new Agent('agent-1', 'Test Agent', 'developer');
        const approvals = [];
        
        const engine = new SimulationEngine({
            agents: [agent],
            approvals,
            api: mockApi
        });

        engine.setAutopilotActive(true);

        const result = await engine.tick(100, 1, [100, 0, 0, 0, 0, 0, 100]);
        expect(agent.status).toBe('scanning');
    });

    test('should transition scanning agent to awaiting_approval and create pending approval', async () => {
        const agent = new Agent('agent-1', 'Test Agent', 'developer');
        agent.status = 'scanning';
        const approvals = [];
        
        const engine = new SimulationEngine({
            agents: [agent],
            approvals,
            api: mockApi
        });

        engine.setAutopilotActive(true);

        const result = await engine.tick(100, 1, [100, 0, 0, 0, 0, 0, 100]);
        expect(agent.status).toBe('awaiting_approval');
        expect(agent.activeJob).not.toBeNull();
        expect(approvals.length).toBe(1);
        expect(approvals[0].agentId).toBe('agent-1');
    });

    test('should not run tick if emergency kill is active', async () => {
        const agent = new Agent('agent-1', 'Test Agent', 'developer');
        const approvals = [];
        
        const engine = new SimulationEngine({
            agents: [agent],
            approvals,
            api: mockApi
        });

        engine.setAutopilotActive(true);
        engine.setEmergencyKillActive(true);

        const result = await engine.tick(100, 1, [100, 0, 0, 0, 0, 0, 100]);
        expect(agent.status).toBe('idle');
    });
});
