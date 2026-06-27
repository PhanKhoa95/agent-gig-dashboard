// =========================================================
// API-CLIENT.JS - DUAL-MODE API CLIENT WITH FALLBACK
// =========================================================

class ApiClient {
    constructor(baseUrl) {
        const queryBaseUrl = typeof window !== "undefined"
            ? new URLSearchParams(window.location.search).get("api")
            : null;
        this.baseUrl = baseUrl || queryBaseUrl || (typeof window !== "undefined" && window.AGENTGIG_API_BASE_URL) || "http://localhost:8012";
        this.mode = "offline"; // Default mode is offline (localStorage fallback)
    }

    async checkConnection() {
        try {
            const res = await fetch(`${this.baseUrl}/api/state`);
            if (res.ok) {
                this.mode = "online";
                console.log("[ApiClient] Backend API detected. Running in ONLINE mode.");
                return true;
            }
        } catch (e) {
            console.warn("[ApiClient] Backend API offline. Falling back to OFFLINE (localStorage) mode.");
            this.mode = "offline";
        }
        return false;
    }

    isOnline() {
        return this.mode === "online";
    }

    // --- State Endpoints ---
    async getState() {
        if (this.isOnline()) {
            try {
                const res = await fetch(`${this.baseUrl}/api/state`);
                if (res.ok) return await res.json();
            } catch (e) {
                console.error("getState API failed, falling back to offline", e);
            }
        }
        return null;
    }

    async saveState(state) {
        if (this.isOnline()) {
            try {
                const res = await fetch(`${this.baseUrl}/api/state`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(state)
                });
                if (res.ok) return await res.json();
            } catch (e) {
                console.error("saveState API failed", e);
            }
        }
        return null;
    }

    // --- Agent Endpoints ---
    async addAgent(agent) {
        if (this.isOnline()) {
            try {
                const res = await fetch(`${this.baseUrl}/api/agents`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(agent)
                });
                if (res.ok) return await res.json();
            } catch (e) {
                console.error("addAgent API failed", e);
            }
        }
        return null;
    }

    async updateAgent(id, updatePayload) {
        if (this.isOnline()) {
            try {
                const res = await fetch(`${this.baseUrl}/api/agents/update`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ id, ...updatePayload })
                });
                if (res.status === 429) {
                    const data = await res.json();
                    return { error429: true, message: data.message };
                }
                if (res.ok) return await res.json();
            } catch (e) {
                console.error("updateAgent API failed", e);
            }
        }
        return null;
    }

    // --- Log Endpoints ---
    async appendLog(message, type = "system-msg") {
        if (this.isOnline()) {
            try {
                const res = await fetch(`${this.baseUrl}/api/logs`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ message, type, timestamp: new Date().toISOString() })
                });
                if (res.ok) return await res.json();
            } catch (e) {
                console.error("appendLog API failed", e);
            }
        }
        return null;
    }

    // --- Approval Endpoints ---
    async getApprovals() {
        if (this.isOnline()) {
            try {
                const res = await fetch(`${this.baseUrl}/api/approvals`);
                if (res.ok) return await res.json();
            } catch (e) {
                console.error("getApprovals API failed", e);
            }
        }
        return [];
    }

    async addApproval(agentId, agentName, job, matchScore) {
        if (this.isOnline()) {
            try {
                const res = await fetch(`${this.baseUrl}/api/approvals`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ agentId, agentName, job, matchScore })
                });
                if (res.ok) return await res.json();
            } catch (e) {
                console.error("addApproval API failed", e);
            }
        }
        return null;
    }

    async submitApprovalAction(agentId, action) {
        if (this.isOnline()) {
            try {
                const res = await fetch(`${this.baseUrl}/api/approvals/action`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ agentId, action })
                });
                if (res.status === 429) {
                    const data = await res.json();
                    return { error429: true, message: data.message };
                }
                if (res.ok) return await res.json();
            } catch (e) {
                console.error("submitApprovalAction API failed", e);
            }
        }
        return null;
    }

    // --- Connector & Emergency Kill Endpoints ---
    async getConnectors() {
        if (this.isOnline()) {
            try {
                const res = await fetch(`${this.baseUrl}/api/connectors`);
                if (res.ok) return await res.json();
            } catch (e) {
                console.error("getConnectors API failed", e);
            }
        }
        
        // Offline Fallback
        const offlineKill = localStorage.getItem("emergencyKillActive") === "true";
        const cachedBidsCount = {
            upwork: parseInt(localStorage.getItem("bidsCount-upwork") || "0"),
            ugig: parseInt(localStorage.getItem("bidsCount-ugig") || "0"),
            vlance: parseInt(localStorage.getItem("bidsCount-vlance") || "0")
        };
        
        return {
            emergencyKillActive: offlineKill,
            connectors: [
                { id: 'upwork', name: 'Upwork (Quốc tế)', status: offlineKill ? 'offline' : 'active', ping: 24, bidsCount: cachedBidsCount.upwork },
                { id: 'ugig', name: 'ugig.net (Agent)', status: offlineKill ? 'offline' : 'active', ping: 18, bidsCount: cachedBidsCount.ugig },
                { id: 'vlance', name: 'vLance (Việt Nam)', status: offlineKill ? 'offline' : 'active', ping: 36, bidsCount: cachedBidsCount.vlance }
            ]
        };
    }

    async toggleKillSwitch(active) {
        if (this.isOnline()) {
            try {
                const res = await fetch(`${this.baseUrl}/api/connectors/kill`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ active })
                });
                if (res.ok) return await res.json();
            } catch (e) {
                console.error("toggleKillSwitch API failed", e);
            }
        }
        
        // Offline Fallback
        localStorage.setItem("emergencyKillActive", active ? "true" : "false");
        
        // If activated, force local state agents to idle and clear approvals
        let agents = [];
        try {
            const rawAgents = localStorage.getItem("agent_fleet");
            if (rawAgents) {
                agents = JSON.parse(rawAgents);
                if (active) {
                    agents.forEach(a => {
                        a.status = 'idle';
                        a.activeJob = null;
                        a.progress = 0;
                    });
                    localStorage.setItem("agent_fleet", JSON.stringify(agents));
                }
            }
        } catch (e) {
            console.error("Failed to update offline agents for kill switch", e);
        }
        
        if (active) {
            localStorage.setItem("approval_queue", "[]");
        }
        
        const cachedBidsCount = {
            upwork: parseInt(localStorage.getItem("bidsCount-upwork") || "0"),
            ugig: parseInt(localStorage.getItem("bidsCount-ugig") || "0"),
            vlance: parseInt(localStorage.getItem("bidsCount-vlance") || "0")
        };
        
        return {
            success: true,
            emergencyKillActive: active,
            connectors: [
                { id: 'upwork', name: 'Upwork (Quốc tế)', status: active ? 'offline' : 'active', ping: 24, bidsCount: cachedBidsCount.upwork },
                { id: 'ugig', name: 'ugig.net (Agent)', status: active ? 'offline' : 'active', ping: 18, bidsCount: cachedBidsCount.ugig },
                { id: 'vlance', name: 'vLance (Việt Nam)', status: active ? 'offline' : 'active', ping: 36, bidsCount: cachedBidsCount.vlance }
            ],
            agents: agents,
            approvals: []
        };
    }

    // --- Marketing & Fanpage Endpoints ---
    async getMarketingData() {
        if (this.isOnline()) {
            try {
                const res = await fetch(`${this.baseUrl}/api/marketing`);
                if (res.ok) return await res.json();
            } catch (e) {
                console.error("getMarketingData API failed", e);
            }
        }
        
        // Offline Fallback
        let posts = [];
        try {
            const rawPosts = localStorage.getItem("marketing_posts");
            if (rawPosts) posts = JSON.parse(rawPosts);
        } catch (e) {}
        
        const fbBuilt = localStorage.getItem("fb_built") === "true";
        const fbFollowers = parseInt(localStorage.getItem("fb_followers") || "0");
        const liBuilt = localStorage.getItem("li_built") === "true";
        const liFollowers = parseInt(localStorage.getItem("li_followers") || "0");
        
        return {
            marketingStats: {
                facebookBuilt: fbBuilt,
                facebookFollowers: fbFollowers,
                linkedinBuilt: liBuilt,
                linkedinFollowers: liFollowers
            },
            socialPosts: posts
        };
    }

    async publishSocialPost(postPayload) {
        if (this.isOnline()) {
            try {
                const res = await fetch(`${this.baseUrl}/api/marketing/posts`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(postPayload)
                });
                if (res.ok) return await res.json();
            } catch (e) {
                console.error("publishSocialPost API failed", e);
            }
        }
        
        // Offline Fallback
        let posts = [];
        try {
            const rawPosts = localStorage.getItem("marketing_posts");
            if (rawPosts) posts = JSON.parse(rawPosts);
        } catch (e) {}
        
        const newPost = {
            id: `post-${Date.now()}`,
            platform: postPayload.platform || "facebook",
            authorName: postPayload.authorName || "OmniSocial-Marketer",
            authorRole: postPayload.authorRole || "Marketing Core AI",
            content: postPayload.content || "",
            visualTitle: postPayload.visualTitle || "Project Completed",
            visualValue: postPayload.visualValue || "$0",
            timestamp: new Date().toISOString()
        };
        
        posts.unshift(newPost);
        if (posts.length > 30) posts.pop();
        localStorage.setItem("marketing_posts", JSON.stringify(posts));
        
        // Increase followers if built
        const fbBuilt = localStorage.getItem("fb_built") === "true";
        let fbFollowers = parseInt(localStorage.getItem("fb_followers") || "0");
        if (fbBuilt) {
            fbFollowers += Math.floor(Math.random() * 20) + 15;
            localStorage.setItem("fb_followers", fbFollowers.toString());
        }
        
        const liBuilt = localStorage.getItem("li_built") === "true";
        let liFollowers = parseInt(localStorage.getItem("li_followers") || "0");
        if (liBuilt) {
            liFollowers += Math.floor(Math.random() * 30) + 25;
            localStorage.setItem("li_followers", liFollowers.toString());
        }
        
        return {
            success: true,
            socialPosts: posts,
            marketingStats: {
                facebookBuilt: fbBuilt,
                facebookFollowers: fbFollowers,
                linkedinBuilt: liBuilt,
                linkedinFollowers: liFollowers
            }
        };
    }

    async buildMarketingProfile() {
        if (this.isOnline()) {
            try {
                const res = await fetch(`${this.baseUrl}/api/marketing/fanpages/build`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" }
                });
                if (res.ok) return await res.json();
            } catch (e) {
                console.error("buildMarketingProfile API failed", e);
            }
        }
        
        // Offline Fallback
        localStorage.setItem("fb_built", "true");
        localStorage.setItem("fb_followers", "0");
        localStorage.setItem("li_built", "true");
        localStorage.setItem("li_followers", "0");
        
        return {
            success: true,
            marketingStats: {
                facebookBuilt: true,
                facebookFollowers: 0,
                linkedinBuilt: true,
                linkedinFollowers: 0
            }
        };
    }

    async getSystemConfig() {
        if (this.isOnline()) {
            try {
                const res = await fetch(`${this.baseUrl}/api/config`);
                if (res.ok) return await res.json();
            } catch (e) {
                console.error("[ApiClient] getSystemConfig API failed", e);
            }
        }
        return { systemMode: "simulation" };
    }

    // --- Scanner Endpoints (Máy Quét Trực Tiếp) ---

    /**
     * Lấy trạng thái hiện tại của scanner: đang quét, tạm dừng, lỗi,
     * cùng timestamp lần quét cuối và danh sách job tìm thấy gần nhất.
     */
    async getScannerStatus() {
        if (this.isOnline()) {
            try {
                const res = await fetch(`${this.baseUrl}/api/scanner/status`);
                if (res.ok) return await res.json();
            } catch (e) {
                console.error("[ApiClient] getScannerStatus API failed", e);
            }
        }

        // Offline Fallback - trả về trạng thái mô phỏng từ localStorage
        const cachedStatus = localStorage.getItem("scanner_status");
        if (cachedStatus) {
            try {
                return JSON.parse(cachedStatus);
            } catch (e) {}
        }

        return {
            status: "idle",
            lastScanAt: null,
            totalJobsFound: 0,
            recentJobs: []
        };
    }

    /**
     * Kích hoạt lệnh quét thủ công ngay lập tức.
     * Server sẽ bắt đầu quét tất cả các nền tảng kết nối.
     */
    async triggerScan() {
        if (this.isOnline()) {
            try {
                const res = await fetch(`${this.baseUrl}/api/scanner/trigger`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" }
                });
                if (res.ok) return await res.json();
            } catch (e) {
                console.error("[ApiClient] triggerScan API failed", e);
            }
        }

        // Offline Fallback - mô phỏng kết quả quét với dữ liệu giả lập
        const mockPlatforms = ["Upwork", "ugig.net", "vLance"];
        const mockTitles = [
            "Xây dựng dashboard React cho hệ thống quản lý",
            "Phát triển API REST cho ứng dụng di động",
            "Thiết kế landing page cho startup AI",
            "Phân tích dữ liệu khách hàng với Python",
            "Dịch thuật tài liệu kỹ thuật EN-VI",
            "Tối ưu hóa SEO cho website thương mại điện tử",
            "Phát triển chatbot AI sử dụng LLM",
            "Tạo hệ thống CI/CD pipeline tự động"
        ];
        const mockBudgets = [200, 350, 500, 750, 1000, 1500, 2000, 300, 450, 800];

        const numJobs = Math.floor(Math.random() * 3) + 1;
        const newJobs = [];
        for (let i = 0; i < numJobs; i++) {
            newJobs.push({
                id: `job-${Date.now()}-${i}`,
                title: mockTitles[Math.floor(Math.random() * mockTitles.length)],
                platform: mockPlatforms[Math.floor(Math.random() * mockPlatforms.length)],
                budget: mockBudgets[Math.floor(Math.random() * mockBudgets.length)],
                discoveredAt: new Date().toISOString()
            });
        }

        // Cập nhật localStorage với kết quả mới
        let existingJobs = [];
        try {
            const raw = localStorage.getItem("scanner_recent_jobs");
            if (raw) existingJobs = JSON.parse(raw);
        } catch (e) {}

        const allJobs = [...newJobs, ...existingJobs].slice(0, 20);
        const totalFound = parseInt(localStorage.getItem("scanner_total_found") || "0") + numJobs;

        localStorage.setItem("scanner_recent_jobs", JSON.stringify(allJobs));
        localStorage.setItem("scanner_total_found", totalFound.toString());

        const result = {
            success: true,
            status: "scanning",
            lastScanAt: new Date().toISOString(),
            totalJobsFound: totalFound,
            recentJobs: allJobs.slice(0, 3),
            newJobsCount: numJobs
        };

        localStorage.setItem("scanner_status", JSON.stringify({
            status: "active",
            lastScanAt: result.lastScanAt,
            totalJobsFound: totalFound,
            recentJobs: allJobs.slice(0, 3)
        }));

        return result;
    }

    async getRevenueLedger() {
        if (this.isOnline()) {
            try {
                const res = await fetch(`${this.baseUrl}/api/revenue/ledger`);
                if (res.ok) return await res.json();
            } catch (e) {
                console.error("getRevenueLedger API failed, falling back to offline", e);
            }
        }
        
        // Offline Fallback
        let ledger = [];
        try {
            const raw = localStorage.getItem("revenue_ledger");
            if (raw) ledger = JSON.parse(raw);
        } catch (e) {}
        return ledger;
    }

    normalizeRevenueProof(entry = {}) {
        const status = String(entry.status || "pending").trim();
        return {
            id: entry.id,
            platform: String(entry.platform || "").trim(),
            jobRef: String(entry.jobRef || "").trim(),
            amount: Number(entry.amount),
            currency: entry.currency === undefined || entry.currency === null ? "" : String(entry.currency).trim().toUpperCase(),
            proofType: String(entry.proofType || "").trim(),
            proofTimestamp: entry.proofTimestamp || (status === "verified" ? "" : new Date().toISOString()),
            status,
            verificationStatus: status === "verified" ? "verified" : (status === "pending" ? "pending_proof" : "simulated")
        };
    }

    revenueProofErrors(entry) {
        const allowedStatuses = new Set(["simulated", "pending", "verified"]);
        const allowedProofTypes = new Set(["screenshot", "invoice", "bank_statement", "platform_payout", "client_receipt", "other"]);
        const errors = [];

        if (!allowedStatuses.has(entry.status)) errors.push("status");
        if (!entry.platform) errors.push("platform");
        if (!entry.jobRef) errors.push("jobRef");
        if (!Number.isFinite(entry.amount) || entry.amount <= 0) errors.push("amount");
        if (!entry.currency) errors.push("currency");
        if (!allowedProofTypes.has(entry.proofType)) errors.push("proofType");
        if (entry.status === "verified" && !entry.proofTimestamp) errors.push("proofTimestamp");

        return errors;
    }

    async addRevenueProof(entry) {
        const normalizedEntry = this.normalizeRevenueProof(entry);
        const errors = this.revenueProofErrors(normalizedEntry);
        if (errors.length > 0) {
            return {
                success: false,
                error: "Bad Request",
                message: "Revenue proof is missing required fields or contains invalid values.",
                fields: errors
            };
        }

        if (this.isOnline()) {
            try {
                const res = await fetch(`${this.baseUrl}/api/revenue/proof`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(normalizedEntry)
                });
                if (res.ok) return await res.json();
            } catch (e) {
                console.error("addRevenueProof API failed", e);
            }
        }
        
        // Offline Fallback
        if (typeof localStorage === "undefined") {
            return {
                success: false,
                error: "Offline Storage Unavailable",
                message: "Revenue proof cannot be saved without backend API or browser localStorage."
            };
        }

        let ledger = [];
        try {
            const raw = localStorage.getItem("revenue_ledger");
            if (raw) ledger = JSON.parse(raw);
        } catch (e) {}
        
        const newEntry = {
            id: normalizedEntry.id || `proof-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
            platform: normalizedEntry.platform,
            jobRef: normalizedEntry.jobRef,
            amount: normalizedEntry.amount,
            currency: normalizedEntry.currency,
            proofType: normalizedEntry.proofType,
            proofTimestamp: normalizedEntry.proofTimestamp,
            status: normalizedEntry.status,
            verificationStatus: normalizedEntry.verificationStatus
        };
        
        ledger.push(newEntry);
        localStorage.setItem("revenue_ledger", JSON.stringify(ledger));
        
        // Update offline stats in localStorage
        const simulated = parseFloat(localStorage.getItem("stats_simulated") || "0");
        const verifiedRevenue = ledger
            .filter(e => e.status === 'verified')
            .reduce((sum, e) => sum + e.amount, 0);
        
        localStorage.setItem("stats_verified", verifiedRevenue.toString());
        
        return {
            success: true,
            entry: newEntry,
            stats: {
                totalEarnings: verifiedRevenue + simulated,
                simulatedEarnings: simulated,
                verifiedRevenue: verifiedRevenue,
                bidsSentCount: 0,
                jobsWonCount: 0
            }
        };
    }

    async getPilotSubmissions() {
        if (this.isOnline()) {
            try {
                const res = await fetch(`${this.baseUrl}/api/pilot/submissions`);
                if (res.ok) return await res.json();
            } catch (e) {
                console.error("getPilotSubmissions API failed, falling back to offline", e);
            }
        }

        if (typeof localStorage === "undefined") return [];
        try {
            const raw = localStorage.getItem("agentgig_pilot_submissions");
            return raw ? JSON.parse(raw) : [];
        } catch (e) {
            return [];
        }
    }

    getPilotSubmissionExportUrl() {
        return `${this.baseUrl}/api/pilot/submissions/export`;
    }

    async updatePilotSubmissionProposal(id, payload = {}) {
        if (this.isOnline()) {
            try {
                const res = await fetch(`${this.baseUrl}/api/pilot/submissions/${encodeURIComponent(id)}/proposal`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(payload)
                });
                if (res.ok) return await res.json();
                return { success: false, statusCode: res.status, ...(await res.json()) };
            } catch (e) {
                console.error("updatePilotSubmissionProposal API failed", e);
            }
        }

        if (typeof localStorage === "undefined") {
            return { success: false, error: "Offline Storage Unavailable" };
        }

        const submissions = await this.getPilotSubmissions();
        const submission = submissions.find(item => item.id === id);
        if (!submission || !payload.proposalText) {
            return { success: false, error: "Bad Request" };
        }

        submission.proposalText = String(payload.proposalText).trim();
        if (payload.notes !== undefined) submission.notes = String(payload.notes || "").trim();
        if (Array.isArray(payload.applicationRequirements)) {
            submission.applicationRequirements = payload.applicationRequirements;
        }
        submission.updatedAt = new Date().toISOString();
        localStorage.setItem("agentgig_pilot_submissions", JSON.stringify(submissions));
        return { success: true, submission, pilotSubmissions: submissions };
    }

    async updatePilotSubmissionStatus(id, status, payload = {}) {
        if (this.isOnline()) {
            try {
                const res = await fetch(`${this.baseUrl}/api/pilot/submissions/${encodeURIComponent(id)}/status`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ status, ...payload })
                });
                if (res.ok) return await res.json();
                return { success: false, statusCode: res.status, ...(await res.json()) };
            } catch (e) {
                console.error("updatePilotSubmissionStatus API failed", e);
            }
        }

        if (typeof localStorage === "undefined") {
            return { success: false, error: "Offline Storage Unavailable" };
        }

        const allowedStatuses = new Set(["ready_to_submit", "submitted_manually", "client_replied", "won", "lost", "paid_pending_proof"]);
        if (!allowedStatuses.has(status)) {
            return { success: false, error: "Bad Request", message: "Invalid offline pilot status." };
        }

        const submissions = await this.getPilotSubmissions();
        const submission = submissions.find(item => item.id === id);
        if (!submission) {
            return { success: false, error: "Not Found" };
        }

        submission.status = status;
        if (payload.notes !== undefined) submission.notes = String(payload.notes || "").trim();
        
        if (payload.submittedAt !== undefined) {
            submission.submittedAt = payload.submittedAt ? String(payload.submittedAt).trim() : null;
        } else if (status === "submitted_manually" && !submission.submittedAt) {
            submission.submittedAt = new Date().toISOString();
        }
        
        if (payload.approvedAt !== undefined) {
            submission.approvedAt = payload.approvedAt ? String(payload.approvedAt).trim() : null;
        } else if (["won", "verified_paid"].includes(status) && !submission.approvedAt) {
            submission.approvedAt = new Date().toISOString();
        }

        if (payload.availableAt !== undefined) {
            submission.availableAt = payload.availableAt ? String(payload.availableAt).trim() : null;
        }
        
        if (payload.withdrawnAt !== undefined) {
            submission.withdrawnAt = payload.withdrawnAt ? String(payload.withdrawnAt).trim() : null;
        }

        if (payload.paymentNote !== undefined) {
            submission.paymentNote = String(payload.paymentNote || "").trim();
        }

        if (["won", "lost", "paid_pending_proof", "verified_paid"].includes(status)) {
            submission.outcomeAt = new Date().toISOString();
        }
        localStorage.setItem("agentgig_pilot_submissions", JSON.stringify(submissions));
        return { success: true, submission, pilotSubmissions: submissions };
    }

    async getAISettings() {
        if (this.isOnline()) {
            try {
                const res = await fetch(`${this.baseUrl}/api/settings`);
                if (res.ok) return await res.json();
            } catch (e) {
                console.error("[ApiClient] getAISettings failed", e);
            }
        }
        // Fallback for offline mode
        const stored = localStorage.getItem("agentgig_ai_settings");
        if (stored) return JSON.parse(stored);
        return {
            aiProvider: "9router",
            aiModel: "auto",
            customSystemPrompt: ""
        };
    }

    async saveAISettings(settings) {
        if (this.isOnline()) {
            try {
                const res = await fetch(`${this.baseUrl}/api/settings`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(settings)
                });
                if (res.ok) return await res.json();
            } catch (e) {
                console.error("[ApiClient] saveAISettings failed", e);
            }
        }
        // Fallback for offline mode
        localStorage.setItem("agentgig_ai_settings", JSON.stringify(settings));
        return { success: true, settings };
    }

    async getAdminConfig() {
        if (this.isOnline()) {
            try {
                const res = await fetch(`${this.baseUrl}/api/admin/config`);
                if (res.ok) return await res.json();
            } catch (e) {
                console.error("[ApiClient] getAdminConfig failed", e);
            }
        }
        const stored = localStorage.getItem("agentgig_admin_config");
        if (stored) return JSON.parse(stored);
        return {
            rssFeeds: [
                {
                    url: 'https://remoteok.com/api',
                    platform: 'RemoteOK',
                    source: 'remoteok-api',
                    category: 'remote-jobs',
                    isJson: true
                },
                {
                    url: 'https://www.arbeitnow.com/api/job-board-api',
                    platform: 'Arbeitnow',
                    source: 'arbeitnow-api',
                    category: 'remote-international',
                    isJson: true
                },
                {
                    url: 'https://weworkremotely.com/categories/remote-programming-jobs.rss',
                    platform: 'WeWorkRemotely',
                    source: 'wwr-rss',
                    category: 'programming'
                },
                {
                    url: 'https://weworkremotely.com/categories/remote-copywriting-jobs.rss',
                    platform: 'WeWorkRemotely',
                    source: 'wwr-rss',
                    category: 'copywriting'
                }
            ],
            aiAllowedKeywords: [
                'ai-assisted', 'ai content', 'chatgpt', 'openai', 'llm', 'claude', 
                'artificial intelligence', 'prompt engineer', 'midjourney', 'make.com', 
                'n8n', 'automation', 'viết content ai', 'dịch thuật ai', 'xử lý ai', 
                'chatbot', 'ai generated', 'ai tools', 'machine generated'
            ],
            aiProhibitedKeywords: [
                'no ai', 'no chatgpt', 'human only', 'manually written', 'academic essay',
                'thi hộ', 'bài tập lớn', 'exam helper', 'fake review', 'review giả', 
                'vượt captcha', 'bypass captcha', 'lừa đảo', 'fraud', 'mass account creation', 
                'cheat', 'plagiarism free', 'academic assignment'
            ],
            level1Keywords: [
                'translation', 'translator', 'dịch thuật', 'dịch', 'summary', 'summarization', 
                'tóm tắt', 'caption', 'content', 'blog', 'social media', 'viết bài', 'slide', 
                'powerpoint', 'presentation', 'excel', 'spreadsheet', 'data clean', 'làm sạch dữ liệu',
                'product description', 'mô tả sản phẩm', 'research', 'nghiên cứu', 'data entry',
                'nhập liệu'
            ],
            biddingThreshold: 70
        };
    }

    async saveAdminConfig(config) {
        if (this.isOnline()) {
            try {
                const res = await fetch(`${this.baseUrl}/api/admin/config`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(config)
                });
                if (res.ok) return await res.json();
            } catch (e) {
                console.error("[ApiClient] saveAdminConfig failed", e);
            }
        }
        localStorage.setItem("agentgig_admin_config", JSON.stringify(config));
        return { success: true, adminConfig: config };
    }

    async regeneratePilotSubmissionProposalWithAI(id) {
        if (this.isOnline()) {
            try {
                const res = await fetch(`${this.baseUrl}/api/pilot/submissions/${encodeURIComponent(id)}/regenerate-ai`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" }
                });
                if (res.ok) return await res.json();
                return { success: false, statusCode: res.status, ...(await res.json()) };
            } catch (e) {
                console.error("regeneratePilotSubmissionProposalWithAI API failed", e);
            }
        }
        return { success: false, error: "Offline Mode Lockout", message: "Yêu cầu kết nối Online với Server để sinh thầu bằng AI." };
    }
}

export default ApiClient;

