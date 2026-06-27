// =========================================================
// AGENTS.TEST.JS - UNIT TESTS FOR MODULAR DOMAIN & MATHERS
// =========================================================

import { Agent } from '../js/modules/agent.js';
import { getRandomJobForAgent } from '../js/modules/job-library.js';

describe('Agent Class & Job Matcher tests', () => {
    test('should instantiate an Agent correctly', () => {
        const agent = new Agent('test-agent', 'Test Bot', 'developer', 'upwork', 35, 1000, 90);
        expect(agent.id).toBe('test-agent');
        expect(agent.name).toBe('Test Bot');
        expect(agent.role).toBe('developer');
        expect(agent.platform).toBe('upwork');
        expect(agent.minRate).toBe(35);
        expect(agent.earnings).toBe(1000);
        expect(agent.successRate).toBe(90);
        expect(agent.status).toBe('idle');
        expect(agent.progress).toBe(0);
        expect(agent.activeJob).toBeNull();
    });

    test('should update status correctly', () => {
        const agent = new Agent('test-agent', 'Test Bot', 'developer');
        expect(agent.status).toBe('idle');
        agent.updateStatus('scanning');
        expect(agent.status).toBe('scanning');
    });

    test('should accumulate earnings correctly', () => {
        const agent = new Agent('test-agent', 'Test Bot', 'developer', 'all', 25, 0, 85);
        expect(agent.earnings).toBe(0);
        expect(agent.jobsCount).toBe(0);
        
        agent.addEarnings(500);
        expect(agent.earnings).toBe(500);
        expect(agent.jobsCount).toBe(1);

        agent.addEarnings(1200);
        expect(agent.earnings).toBe(1700);
        expect(agent.jobsCount).toBe(2);
    });

    test('should match random job matching the role and platform', () => {
        const devAgent = new Agent('dev-1', 'Dev Agent', 'developer', 'upwork');
        const matchedJob = getRandomJobForAgent(devAgent);
        
        expect(matchedJob).toBeDefined();
        expect(matchedJob.role).toBe('developer');
    });

    test('should match random job matching translator role', () => {
        const translatorAgent = new Agent('trans-1', 'Trans Agent', 'translator', 'vlance');
        const matchedJob = getRandomJobForAgent(translatorAgent);
        expect(matchedJob).toBeDefined();
        expect(matchedJob.role).toBe('translator');
    });
});
