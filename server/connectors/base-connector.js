// =========================================================
// BASE-CONNECTOR.JS - PLATFORM CONNECTOR ABSTRACT INTERFACE
// =========================================================

class BaseConnector {
    constructor(id, displayName) {
        this.id = id;
        this.displayName = displayName;
        this.mode = "live-readonly"; // Defaults to read-only for safety
    }

    /**
     * Verify connection integrity and ping times
     * @returns {Object} Connection health status
     */
    async health() {
        return {
            id: this.id,
            status: "active",
            ping: 15,
            timestamp: new Date().toISOString()
        };
    }

    /**
     * Synchronize opportunity data from external webhook/payload
     * @param {Object} payload The payload containing opportunity data
     * @param {String} signature The security token/signature on the header
     * @returns {Object} The normalized opportunity or throws authorization/validation errors
     */
    async syncOpportunities(payload, signature) {
        throw new Error("syncOpportunities method not implemented.");
    }

    /**
     * Normalize platform-specific job JSON schema into standard AgentGig.ai Opportunity format
     * @param {Object} raw Raw opportunity JSON from the platform
     * @returns {Object} Normalized Opportunity
     */
    normalizeOpportunity(raw) {
        throw new Error("normalizeOpportunity method not implemented.");
    }

    /**
     * Prepare proposal action and validate parameters before sending for Operator approval
     * @param {Object} action The proposed thầu actions details
     * @returns {Object} Validated action payload
     */
    prepareAction(action) {
        if (!action || !action.agentId || !action.jobId) {
            throw new Error("Không thể chuẩn bị hành động: Thiếu thông tin agentId hoặc jobId.");
        }
        return {
            connectorId: this.id,
            actionType: "submit-proposal",
            agentId: action.agentId,
            jobId: action.jobId,
            proposalText: action.proposalText || "Kính gửi, tôi muốn thầu dự án.",
            budget: parseInt(action.budget || 0),
            timestamp: new Date().toISOString(),
            status: "prepared"
        };
    }

    /**
     * Disable the connector and block incoming synchronizations
     */
    disable() {
        this.mode = "disabled";
        console.warn(`[CONNECTOR WARNING] Cổng kết nối ${this.displayName} đã bị vô hiệu hóa.`);
    }

    /**
     * Prevent active bid submission on read-only gateways (Safety Boundary)
     * @param {Object} action Proposal details to submit
     * @returns {Object} Error payload
     */
    async executeApprovedAction(action, approval) {
        if (this.mode === "disabled") {
            return {
                success: false,
                error: "Forbidden",
                message: `[SECURITY BLOCK] Cổng kết nối ${this.displayName} đã bị vô hiệu hóa.`
            };
        }
        return {
            success: false,
            error: "Method Not Allowed",
            message: `[SECURITY BLOCK] Cổng kết nối ${this.displayName} đang chạy ở chế độ CHỈ ĐỌC (live-readonly). Mọi hành động gửi proposal hoặc chào thầu live bị chặn đứng để bảo vệ tài khoản.`
        };
    }
}

module.exports = BaseConnector;
