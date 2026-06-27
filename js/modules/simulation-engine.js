// =========================================================
// SIMULATION-ENGINE.JS - CORE SIMULATION AGENT LIFECYCLE
// =========================================================

import { getRandomJobForAgent } from "./job-library.js";

class SimulationEngine {
    constructor({ agents, approvals, api, callbacks = {}, systemMode = "simulation" }) {
        this.agents = agents;
        this.approvals = approvals;
        this.api = api;
        this.systemMode = systemMode;
        
        // Callbacks to communicate state updates to UI layer without accessing DOM directly
        this.onLog = callbacks.onLog || (() => {});
        this.onStateChange = callbacks.onStateChange || (() => {});
        this.onEarningsWon = callbacks.onEarningsWon || (() => {});
        this.onApprovalAdded = callbacks.onApprovalAdded || (() => {});
        this.onSocialPostGenerated = callbacks.onSocialPostGenerated || (() => {});
        
        this.autopilotActive = false;
        this.emergencyKillActive = false;
    }

    setSystemMode(mode) {
        this.systemMode = mode;
    }

    setAgents(agents) {
        this.agents = agents;
    }

    setApprovals(approvals) {
        this.approvals = approvals;
    }

    setAutopilotActive(active) {
        this.autopilotActive = active;
    }

    setEmergencyKillActive(active) {
        this.emergencyKillActive = active;
    }

    async tick(totalEarnings, jobsWonCount, weeklyRevenue) {
        if (!this.autopilotActive || this.emergencyKillActive) return { totalEarnings, jobsWonCount, weeklyRevenue };

        if (!this.agents || this.agents.length === 0) return { totalEarnings, jobsWonCount, weeklyRevenue };

        // Choose one random agent to update state in this tick to make flow organic
        const activeAgent = this.agents[Math.floor(Math.random() * this.agents.length)];

        switch(activeAgent.status) {
            case "idle":
                activeAgent.updateStatus("scanning");
                this.onLog(`[${activeAgent.name}] Khởi động Radar. Đang quét các cổng tuyển dụng (${activeAgent.targetPlatformName}) để tìm dự án phù hợp...`, "scan-msg");
                this.onStateChange();
                break;

            case "scanning":
                if (this.systemMode && this.systemMode !== "simulation") {
                    // Do not generate mock jobs in live mode! Server scheduler handles it.
                    break;
                }
                const job = getRandomJobForAgent(activeAgent);
                const matchScore = Math.floor(Math.random() * 12) + 87; // Generate 87% to 98% Match Score
                
                activeAgent.activeJob = job;
                activeAgent.matchScore = matchScore;
                
                // GATED BY HUMAN APPROVAL: Shift to awaiting_approval
                activeAgent.updateStatus("awaiting_approval");
                
                this.onLog(`[${activeAgent.name}] Phát hiện dự án phù hợp! <strong>"${job.title}"</strong> từ đối tác <strong>${job.client}</strong> (${job.platform}). Điểm tương thích: <strong>${matchScore}%</strong>.`, "scan-msg");
                this.onLog(`[${activeAgent.name}] Đề xuất thầu (Proposal) đã chuẩn bị xong và đẩy lên Hàng Đợi Chờ Duyệt (Human-in-the-loop).`, "bid-msg");
                
                // Add to approvals array
                const newApproval = {
                    id: `app-${Date.now()}`,
                    agentId: activeAgent.id,
                    agentName: activeAgent.name,
                    job: job,
                    matchScore: matchScore,
                    timestamp: new Date().toISOString()
                };

                // Avoid duplicates
                if (!this.approvals.some(app => app.agentId === activeAgent.id)) {
                    this.approvals.push(newApproval);
                    this.onApprovalAdded(newApproval);
                    
                    if (this.api.isOnline()) {
                        await this.api.addApproval(activeAgent.id, activeAgent.name, job, matchScore);
                    }
                }
                
                this.onStateChange();
                break;

            case "awaiting_approval":
                // Passive state, wait for operator manual button click
                break;

            case "bidding":
                const winChance = Math.random() * 100;
                
                if (winChance <= activeAgent.successRate) {
                    activeAgent.updateStatus("working");
                    activeAgent.progress = 0;
                    
                    this.onLog(`[${activeAgent.name}] THẮNG THẦU! Khách hàng <strong>${activeAgent.activeJob.client}</strong> đã phê duyệt đề xuất. Kích hoạt hợp đồng trị giá <strong>$${activeAgent.activeJob.budget}</strong>. Đang triển khai dự án...`, "work-msg");
                } else {
                    this.onLog(`[${activeAgent.name}] Đề xuất dự án "${activeAgent.activeJob.title}" bị từ chối do khách hàng chọn nhà thầu nội bộ. Quay lại trạng thái tìm kiếm.`, "system-msg");
                    activeAgent.activeJob = null;
                    activeAgent.updateStatus("idle");
                }
                this.onStateChange();
                break;

            case "working":
                activeAgent.progress += 25; // 4 steps to complete
                
                if (activeAgent.progress < 100) {
                    this.onLog(`[${activeAgent.name}] Đang xây dựng sản phẩm và lập trình giải pháp kỹ thuật cho ${activeAgent.activeJob.client}. Tiến độ: <strong>${activeAgent.progress}%</strong>`, "work-msg");
                } else {
                    const jobVal = activeAgent.activeJob.budget;
                    const prevEarnings = totalEarnings;
                    
                    totalEarnings += jobVal;
                    jobsWonCount += 1;
                    
                    activeAgent.addEarnings(jobVal);
                    weeklyRevenue[6] += jobVal; // Add to Sunday's total revenue
                    
                    this.onLog(`[${activeAgent.name}] HỢP ĐỒNG HOÀN THÀNH XUẤT SẮC! Đã bàn giao mã nguồn sạch và tài liệu hệ thống. Nhận thanh toán <strong>+$${jobVal}</strong> từ <strong>${activeAgent.activeJob.client}</strong>. Đánh giá khách hàng: <strong>5.0★</strong>.`, "earn-msg");
                    
                    const completedJob = activeAgent.activeJob;
                    
                    activeAgent.activeJob = null;
                    activeAgent.progress = 0;
                    activeAgent.updateStatus("idle");
                    
                    // Trigger earnings completed callback
                    this.onEarningsWon(prevEarnings, totalEarnings, jobsWonCount, jobVal);
                    
                    // Trigger marketing campaign callback
                    this.onSocialPostGenerated(activeAgent, completedJob);
                }
                this.onStateChange();
                break;
        }

        return { totalEarnings, jobsWonCount, weeklyRevenue };
    }
}

export { SimulationEngine };
