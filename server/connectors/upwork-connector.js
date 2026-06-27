// =========================================================
// UPWORK-CONNECTOR.JS - SECURE UPWORK INTEGRATION WEBHOOK
// =========================================================

const BaseConnector = require('./base-connector');
const crypto = require('crypto');

class UpworkConnector extends BaseConnector {
    constructor(secretKey) {
        super("upwork", "Upwork (Quốc tế)");
        this.secretKey = secretKey || process.env.UPWORK_WEBHOOK_SECRET;
    }

    /**
     * Authenticate and verify incoming Hmac signature
     * @param {Object} payload Opportunity raw body
     * @param {String} signature HMAC-SHA256 signature in hex
     */
    verifySignature(payload, signature) {
        if (!this.secretKey) {
            throw new Error("Xác thực cổng thất bại: Khóa bảo mật UPWORK_WEBHOOK_SECRET chưa được cấu hình.");
        }
        
        if (!signature) {
            return false;
        }

        const serialized = JSON.stringify(payload);
        const computed = crypto
            .createHmac('sha256', this.secretKey)
            .update(serialized)
            .digest('hex');

        const computedBuffer = Buffer.from(computed, 'utf8');
        const signatureBuffer = Buffer.from(signature, 'utf8');

        if (computedBuffer.length !== signatureBuffer.length) {
            return false;
        }

        return crypto.timingSafeEqual(computedBuffer, signatureBuffer);
    }

    async syncOpportunities(payload, signature) {
        // Secure signature validation
        if (!this.verifySignature(payload, signature)) {
            throw new Error("Không thể xác minh tính toàn vẹn của webhook. Chữ ký X-Upwork-Signature không hợp lệ!");
        }

        // Normalize opportunity
        return this.normalizeOpportunity(payload);
    }

    normalizeOpportunity(raw) {
        if (!raw || !raw.jobId || !raw.title) {
            throw new Error("Dữ liệu webhook của Upwork không hợp lệ.");
        }

        return {
            id: `opp-${raw.jobId}`,
            source: "connector",
            platform: "Upwork",
            title: raw.title,
            client: raw.clientName || "Apex Client",
            budget: parseInt(raw.budget || "500"),
            type: raw.jobType || "fixed",
            role: raw.requiredRole || "developer",
            desc: raw.description || "No description provided.",
            proposal: raw.customProposalText || `Kính gửi đối tác, tôi có kinh nghiệm triển khai dự án về ${raw.title}. Tôi rất mong muốn được trao đổi chi tiết hơn.`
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
            message: `[APEC AUTOMATION - SIMULATION] Bảng điều khiển đã gửi lệnh thầu sang Apec Browser (VN-Auto). Khi khởi chạy phiên browser automation được phép, hệ thống sẽ mở tab Upwork và điền proposal để Owner kiểm tra cho dự án "${job.title}".`
        };
    }
}

module.exports = UpworkConnector;
