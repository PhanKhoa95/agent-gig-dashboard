// =========================================================
// CONNECTORS.TEST.JS - UNIT TESTS FOR SECURE PORTAL ADAPTERS
// =========================================================

const UpworkConnector = require('../server/connectors/upwork-connector');
const UgigConnector = require('../server/connectors/ugig-connector');
const crypto = require('crypto');

describe('Connector Adapters & Security Gateways tests', () => {
    const TEST_HMAC_SECRET = 'my_test_secret_hmac_2026';
    const TEST_API_KEY = 'my_test_api_key_2026';

    let upwork;
    let ugig;
    let originalFetch;
    let originalApecUrl;
    let originalRequireBridge;

    beforeEach(() => {
        originalFetch = global.fetch;
        originalApecUrl = process.env.APEC_BROWSER_API_URL;
        originalRequireBridge = process.env.LIVE_ACTION_REQUIRE_BRIDGE;
        upwork = new UpworkConnector(TEST_HMAC_SECRET);
        ugig = new UgigConnector(TEST_API_KEY);
    });

    afterEach(() => {
        global.fetch = originalFetch;
        if (originalApecUrl === undefined) {
            delete process.env.APEC_BROWSER_API_URL;
        } else {
            process.env.APEC_BROWSER_API_URL = originalApecUrl;
        }
        if (originalRequireBridge === undefined) {
            delete process.env.LIVE_ACTION_REQUIRE_BRIDGE;
        } else {
            process.env.LIVE_ACTION_REQUIRE_BRIDGE = originalRequireBridge;
        }
    });

    describe('Upwork Connector Webhook Signature Verification', () => {
        const rawJobPayload = {
            jobId: '12345',
            title: 'SaaS Platform React Integration',
            clientName: 'SaaS Corp',
            budget: '1500',
            jobType: 'fixed',
            requiredRole: 'developer',
            description: 'Need a senior React developer to implement integrations.',
            customProposalText: 'Hello SaaS Corp...'
        };

        test('should verify correct HMAC signature successfully', async () => {
            const serialized = JSON.stringify(rawJobPayload);
            const validSignature = crypto
                .createHmac('sha256', TEST_HMAC_SECRET)
                .update(serialized)
                .digest('hex');

            const result = await upwork.syncOpportunities(rawJobPayload, validSignature);
            expect(result).toBeDefined();
            expect(result.id).toBe('opp-12345');
            expect(result.title).toBe('SaaS Platform React Integration');
            expect(result.budget).toBe(1500);
        });

        test('should reject invalid HMAC signature with an authorization error', async () => {
            const invalidSignature = 'invalid_hmac_signature_hex';

            await expect(upwork.syncOpportunities(rawJobPayload, invalidSignature))
                .rejects
                .toThrow('Không thể xác minh tính toàn vẹn của webhook');
        });

        test('should reject missing signature', async () => {
            await expect(upwork.syncOpportunities(rawJobPayload, undefined))
                .rejects
                .toThrow('Không thể xác minh tính toàn vẹn của webhook');
        });
    });

    describe('Ugig Connector API Key Verification', () => {
        const rawUgigPayload = {
            id: '999',
            title: 'Analyze Financial Datasets',
            client: 'Fintech LTD',
            budget: '1200',
            type: 'fixed',
            role: 'analyst',
            description: 'Clean and segment financial transactions.',
            proposalDraft: 'Hi Fintech...'
        };

        test('should authorize correct API Key in headers', async () => {
            const result = await ugig.syncOpportunities(rawUgigPayload, TEST_API_KEY);
            expect(result).toBeDefined();
            expect(result.id).toBe('opp-999');
            expect(result.role).toBe('analyst');
            expect(result.budget).toBe(1200);
        });

        test('should reject incorrect API Key with an authorization error', async () => {
            await expect(ugig.syncOpportunities(rawUgigPayload, 'wrong_api_key_token'))
                .rejects
                .toThrow('Xác thực API Key không hợp lệ');
        });
    });

    describe('Live Read-Only Safety Boundary Lockout', () => {
        test('should securely reject live action outbound requests in read-only mode', async () => {
            const mockProposalAction = {
                proposalId: 'prop-123',
                agentId: 'agent-1',
                draft: 'Hello client...'
            };

            const result = await upwork.executeApprovedAction(mockProposalAction, {});
            expect(result.success).toBe(false);
            expect(result.error).toBe('Method Not Allowed');
            expect(result.message).toContain('[SECURITY BLOCK]');
        });

        test('should prepare action payload successfully', () => {
            const mockActionInput = {
                agentId: 'agent-1',
                jobId: 'opp-12345',
                proposalText: 'My custom pitch',
                budget: '1500'
            };

            const prepared = upwork.prepareAction(mockActionInput);
            expect(prepared).toBeDefined();
            expect(prepared.connectorId).toBe('upwork');
            expect(prepared.agentId).toBe('agent-1');
            expect(prepared.proposalText).toBe('My custom pitch');
            expect(prepared.budget).toBe(1500);
            expect(prepared.status).toBe('prepared');
        });

        test('should reject preparing action if required parameters are missing', () => {
            expect(() => upwork.prepareAction({ agentId: 'agent-1' }))
                .toThrow('Không thể chuẩn bị hành động: Thiếu thông tin agentId hoặc jobId.');
        });

        test('should reject execution once disabled', async () => {
            const mockProposalAction = {
                proposalId: 'prop-123',
                agentId: 'agent-1',
                jobId: 'opp-123'
            };

            upwork.disable();
            expect(upwork.mode).toBe('disabled');

            const result = await upwork.executeApprovedAction(mockProposalAction, {});
            expect(result.success).toBe(false);
            expect(result.error).toBe('Forbidden');
            expect(result.message).toContain('đã bị vô hiệu hóa');
        });

        test('should fail live-action when workstation is offline even without explicit require flag', async () => {
            const mockProposalAction = {
                agentId: 'agent-1',
                job: {
                    id: 'opp-999',
                    title: 'Deploy SaaS Solution',
                    proposal: 'Dear client...',
                    budget: 1200
                }
            };

            upwork.mode = "live-action";
            global.fetch = jest.fn().mockRejectedValue(new Error('workstation offline'));

            const result = await upwork.executeApprovedAction(mockProposalAction, {});
            expect(result.success).toBe(false);
            expect(result.error).toBe('Apec Bridge Unavailable');
            expect(result.message).toContain('[APEC BLOCK]');
            expect(result.message).toContain('Deploy SaaS Solution');
        });

        test('should call the local Apec Browser workstation on port 20129 when available', async () => {
            const mockProposalAction = {
                agentId: 'agent-1',
                job: {
                    id: 'opp-20129',
                    title: 'Deploy with Apec',
                    proposal: 'Dear client...',
                    budget: 1200
                }
            };

            upwork.mode = "live-action";
            
            global.fetch = jest.fn().mockImplementation((url, init) => {
                if (url.includes("/api/tabs")) {
                    return Promise.resolve({
                        ok: true,
                        json: () => Promise.resolve({ tab: { id: "tab-mock-123" } })
                    });
                }
                if (url.includes("/api/agent/run")) {
                    return Promise.resolve({
                        ok: true,
                        json: () => Promise.resolve({ success: true })
                    });
                }
                return Promise.resolve({ ok: true });
            });

            const result = await upwork.executeApprovedAction(mockProposalAction, {});

            expect(global.fetch).toHaveBeenCalledWith(
                expect.stringContaining("/api/tabs"),
                expect.objectContaining({ method: "POST" })
            );
            expect(global.fetch).toHaveBeenCalledWith(
                expect.stringContaining("/api/agent/run"),
                expect.objectContaining({ method: "POST" })
            );
            expect(result.success).toBe(true);
            expect(result.message).toContain('[APEC CONNECTED]');
        });

        test('should fail live-action when workstation is required but unavailable', async () => {
            const mockProposalAction = {
                agentId: 'agent-1',
                job: {
                    id: 'opp-bridge-required',
                    title: 'Required Bridge Project',
                    proposal: 'Dear client...',
                    budget: 1200
                }
            };

            upwork.mode = "live-action";
            process.env.LIVE_ACTION_REQUIRE_BRIDGE = "true";
            global.fetch = jest.fn().mockRejectedValue(new Error('workstation offline'));

            const result = await upwork.executeApprovedAction(mockProposalAction, {});

            expect(result.success).toBe(false);
            expect(result.error).toBe('Apec Bridge Unavailable');
            expect(result.message).toContain('[APEC BLOCK]');
        });
    });
});
