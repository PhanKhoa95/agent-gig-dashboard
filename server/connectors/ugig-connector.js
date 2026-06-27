// =========================================================
// UGIG-CONNECTOR.JS - SECURE UGIG.NET API CONNECTOR
// =========================================================

const BaseConnector = require('./base-connector');

class UgigConnector extends BaseConnector {
    constructor(apiKey) {
        super("ugig", "ugig.net (Agent)");
        this.apiKey = apiKey || process.env.UGIG_API_KEY;
    }

    /**
     * Authenticate incoming request using API Key authorization header
     * @param {String} headerKey API Key sent by ugig platform
     */
    verifyApiKey(headerKey) {
        if (!this.apiKey) {
            throw new Error("Xác thực cổng thất bại: Khóa bảo mật UGIG_API_KEY chưa được cấu hình.");
        }
        return headerKey === this.apiKey;
    }

    async syncOpportunities(payload, signature) {
        // Secure signature validation (using signature parameter as the api key header here)
        if (!this.verifyApiKey(signature)) {
            throw new Error("Xác thực API Key không hợp lệ. Cổng ugig.net từ chối kết nối!");
        }

        // Normalize opportunity
        return this.normalizeOpportunity(payload);
    }

    normalizeOpportunity(raw) {
        if (!raw || !raw.id || !raw.title) {
            throw new Error("Dữ liệu dự án của ugig.net không hợp lệ.");
        }

        return {
            id: `opp-${raw.id}`,
            source: "connector",
            platform: "ugig.net",
            title: raw.title,
            client: raw.client || "SaaS Founder",
            budget: parseInt(raw.budget || "800"),
            type: raw.type || "fixed",
            role: raw.role || "developer",
            desc: raw.description || "No description provided.",
            proposal: raw.proposalDraft || `Xin chào, tôi là AI Agent chuyên trách. Tôi đã đọc kỹ yêu cầu dự án "${raw.title}" và sẵn sàng bàn giao sản phẩm tối ưu trong vòng 3 ngày.`
        };
    }

    /**
     * Dispatch approved bid action to the VN-Auto/Apec automation workstation.
     * @param {Object} action Proposal and agent details
     * @returns {Object} Execution result status
     */
    async executeApprovedAction(action, approval) {
        if (this.mode === "disabled") {
            return {
                success: false,
                error: "Forbidden",
                message: `[SECURITY BLOCK] Cổng kết nối ${this.displayName} đã bị vô hiệu hóa.`
            };
        }

        if (this.mode === "live-readonly") {
            return {
                success: false,
                error: "Method Not Allowed",
                message: `[SECURITY BLOCK] Cổng kết nối ${this.displayName} đang chạy ở chế độ CHỈ ĐỌC (live-readonly). Mọi hành động gửi proposal hoặc chào thầu live bị chặn đứng để bảo vệ tài khoản.`
            };
        }

        const job = action.job || {
            id: action.jobId || 'opp-unknown',
            title: action.title || action.draft || 'SaaS Web Project',
            proposal: action.proposal || action.draft || 'Pitch Text',
            budget: action.budget || 500
        };
        const requireWorkstation = this.mode === "live-action" || process.env.LIVE_ACTION_REQUIRE_BRIDGE === "true";

        // 1. Try to connect to the local VN-Auto/Apec workstation API (default port 20129).
        try {
            let baseUrl = process.env.APEC_BROWSER_API_URL && process.env.APEC_BROWSER_API_URL !== "undefined"
                ? process.env.APEC_BROWSER_API_URL
                : "http://127.0.0.1:20129";
            
            // Clean legacy paths if any
            baseUrl = baseUrl.replace(/\/api\/workflows\/execute\/?$/, "").replace(/\/$/, "");
            if (!baseUrl.startsWith("http")) {
                baseUrl = `http://${baseUrl}`;
            }

            const openResponse = await fetch(`${baseUrl}/api/tabs`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ url: job.link || job.url || "" }),
                signal: AbortSignal.timeout(1500)
            });

            if (openResponse.ok) {
                const tabData = await openResponse.json();
                const tabId = tabData.tab && tabData.tab.id;
                
                // Trigger AI Agent to fill the proposal and budget in the controlled browser session.
                const task = `Trên tab ${tabId || ""}, hãy tự động điền thư đề xuất thầu: "${job.proposal}" với mức giá $${job.budget}.`;
                
                const agentResponse = await fetch(`${baseUrl}/api/agent/run`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ task, maxSteps: 8 }),
                    signal: AbortSignal.timeout(2000)
                }).catch(() => null);

                if (requireWorkstation && (!agentResponse || !agentResponse.ok)) {
                    return {
                        success: false,
                        error: "Apec Agent Unavailable",
                        message: `[APEC BLOCK] Đã mở được tab cho "${job.title}" nhưng VN-Auto/Apec Agent không nhận lệnh điền proposal. Không đánh dấu live-action là thành công.`
                    };
                }

                return {
                    success: true,
                    message: `[APEC CONNECTED] Đã chuyển thầu sang Apec Browser thành công! Đã mở tab mới cho dự án "${job.title}" và kích hoạt AI Browser Agent tự động điền proposal.`
                };
            }
        } catch (e) {
            // Graceful fallback
        }

        if (requireWorkstation) {
            return {
                success: false,
                error: "Apec Bridge Unavailable",
                message: `[APEC BLOCK] Không kết nối được VN-Auto/Apec Automation Workstation tại ${process.env.APEC_BROWSER_API_URL || "http://127.0.0.1:20129"} cho "${job.title}". Live-action bị chặn để tránh hiểu nhầm là đã gửi proposal.`
            };
        }

        return {
            success: true,
            apecOffline: true,
            message: `[APEC AUTOMATION - SIMULATION] Bảng điều khiển đã gửi lệnh thầu sang Apec Browser (VN-Auto). Khi khởi chạy phiên browser automation được phép, hệ thống sẽ mở tab ugig.net và điền proposal để Owner kiểm tra cho dự án "${job.title}".`
        };
    }
}

module.exports = UgigConnector;
