// =========================================================
// SCHEDULER.JS - BỘ ĐIỀU PHỐI QUÉT GIG & GHÉP NỐI AI AGENTS
// =========================================================

const fs = require('fs');
const path = require('path');
const { scrapeAllFeeds, prioritizeJobs } = require('./scrapers/rss-scraper');
const { generateProposal, generateProposalAI } = require('./scrapers/proposal-generator');

const DB_PATH = path.join(__dirname, 'db.json');
const MAX_APPROVALS = 10;

// Helper to load database state safely
function loadDb() {
    try {
        if (fs.existsSync(DB_PATH)) {
            const data = fs.readFileSync(DB_PATH, 'utf8');
            return JSON.parse(data);
        }
    } catch (e) {
        console.error("[Scheduler] Lỗi tải db.json, dùng fallback", e);
    }
    return { agents: [], approvals: [], logs: [], stats: { totalEarnings: 0, bidsSentCount: 0, jobsWonCount: 0 } };
}

function ensureDbShape(db) {
    db.agents = Array.isArray(db.agents) ? db.agents : [];
    db.approvals = Array.isArray(db.approvals) ? db.approvals : [];
    db.logs = Array.isArray(db.logs) ? db.logs : [];
    return db;
}

function normalizeJobTitle(title) {
    return String(title || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function isDuplicateJob(db, job) {
    const jobId = job.id;
    const jobTitle = normalizeJobTitle(job.title);
    const matchesJob = candidate => {
        if (!candidate) return false;
        return (jobId && candidate.id === jobId) || (jobTitle && normalizeJobTitle(candidate.title) === jobTitle);
    };

    return db.approvals.some(app => matchesJob(app.job)) || db.agents.some(agent => matchesJob(agent.activeJob));
}

// Helper to save database state safely
function saveDb(db) {
    try {
        fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), 'utf8');
    } catch (e) {
        console.error("[Scheduler] Lỗi ghi db.json", e);
    }
}

class GigScheduler {
    constructor() {
        this.intervalId = null;
        this.isScanning = false;
        this.lastScanTime = null;
        this.jobsFoundCount = 0;
        this.scanIntervalMs = parseInt(process.env.SCAN_INTERVAL_MS) || 300000; // 5 minutes default
        this.recentJobs = [];
    }

    /**
     * Khởi chạy Scheduler
     */
    start() {
        const mode = process.env.SYSTEM_MODE || "simulation";
        if (mode === "simulation") {
            console.log("[Scheduler] Hệ thống đang ở chế độ SIMULATION. Scanner scheduler không chạy ngầm.");
            return;
        }

        if (this.intervalId) {
            console.log("[Scheduler] Scheduler đã chạy từ trước.");
            return;
        }

        console.log(`[Scheduler] Đã kích hoạt Scheduler. Chu kỳ quét: ${this.scanIntervalMs}ms.`);
        
        // Quét ngay lập tức khi khởi động
        this.scan();

        // Đăng ký chu kỳ quét ngầm
        this.intervalId = setInterval(() => {
            this.scan();
        }, this.scanIntervalMs);
    }

    /**
     * Dừng Scheduler
     */
    stop() {
        if (this.intervalId) {
            clearInterval(this.intervalId);
            this.intervalId = null;
            console.log("[Scheduler] Đã dừng Scheduler.");
        }
    }

    /**
     * Trả về trạng thái hiện tại của Scanner
     */
    getStatus() {
        return {
            status: this.isScanning ? "scanning" : (this.intervalId ? "active" : "idle"),
            lastScanAt: this.lastScanTime,
            totalJobsFound: this.jobsFoundCount,
            recentJobs: this.recentJobs || [],
            running: this.intervalId !== null,
            scanning: this.isScanning,
            lastScanTime: this.lastScanTime,
            jobsFoundCount: this.jobsFoundCount,
            scanIntervalMs: this.scanIntervalMs
        };
    }

    /**
     * Thực hiện một chu kỳ quét và ghép nối agents
     */
    async scan() {
        const db = ensureDbShape(loadDb());

        // 1. Kiểm tra ranh giới khóa khẩn cấp
        if (db.emergencyKillActive) {
            console.log("[Scheduler] KHÓA KHẨN CẤP ĐANG KÍCH HOẠT. Tạm ngưng chu kỳ quét.");
            return;
        }

        if (this.isScanning) {
            console.log("[Scheduler] Một chu kỳ quét khác đang chạy. Bỏ qua.");
            return;
        }

        this.isScanning = true;
        console.log("[Scheduler] Bắt đầu chu kỳ quét mới...");

        try {
            // 2. Gọi RSS scraper để quét gig thực tế
            const scanResult = await scrapeAllFeeds({ maxPerFeed: 3 });
            const opportunities = prioritizeJobs(Array.isArray(scanResult) ? scanResult : (scanResult.opportunities || []));
            
            this.jobsFoundCount = opportunities.length;
            this.lastScanTime = new Date().toISOString();
            
            // Lưu giữ 3 công việc gần nhất cho Widget Live Scanner hiển thị
            this.recentJobs = opportunities.slice(0, 3).map(j => ({
                id: j.id,
                title: j.title,
                platform: j.platform,
                budget: j.budget,
                priorityLabel: j.moneyPriorityLabel || 'Cơ hội tiêu chuẩn',
                priorityScore: j.moneyPriorityScore || 0,
                discoveredAt: j.scannedAt || new Date().toISOString()
            }));

            console.log(`[Scheduler] Hoàn tất quét. Tìm thấy ${opportunities.length} công việc.`);

            if (opportunities.length === 0) {
                this.isScanning = false;
                return;
            }

            // 3. Tiến hành ghép nối cho từng Agent đang trực tuyến rảnh rỗi (idle / scanning)
            let dbChanged = false;

            for (const job of opportunities) {
                // Kiểm tra hàng đợi duyệt thầu đã đầy chưa (giới hạn tối đa 10)
                if (db.approvals.length >= MAX_APPROVALS) {
                    console.log("[Scheduler] Hàng đợi phê duyệt thầu đầy (tối đa 10). Tạm dừng ghép nối thêm.");
                    break;
                }

                const threshold = (db.adminConfig && typeof db.adminConfig.biddingThreshold === 'number') ? db.adminConfig.biddingThreshold : 70;
                // AI Job-to-Cash policy filtering: Bỏ qua nếu cấm AI, rủi ro cao, hoặc điểm thầu < threshold
                if (!job.aiAllowed || !job.aiAllowed.status || (job.jobScore !== undefined && job.jobScore < threshold)) {
                    console.log(`[Scheduler] Bỏ qua công việc không đạt tiêu chuẩn AI hoặc điểm thấp (<${threshold}): "${job.title}" (Score: ${job.jobScore}, AI Allowed: ${job.aiAllowed ? job.aiAllowed.status : 'unknown'})`);
                    continue;
                }

                if (job.role === "other") {
                    console.log(`[Scheduler] Bỏ qua công việc chưa rõ chuyên môn: "${job.title}"`);
                    continue;
                }

                // Tránh trùng lặp công việc đã có trong hàng đợi hoặc activeJob của agent.
                if (isDuplicateJob(db, job)) {
                    continue;
                }

                // Tìm Agent thích hợp đang idle hoặc scanning và đúng chuyên môn (role)
                const candidateAgent = db.agents.find(agent => 
                    agent.role === job.role && 
                    (agent.status === "idle" || agent.status === "scanning")
                );

                if (candidateAgent) {
                    // Cập nhật proposal tùy biến cho Agent qua AI (tự động fallback về template nếu lỗi)
                    const proposalText = await generateProposalAI(job, candidateAgent);
                    job.proposal = proposalText;

                    const matchScore = Math.floor(Math.random() * 14) + 85; // 85% to 98%

                    // Chuyển trạng thái Agent sang Chờ Duyệt (awaiting_approval)
                    candidateAgent.status = "awaiting_approval";
                    candidateAgent.activeJob = job;
                    candidateAgent.matchScore = matchScore;

                    // Đẩy vào hàng đợi phê duyệt (approvals queue)
                    const approvalId = `app-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
                    db.approvals.push({
                        id: approvalId,
                        agentId: candidateAgent.id,
                        agentName: candidateAgent.name,
                        job: job,
                        matchScore: matchScore,
                        timestamp: new Date().toISOString()
                    });

                    // Thêm nhật ký sự kiện hệ thống
                    db.logs.push({
                        message: `[MÁY QUẾT] Phát hiện công việc thực tế phù hợp: <strong>"${job.title}"</strong> trên ${job.platform}. Đã ghép nối và gửi đề xuất thầu tự động của Agent <strong>${candidateAgent.name}</strong> vào hàng đợi duyệt.`,
                        type: "scan-msg",
                        timestamp: new Date().toISOString()
                    });

                    dbChanged = true;
                    console.log(`[Scheduler] Đã ghép nối Agent ${candidateAgent.name} cho công việc: "${job.title}"`);
                }
            }

            if (dbChanged) {
                saveDb(db);
            }

        } catch (err) {
            console.error("[Scheduler] Lỗi trong chu kỳ quét và ghép nối:", err);
        } finally {
            this.isScanning = false;
        }
    }
}

// Singleton Instance
const schedulerInstance = new GigScheduler();

module.exports = schedulerInstance;
