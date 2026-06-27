// =========================================================
// APP.JS - INTERACTION LOGIC & SIMULATION ENGINE
// =========================================================

import ApiClient from "./api-client.js";
import { Agent, INITIAL_AGENTS } from "./modules/agent.js";
import { SimulationEngine } from "./modules/simulation-engine.js";
import { generateMarketingCopy } from "./modules/marketing.js";

document.addEventListener("DOMContentLoaded", async () => {
    // API Client Instance
    const api = new ApiClient();


    // Storage keys for local persistence
    const STORAGE_KEY_AGENTS = "agentgig_agents";
    const STORAGE_KEY_STATS = "agentgig_stats";
    const STORAGE_KEY_REVENUE = "agentgig_revenue";
    const STORAGE_KEY_PILOT = "agentgig_pilot_submissions";

    // State Variables
    let agents = [];
    let approvals = [];
    let pilotSubmissions = [];
    let autopilotActive = false;
    let simulatedEarnings = 0.00;
    let verifiedRevenue = 0.00;
    let bidsSentCount = 0;
    let jobsWonCount = 0;
    let userRole = "operator"; // Auth Role (Owner, Operator, Reviewer, Readonly)
    
    // Weekly revenue data (Mon to Sun) - Sunday is index 6
    let weeklyRevenue = [0, 0, 0, 0, 0, 0, 0]; 
    let simulationInterval = null;
    let simulationEngine = null;
    let systemMode = "simulation";
    let statePollInterval = null;


    // DOM Elements
    const btnToggleAutopilot = document.getElementById("btn-toggle-autopilot");
    const autopilotCheckbox = document.getElementById("autopilot-checkbox");
    const txtGlobalSimulated = document.getElementById("global-simulated-earnings");
    const txtGlobalVerified = document.getElementById("global-verified-revenue");
    const txtJobsWon = document.getElementById("txt-jobs-won");
    const txtBidsSent = document.getElementById("txt-bids-sent");
    const txtAgentCount = document.getElementById("txt-agent-count");
    const agentCardsContainer = document.getElementById("agent-cards-container");
    const logTerminalFeed = document.getElementById("log-terminal-feed");
    const formDeployAgent = document.getElementById("form-deploy-agent");
    const btnResetDemo = document.getElementById("btn-reset-demo");
    const userRoleSelect = document.getElementById("user-role-select");
    
    // AI Settings Elements
    const formAiSettings = document.getElementById("form-ai-settings");
    const selectAiProvider = document.getElementById("select-ai-provider");
    const selectAiModel = document.getElementById("select-ai-model");
    const inputSystemPrompt = document.getElementById("input-system-prompt");
    
    // Optimization Elements
    const optConversionRate = document.getElementById("opt-conversion-rate");
    const optNetProfit = document.getElementById("opt-net-profit");
    const recListContainer = document.getElementById("rec-list-container");
    
    // Filter Elements
    const filterRole = document.getElementById("filter-role");
    const filterStatus = document.getElementById("filter-status");

    // Scanner Widget Elements (Máy Quét Trực Tiếp)
    const scannerWidget = document.getElementById("scanner-widget");
    const scannerStatusText = document.getElementById("scanner-status-text");
    const scannerLastScan = document.getElementById("scanner-last-scan");
    const scannerJobsFound = document.getElementById("scanner-jobs-found");
    const scannerFeedList = document.getElementById("scanner-feed-list");
    const btnScanNow = document.getElementById("btn-scan-now");
    let scannerPollInterval = null;
    let scannerIsTriggering = false; // Khóa tránh gọi trùng lặp

    // Modal Elements
    const proposalModal = document.getElementById("proposal-modal");
    const modalCloseBtn = document.getElementById("modal-close-btn");
    const btnModalCloseAction = document.getElementById("btn-modal-close-action");

    // Approval Queue Elements
    const txtApprovalCount = document.getElementById("txt-approval-count");
    const approvalAlertBadge = document.getElementById("approval-alert-badge");
    const approvalCardsContainer = document.getElementById("approval-cards-container");
    const pilotSubmissionCount = document.getElementById("txt-pilot-submission-count");
    const pilotSubmissionsContainer = document.getElementById("pilot-submissions-container");
    const btnExportPilotPack = document.getElementById("btn-export-pilot-pack");

    const PILOT_STATUS_LABELS = {
        ready_to_submit: "Sẵn sàng nộp",
        submitted_manually: "Đã nộp thủ công",
        client_replied: "Khách đã phản hồi",
        won: "Thắng pilot",
        lost: "Không thắng",
        paid_pending_proof: "Đã thanh toán, chờ proof",
        verified_paid: "Đã xác minh tiền thật"
    };

    const PILOT_UI_STATUSES = ["submitted_manually", "client_replied", "won", "lost", "paid_pending_proof"];

    function escapeHtml(value) {
        return String(value || "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }

    // ==========================================
    // LOCAL STORAGE & API PERSISTENCE METHODS
    // ==========================================
    function initSimulationEngine() {
        if (!simulationEngine) {
            simulationEngine = new SimulationEngine({
                agents,
                approvals,
                api,
                callbacks: {
                    onLog: (msg, type) => addLogLine(msg, type),
                    onStateChange: () => {
                        renderAgentCards();
                        saveState();
                    },
                    onEarningsWon: (prevEarnings, currEarnings, currWon, earnedVal) => {
                        animateCounter(txtGlobalSimulated, prevEarnings, currEarnings, 1200, "$", "0.00");
                        animateCounter(txtJobsWon, currWon - 1, currWon);
                        updateSVGChart();
                    },
                    onApprovalAdded: (approval) => {
                        renderApprovalsQueue();
                    },
                    onSocialPostGenerated: (agent, job) => {
                        generateSocialCampaignForProject(agent, job);
                    }
                },
                systemMode: systemMode
            });
        } else {
            simulationEngine.setAgents(agents);
            simulationEngine.setApprovals(approvals);
        }
        simulationEngine.setSystemMode(systemMode);
        simulationEngine.setAutopilotActive(autopilotActive);
        simulationEngine.setEmergencyKillActive(emergencyKillActive);
    }

    async function loadState() {
        // First check backend connection
        const isOnline = await api.checkConnection();
        
        if (isOnline) {
            addLogLine("[HỆ THỐNG] Đã kết nối thành công với Backend API Boundary (Chế độ Trực tuyến).", "earn-msg");
            
            try {
                const config = await api.getSystemConfig();
                systemMode = config.systemMode || "simulation";
            } catch (e) {
                console.error("Failed to get system config:", e);
                systemMode = "simulation";
            }

            const state = await api.getState();
            if (state) {
                agents = state.agents.map(a => {
                    const agent = new Agent(a.id, a.name, a.role, a.platform, a.minRate, a.earnings, a.successRate);
                    agent.status = a.status;
                    agent.jobsCount = a.jobsCount;
                    agent.progress = a.progress || 0;
                    agent.activeJob = a.activeJob || null;
                    agent.matchScore = a.matchScore || null;
                    return agent;
                });
                simulatedEarnings = state.stats.simulatedEarnings !== undefined ? state.stats.simulatedEarnings : state.stats.totalEarnings;
                verifiedRevenue = state.stats.verifiedRevenue || 0;
                bidsSentCount = state.stats.bidsSentCount;
                jobsWonCount = state.stats.jobsWonCount;
                weeklyRevenue = state.weeklyRevenue;
                approvals = state.approvals || [];
                pilotSubmissions = state.pilotSubmissions || [];
                
                if (state.userRole) {
                    userRole = state.userRole;
                    userRoleSelect.value = userRole;
                }
                
                // Synergize server logs into DOM terminal
                if (state.logs && state.logs.length > 0) {
                    logTerminalFeed.innerHTML = "";
                    state.logs.forEach(l => {
                        const logLine = document.createElement("div");
                        logLine.className = `log-line ${l.type}`;
                        logLine.innerHTML = `<span style="color: rgba(255,255,255,0.25)">[${new Date(l.timestamp).toLocaleTimeString('vi-VN', { hour12: false })}]</span> ${l.message}`;
                        logTerminalFeed.appendChild(logLine);
                    });
                    logTerminalFeed.scrollTop = logTerminalFeed.scrollHeight;
                }
                
                renderAgentCards();
                renderApprovalsQueue();
                renderManualPilotBoard();
                updateSVGChart();
                updateStatsUI();
                applyRolePrivileges();
                updateOptimizationUI();
                initSimulationEngine();
                return;
            }
        }

        
        // Fallback Offline Mode
        addLogLine("[HỆ THỐNG] Không tìm thấy kết nối Backend API. Đã tự động kích hoạt chế độ Lưu trữ Cục bộ Offline.", "system-msg");
        try {
            const storedAgents = localStorage.getItem(STORAGE_KEY_AGENTS);
            if (storedAgents) {
                const parsed = JSON.parse(storedAgents);
                agents = parsed.map(a => {
                    const agent = new Agent(a.id, a.name, a.role, a.platform, a.minRate, a.earnings, a.successRate);
                    agent.status = a.status;
                    agent.jobsCount = a.jobsCount;
                    agent.progress = a.progress || 0;
                    agent.activeJob = a.activeJob || null;
                    agent.matchScore = a.matchScore || null;
                    return agent;
                });
            } else {
                agents = INITIAL_AGENTS.map(a => new Agent(a.id, a.name, a.role, a.platform, a.minRate, a.earnings, a.successRate));
            }

            const storedStats = localStorage.getItem(STORAGE_KEY_STATS);
            if (storedStats) {
                const stats = JSON.parse(storedStats);
                simulatedEarnings = stats.simulatedEarnings !== undefined ? stats.simulatedEarnings : stats.totalEarnings;
                verifiedRevenue = stats.verifiedRevenue || 0;
                bidsSentCount = stats.bidsSentCount;
                jobsWonCount = stats.jobsWonCount;
            }

            const storedRevenue = localStorage.getItem(STORAGE_KEY_REVENUE);
            if (storedRevenue) {
                weeklyRevenue = JSON.parse(storedRevenue);
            }

            const storedApprovals = localStorage.getItem("agentgig_approvals");
            if (storedApprovals) {
                approvals = JSON.parse(storedApprovals);
            }

            const storedPilot = localStorage.getItem(STORAGE_KEY_PILOT);
            if (storedPilot) {
                pilotSubmissions = JSON.parse(storedPilot);
            }
            
            const storedRole = localStorage.getItem("agentgig_user_role");
            if (storedRole) {
                userRole = storedRole;
                userRoleSelect.value = userRole;
            }
        } catch (e) {
            console.error("Lỗi khi tải dữ liệu từ localStorage:", e);
            agents = INITIAL_AGENTS.map(a => new Agent(a.id, a.name, a.role, a.platform, a.minRate, a.earnings, a.successRate));
        }
        
        renderAgentCards();
        renderApprovalsQueue();
        renderManualPilotBoard();
        updateSVGChart();
        updateStatsUI();
        applyRolePrivileges();
        updateOptimizationUI();
        initSimulationEngine();
    }


    async function saveState() {
        if (api.isOnline()) {
            const logsArray = Array.from(logTerminalFeed.children).map(child => {
                const classes = child.className.split(" ");
                const type = classes.find(c => c !== "log-line") || "system-msg";
                const html = child.innerHTML;
                const index = html.indexOf("</span>");
                const message = index !== -1 ? html.substring(index + 7).trim() : html;
                return {
                    message,
                    type,
                    timestamp: new Date().toISOString()
                };
            });

            await api.saveState({
                agents,
                stats: { totalEarnings: simulatedEarnings, simulatedEarnings, verifiedRevenue, bidsSentCount, jobsWonCount },
                weeklyRevenue,
                logs: logsArray.slice(-30),
                approvals,
                pilotSubmissions,
                userRole
            });
        } else {
            try {
                localStorage.setItem(STORAGE_KEY_AGENTS, JSON.stringify(agents));
                localStorage.setItem(STORAGE_KEY_STATS, JSON.stringify({ totalEarnings: simulatedEarnings, simulatedEarnings, verifiedRevenue, bidsSentCount, jobsWonCount }));
                localStorage.setItem(STORAGE_KEY_REVENUE, JSON.stringify(weeklyRevenue));
                localStorage.setItem("agentgig_approvals", JSON.stringify(approvals));
                localStorage.setItem(STORAGE_KEY_PILOT, JSON.stringify(pilotSubmissions));
                localStorage.setItem("agentgig_user_role", userRole);
            } catch (e) {
                console.error("Lỗi khi lưu dữ liệu vào localStorage:", e);
            }
        }
    }

    function updateStatsUI() {
        if (txtGlobalSimulated) {
            txtGlobalSimulated.innerText = `$${simulatedEarnings.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        }
        if (txtGlobalVerified) {
            txtGlobalVerified.innerText = `$${verifiedRevenue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        }
        txtJobsWon.innerText = jobsWonCount;
        txtBidsSent.innerText = bidsSentCount;
        txtAgentCount.innerText = agents.length;
    }

    // Role-based operational access control layer
    function applyRolePrivileges() {
        const isReadonly = userRole === "readonly";
        const isReviewer = userRole === "reviewer";
        const isOperatorOrOwner = userRole === "operator" || userRole === "owner";

        // Autopilot Checkbox lock
        autopilotCheckbox.disabled = isReadonly;
        
        // Reset Demo button lock
        if (btnResetDemo) {
            btnResetDemo.disabled = isReadonly || isReviewer;
            if (isReadonly || isReviewer) {
                btnResetDemo.classList.add("btn-disabled-lock");
            } else {
                btnResetDemo.classList.remove("btn-disabled-lock");
            }
        }

        // Kill Switch lock
        if (btnKillSwitch) {
            btnKillSwitch.disabled = isReadonly;
            if (isReadonly) {
                btnKillSwitch.classList.add("btn-disabled-lock");
            } else {
                btnKillSwitch.classList.remove("btn-disabled-lock");
            }
        }

        // Deploy Agent inputs and button lock
        const deployInputs = formDeployAgent.querySelectorAll("input, select, button");
        deployInputs.forEach(el => {
            el.disabled = isReadonly || isReviewer;
            if (el.tagName === "BUTTON") {
                if (isReadonly || isReviewer) {
                    el.classList.add("btn-disabled-lock");
                } else {
                    el.classList.remove("btn-disabled-lock");
                }
            }
        });

        // Wizard Fanpage button lock
        if (btnWizardFanpage) {
            btnWizardFanpage.disabled = isReadonly || isReviewer;
            if (isReadonly || isReviewer) {
                btnWizardFanpage.classList.add("btn-disabled-lock");
            } else {
                btnWizardFanpage.classList.remove("btn-disabled-lock");
            }
        }

        // Re-render components that are dynamically generated and affected by roles
        renderApprovalsQueue();
    }

    // Dynamic AI Strategy and Revenue Optimization generator
    function updateOptimizationUI() {
        const convRate = ((jobsWonCount / (bidsSentCount || 1)) * 100);
        const simulatedCost = (bidsSentCount * 0.15) + (socialPosts.length * 0.25);
        const netProfit = Math.max(0, simulatedEarnings - simulatedCost);

        if (optConversionRate) {
            optConversionRate.innerText = convRate.toFixed(1) + "%";
        }
        if (optNetProfit) {
            optNetProfit.innerText = "$" + netProfit.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        }

        if (recListContainer) {
            recListContainer.innerHTML = "";

            // 1. Conversion Advisory
            const convItem = document.createElement("div");
            if (convRate >= 18) {
                convItem.className = "rec-item best-perform";
                convItem.innerHTML = `<i class="fa-solid fa-circle-check text-emerald"></i> <span>Tỷ lệ chuyển đổi Funnel đạt <strong>${convRate.toFixed(1)}%</strong>, vượt trội so với trung bình ngành. Chiến dịch thầu hiện tại hoạt động hiệu quả.</span>`;
            } else {
                convItem.className = "rec-item action-req";
                convItem.innerHTML = `<i class="fa-solid fa-triangle-exclamation text-amber"></i> <span>Tỷ lệ thắng thầu đạt <strong>${convRate.toFixed(1)}%</strong>. Khuyến nghị: Tối ưu hóa thư chào thầu (AI Proposal) và hạ mức lương tối thiểu xuống 5-10% để thu hút nhiều job ban đầu.</span>`;
            }
            recListContainer.appendChild(convItem);

            // 2. Best performing agent role recommendation
            if (agents.length > 0) {
                let bestAgent = agents.reduce((prev, current) => (prev.earnings > current.earnings) ? prev : current, agents[0]);
                const roleItem = document.createElement("div");
                roleItem.className = "rec-item best-perform";
                roleItem.innerHTML = `<i class="fa-solid fa-ranking-star text-emerald"></i> <span>Dữ liệu thực tế cho thấy Agent <strong>${bestAgent.name}</strong> mang lại thu nhập cao nhất ($${bestAgent.earnings.toLocaleString()}). Khuyến nghị: Bổ nhiệm thêm Agent thuộc nhóm <strong>${bestAgent.roleLabel}</strong>.</span>`;
                recListContainer.appendChild(roleItem);
            }

            // 3. Platform performance advisory
            const platformItem = document.createElement("div");
            platformItem.className = "rec-item";
            platformItem.innerHTML = `<i class="fa-solid fa-route text-cyan"></i> <span>Cổng kết nối <strong>ugig.net (Agent)</strong> có tốc độ phản hồi nhanh nhất (18ms). Khuyến nghị: Tập trung AI quét các dự án chuyên biệt AI/Agent trên sàn này.</span>`;
            recListContainer.appendChild(platformItem);

            // 4. Financial cost advisory
            const costItem = document.createElement("div");
            costItem.className = "rec-item";
            costItem.innerHTML = `<i class="fa-solid fa-calculator text-cyan"></i> <span>Chi phí vận hành AI (Token & API) ước tính ở mức <strong>$${simulatedCost.toFixed(2)}</strong>. Lợi nhuận ròng đạt <strong>$${netProfit.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong> (${((netProfit / (simulatedEarnings || 1)) * 100).toFixed(1)}%). Dữ liệu tài chính an toàn.</span>`;
            recListContainer.appendChild(costItem);
        }
    }

    // ==========================================
    // 1. DATA RENDERING & ANIMATION HELPERS
    // ==========================================

    // Animate Number Counter
    function animateCounter(element, start, end, duration = 1000, prefix = "", suffix = "") {
        let startTime = null;
        const startValue = parseFloat(start);
        const endValue = parseFloat(end);

        function step(timestamp) {
            if (!startTime) startTime = timestamp;
            const progress = Math.min((timestamp - startTime) / duration, 1);
            const currentValue = progress * (endValue - startValue) + startValue;
            
            if (suffix === "0.00") {
                element.innerText = prefix + currentValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
            } else {
                element.innerText = prefix + Math.floor(currentValue).toLocaleString('en-US') + suffix;
            }

            if (progress < 1) {
                window.requestAnimationFrame(step);
            }
        }
        window.requestAnimationFrame(step);
    }

    // Add message to Simulated Log Terminal
    function addLogLine(message, type = "system-msg") {
        const time = new Date().toLocaleTimeString('vi-VN', { hour12: false });
        const logLine = document.createElement("div");
        logLine.className = `log-line ${type}`;
        logLine.innerHTML = `<span style="color: rgba(255,255,255,0.25)">[${time}]</span> ${message}`;
        logTerminalFeed.appendChild(logLine);
        
        // Auto scroll to bottom
        logTerminalFeed.scrollTop = logTerminalFeed.scrollHeight;

        // Cap log size at 100 lines to avoid memory leak
        if (logTerminalFeed.children.length > 100) {
            logTerminalFeed.removeChild(logTerminalFeed.firstChild);
        }
    }

    // Render Agent Fleet Cards with Real-time Filtering
    function renderAgentCards() {
        agentCardsContainer.innerHTML = "";
        
        const selectedRole = filterRole.value;
        const selectedStatus = filterStatus.value;

        // Apply filters
        const filteredAgents = agents.filter(agent => {
            const roleMatches = (selectedRole === "all") || (agent.role === selectedRole);
            const statusMatches = (selectedStatus === "all") || (agent.status === selectedStatus);
            return roleMatches && statusMatches;
        });

        if (filteredAgents.length === 0) {
            agentCardsContainer.innerHTML = `
                <div class="agent-card-loading">
                    <i class="fa-solid fa-circle-exclamation text-amber" style="font-size: 20px; margin-bottom: 8px;"></i>
                    <br>Không tìm thấy Agent nào khớp với bộ lọc đang chọn.
                </div>`;
            return;
        }
        
        filteredAgents.forEach(agent => {
            const card = document.createElement("div");
            card.className = `agent-card state-${agent.status}`;
            card.id = `card-${agent.id}`;

            // State-specific layout details
            let statusText = "Đang ngủ (Idle)";
            let statusClass = "badge-idle";
            
            if (agent.status === "scanning") {
                statusText = "Đang quét Job";
                statusClass = "badge-scanning";
            } else if (agent.status === "bidding") {
                statusText = "Đang thầu";
                statusClass = "badge-bidding";
            } else if (agent.status === "working") {
                statusText = "Đang code/làm việc";
                statusClass = "badge-working";
            } else if (agent.status === "awaiting_approval") {
                statusText = "Chờ Operator duyệt";
                statusClass = "badge-awaiting_approval";
            }

            card.innerHTML = `
                <div class="agent-card-header">
                    <div class="agent-identity">
                        <div class="agent-avatar">
                            <i class="${agent.avatar}"></i>
                        </div>
                        <div class="agent-info">
                            <span class="agent-name">${agent.name}</span>
                            <span class="agent-role">${agent.roleLabel}</span>
                        </div>
                    </div>
                    <span class="agent-badge ${statusClass}">
                        <span class="badge-bullet"></span>${statusText}
                    </span>
                </div>

                <div class="agent-stats">
                    <div class="agent-stat-item">
                        <span class="stat-label">Đã kiếm được</span>
                        <span class="stat-value">$${agent.earnings.toLocaleString()}</span>
                    </div>
                    <div class="agent-stat-item" style="align-items: center;">
                        <span class="stat-label">Thành công</span>
                        <span class="stat-value success">${agent.successRate}%</span>
                    </div>
                    <div class="agent-stat-item" style="align-items: flex-end;">
                        <span class="stat-label">Nền tảng</span>
                        <span class="stat-value">${agent.targetPlatformName}</span>
                    </div>
                </div>

                ${agent.status === "working" && agent.activeJob ? `
                    <div class="agent-progress-box">
                        <div class="progress-info">
                            <span>Dự án: ${agent.activeJob.title.substring(0, 28)}...</span>
                            <span>${agent.progress}%</span>
                        </div>
                        <div class="progress-bg">
                            <div class="progress-fill" style="width: ${agent.progress}%"></div>
                        </div>
                    </div>
                ` : ""}

                ${(agent.status === "bidding" || agent.status === "working" || agent.status === "awaiting_approval") && agent.activeJob ? `
                    <div class="agent-card-action">
                        <button type="button" class="btn-view-proposal" data-id="${agent.id}">
                            <i class="fa-solid fa-file-signature"></i> Xem đề xuất
                        </button>
                    </div>
                ` : ""}
            `;
            agentCardsContainer.appendChild(card);
        });
    }

    // Render Pending Approvals Queue
    function renderApprovalsQueue() {
        approvalCardsContainer.innerHTML = "";
        
        txtApprovalCount.innerText = approvals.length;
        
        if (approvals.length > 0) {
            approvalAlertBadge.style.display = "inline-flex";
            
            approvals.forEach(app => {
                const item = document.createElement("div");
                item.className = "approval-item";
                
                const scoreColor = (app.job.jobScore || 0) >= 85 ? 'var(--color-emerald)' : '#fbbf24';
                const scoreBg = (app.job.jobScore || 0) >= 85 ? 'rgba(16, 185, 129, 0.1)' : 'rgba(251, 191, 36, 0.1)';
                const scoreBorder = (app.job.jobScore || 0) >= 85 ? 'rgba(16, 185, 129, 0.3)' : 'rgba(251, 191, 36, 0.3)';
                const aiAllowedBadge = app.job.aiAllowed && app.job.aiAllowed.status
                    ? `<span class="match-score-badge" style="background: rgba(16, 185, 129, 0.1); border-color: rgba(16, 185, 129, 0.3); color: var(--color-emerald);" title="${escapeHtml(app.job.aiAllowed.reason)}"><i class="fa-solid fa-circle-check"></i> AI OK</span>`
                    : `<span class="match-score-badge" style="background: rgba(239, 68, 68, 0.1); border-color: rgba(239, 68, 68, 0.3); color: var(--color-danger);" title="${escapeHtml(app.job.aiAllowed ? app.job.aiAllowed.reason : '')}"><i class="fa-solid fa-triangle-exclamation"></i> AI Blocked</span>`;

                item.innerHTML = `
                    <div class="approval-item-header">
                        <span class="approval-item-identity">
                            <i class="fa-solid fa-robot text-purple"></i> <strong>${app.agentName}</strong>
                        </span>
                        <div style="display: flex; gap: 4px; align-items: center;">
                            <span class="match-score-badge" style="background: ${scoreBg}; border-color: ${scoreBorder}; color: ${scoreColor}; font-weight: 700;">⚡ ${app.job.jobScore || 0}đ</span>
                            ${aiAllowedBadge}
                        </div>
                    </div>
                    <div class="approval-item-title">${app.job.title}</div>
                    <div class="approval-item-desc">
                        <i class="fa-solid fa-building text-purple"></i> ${app.job.client} &nbsp;|&nbsp; 
                        <i class="fa-solid fa-dollar-sign text-emerald"></i> <strong>$${app.job.budget.toLocaleString()}</strong> &nbsp;|&nbsp; 
                        <i class="fa-solid fa-globe text-cyan"></i> ${app.job.platform}
                    </div>
                    <div class="approval-actions">
                        <button type="button" class="btn-action-reject ${userRole === 'readonly' ? 'btn-disabled-lock' : ''}" data-id="${app.agentId}" ${userRole === 'readonly' ? 'disabled' : ''}>
                            <i class="fa-solid fa-xmark"></i> ${userRole === 'readonly' ? '<i class="fa-solid fa-lock"></i> ' : ''}Từ chối
                        </button>
                        <button type="button" class="btn-action-approve ${userRole === 'readonly' ? 'btn-disabled-lock' : ''}" data-id="${app.agentId}" ${userRole === 'readonly' ? 'disabled' : ''}>
                            <i class="fa-solid fa-check"></i> ${userRole === 'readonly' ? '<i class="fa-solid fa-lock"></i> ' : ''}Phê duyệt
                        </button>
                    </div>
                `;
                approvalCardsContainer.appendChild(item);
            });
        } else {
            approvalAlertBadge.style.display = "none";
            approvalCardsContainer.innerHTML = `
                <div class="approval-card-empty">
                    <i class="fa-solid fa-clipboard-check text-emerald" style="font-size: 20px; margin-bottom: 8px;"></i>
                    <br>Không có đề xuất thầu nào đang chờ phê duyệt.
                </div>`;
        }
    }

    function renderManualPilotBoard() {
        if (!pilotSubmissionsContainer) return;
        pilotSubmissionsContainer.innerHTML = "";
        if (pilotSubmissionCount) {
            pilotSubmissionCount.innerText = pilotSubmissions.length;
        }

        if (!pilotSubmissions || pilotSubmissions.length === 0) {
            pilotSubmissionsContainer.innerHTML = `
                <div class="manual-pilot-empty">
                    <i class="fa-solid fa-inbox text-cyan"></i>
                    <br>Chưa có gói nộp thủ công nào. Duyệt một proposal trong live-readonly để tạo gói pilot.
                </div>`;
            return;
        }

        pilotSubmissions.forEach(submission => {
            const item = document.createElement("div");
            item.className = `manual-pilot-item status-${submission.status}`;
            const statusOptions = PILOT_UI_STATUSES.map(status => `
                <option value="${status}" ${submission.status === status ? "selected" : ""}>${PILOT_STATUS_LABELS[status]}</option>
            `).join("");
            const linkButton = submission.jobLink
                ? `<a class="btn-pilot-open" href="${escapeHtml(submission.jobLink)}" target="_blank" rel="noopener noreferrer" title="Mở job gốc để nộp thủ công"><i class="fa-solid fa-arrow-up-right-from-square"></i> Mở job</a>`
                : `<span class="btn-pilot-open disabled"><i class="fa-solid fa-link-slash"></i> Không link</span>`;
            const readiness = submission.readiness || { level: "review", score: 0, warnings: [] };
            const readinessWarnings = Array.isArray(readiness.warnings) ? readiness.warnings : [];
            const readinessWarningHtml = readinessWarnings.length > 0
                ? `<div class="manual-pilot-warnings">${readinessWarnings.map(warning => `
                    <span><i class="fa-solid fa-triangle-exclamation"></i> ${escapeHtml(warning.message || warning.code)}</span>
                `).join("")}</div>`
                : `<div class="manual-pilot-warnings clear"><span><i class="fa-solid fa-circle-check"></i> Ready for owner review and manual submission.</span></div>`;
            const requiredTerms = Array.isArray(readiness.requiredTerms) && readiness.requiredTerms.length > 0
                ? `<span><i class="fa-solid fa-key text-yellow"></i> ${escapeHtml(readiness.requiredTerms.join(", "))}</span>`
                : "";

            const paymentTrackerHtml = `
                <div class="manual-pilot-payment-tracker" style="margin-top: 10px; padding: 10px; background: rgba(0,0,0,0.15); border-radius: 6px; border: 1px solid rgba(255,255,255,0.05); margin-bottom: 8px;">
                    <div style="font-size: 0.72rem; font-weight: 700; color: #a5b4fc; margin-bottom: 6px; display: flex; align-items: center; gap: 4px;"><i class="fa-solid fa-wallet"></i> Payment Tracker</div>
                    <div class="form-row" style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 6px;">
                        <div class="form-group" style="display: flex; flex-direction: column; gap: 2px;">
                            <label style="font-size: 0.62rem; color: rgba(255,255,255,0.5);">Submitted</label>
                            <input type="date" class="pilot-date-submitted" data-id="${submission.id}" value="${submission.submittedAt ? submission.submittedAt.split('T')[0] : ''}" style="width: 100%; font-size: 0.68rem; padding: 3px; background: rgba(0,0,0,0.3); border: 1px solid rgba(255,255,255,0.1); border-radius: 4px; color: #fff;">
                        </div>
                        <div class="form-group" style="display: flex; flex-direction: column; gap: 2px;">
                            <label style="font-size: 0.62rem; color: rgba(255,255,255,0.5);">Approved</label>
                            <input type="date" class="pilot-date-approved" data-id="${submission.id}" value="${submission.approvedAt ? submission.approvedAt.split('T')[0] : ''}" style="width: 100%; font-size: 0.68rem; padding: 3px; background: rgba(0,0,0,0.3); border: 1px solid rgba(255,255,255,0.1); border-radius: 4px; color: #fff;">
                        </div>
                    </div>
                    <div class="form-row" style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 6px;">
                        <div class="form-group" style="display: flex; flex-direction: column; gap: 2px;">
                            <label style="font-size: 0.62rem; color: rgba(255,255,255,0.5);">Available</label>
                            <input type="date" class="pilot-date-available" data-id="${submission.id}" value="${submission.availableAt ? submission.availableAt.split('T')[0] : ''}" style="width: 100%; font-size: 0.68rem; padding: 3px; background: rgba(0,0,0,0.3); border: 1px solid rgba(255,255,255,0.1); border-radius: 4px; color: #fff;">
                        </div>
                        <div class="form-group" style="display: flex; flex-direction: column; gap: 2px;">
                            <label style="font-size: 0.62rem; color: rgba(255,255,255,0.5);">Withdrawn</label>
                            <input type="date" class="pilot-date-withdrawn" data-id="${submission.id}" value="${submission.withdrawnAt ? submission.withdrawnAt.split('T')[0] : ''}" style="width: 100%; font-size: 0.68rem; padding: 3px; background: rgba(0,0,0,0.3); border: 1px solid rgba(255,255,255,0.1); border-radius: 4px; color: #fff;">
                        </div>
                    </div>
                    <div class="form-group" style="margin-bottom: 6px; display: flex; flex-direction: column; gap: 2px;">
                        <label style="font-size: 0.62rem; color: rgba(255,255,255,0.5);">Payment Note</label>
                        <input type="text" class="pilot-payment-note" data-id="${submission.id}" value="${escapeHtml(submission.paymentNote || '')}" placeholder="Ghi chú đối soát ngân hàng..." style="width: 100%; font-size: 0.68rem; padding: 3px 6px; background: rgba(0,0,0,0.3); border: 1px solid rgba(255,255,255,0.1); border-radius: 4px; color: #fff;">
                    </div>
                    <button type="button" class="btn-action-small pilot-save-payment" data-id="${submission.id}" style="width: 100%; font-size: 0.68rem; padding: 4px; background: rgba(139, 92, 246, 0.2); border: 1px solid rgba(139, 92, 246, 0.4); color: #c084fc; border-radius: 4px; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 4px;">
                        <i class="fa-solid fa-floppy-disk"></i> Lưu thông tin
                    </button>
                </div>
            `;

            item.innerHTML = `
                <div class="manual-pilot-header">
                    <div>
                        <div class="manual-pilot-title">${escapeHtml(submission.jobTitle)}</div>
                        <div class="manual-pilot-meta">
                            <span><i class="fa-solid fa-robot text-purple"></i> ${escapeHtml(submission.agentName)}</span>
                            <span><i class="fa-solid fa-building text-cyan"></i> ${escapeHtml(submission.client)}</span>
                            <span><i class="fa-solid fa-dollar-sign text-emerald"></i> $${Number(submission.budget || 0).toLocaleString()}</span>
                            ${requiredTerms}
                        </div>
                    </div>
                    <span class="manual-pilot-status">${PILOT_STATUS_LABELS[submission.status] || submission.status}</span>
                </div>
                <div class="manual-pilot-readiness readiness-${escapeHtml(readiness.level)}">
                    <span><i class="fa-solid fa-gauge-high"></i> Readiness: ${escapeHtml(readiness.level)} (${Number(readiness.score || 0)}/100)</span>
                </div>
                ${readinessWarningHtml}
                ${paymentTrackerHtml}
                <div class="manual-pilot-actions">
                    <button type="button" class="btn-pilot-copy" data-id="${submission.id}" title="Copy proposal để nộp thủ công">
                        <i class="fa-solid fa-copy"></i> Copy
                    </button>
                    ${linkButton}
                    <button type="button" class="btn-pilot-regenerate-ai" data-id="${submission.id}" title="🪄 AI Regenerate: Sinh lại đề xuất bằng AI">
                        <i class="fa-solid fa-wand-magic-sparkles"></i> AI Re-gen
                    </button>
                    <select class="pilot-status-select" data-id="${submission.id}" title="Cập nhật trạng thái pilot thủ công">
                        <option value="${submission.status}">${PILOT_STATUS_LABELS[submission.status] || submission.status}</option>
                        ${statusOptions}
                    </select>
                </div>
            `;
            pilotSubmissionsContainer.appendChild(item);
        });
    }

    // Draw & Update the SVG chart dynamically based on today's revenue
    function updateSVGChart() {
        const svgPathLine = document.getElementById("chart-line-path");
        const svgPathArea = document.getElementById("chart-area-path");
        
        const maxVal = Math.max(...weeklyRevenue) * 1.15; // padding for top
        const width = 500;
        const height = 150;
        const paddingLeft = 40;
        const paddingRight = 20;
        const chartWidth = width - paddingLeft - paddingRight;
        
        const points = weeklyRevenue.map((val, idx) => {
            const x = paddingLeft + (idx * (chartWidth / 6));
            const y = height - (val / maxVal * (height - 30));
            return {x, y};
        });

        // Generate SVG Path
        let lineD = `M ${points[0].x} ${points[0].y}`;
        for(let i=1; i<points.length; i++) {
            lineD += ` L ${points[i].x} ${points[i].y}`;
        }

        let areaD = `${lineD} L ${points[points.length-1].x} ${height} L ${points[0].x} ${height} Z`;

        // Update DOM attributes
        svgPathLine.setAttribute("d", lineD);
        svgPathArea.setAttribute("d", areaD);
    }

    // ==========================================
    // 2. SIMULATION ENGINE (AUTOPILOT MODULE)
    // ==========================================

    async function runSimulationTick() {
        if (!simulationEngine) return;
        const result = await simulationEngine.tick(simulatedEarnings, jobsWonCount, weeklyRevenue);
        simulatedEarnings = result.totalEarnings;
        jobsWonCount = result.jobsWonCount;
        weeklyRevenue = result.weeklyRevenue;
    }


    // Autopilot Switch Toggle Handler
    autopilotCheckbox.addEventListener("change", async () => {
        autopilotActive = autopilotCheckbox.checked;
        if (simulationEngine) {
            simulationEngine.setAutopilotActive(autopilotActive);
        }

        if (simulationInterval) {
            clearInterval(simulationInterval);
            simulationInterval = null;
        }


        if (autopilotActive) {
            addLogLine("[HỆ THỐNG] KÍCH HOẠT CHẾ ĐỘ AUTOPILOT THÀNH CÔNG. Đội ngũ AI Agent đang đồng loạt trực tuyến!", "earn-msg");
            
            agents.forEach(agent => {
                if (agent.status === "idle") {
                    agent.status = "scanning";
                }
            });
            renderAgentCards();
            await saveState();

            simulationInterval = setInterval(runSimulationTick, 2800);
        } else {
            addLogLine("[HỆ THỐNG] Đã tắt chế độ Autopilot. Các Agent sẽ hoàn thành công việc hiện tại rồi nghỉ ngơi.", "system-msg");
            
            agents.forEach(agent => {
                if (agent.status !== "working" && agent.status !== "awaiting_approval") {
                    agent.status = "idle";
                }
            });
            renderAgentCards();
            await saveState();
        }
    });

    // ==========================================
    // 3. NEW AGENT DEPLOYMENT FORM
    // ==========================================
    formDeployAgent.addEventListener("submit", async (e) => {
        e.preventDefault();

        if (emergencyKillActive) {
            alert("[🚨 EMERGENCY BLOCK] Hệ thống đang kích hoạt khóa khẩn cấp. Không thể bổ nhiệm Agent mới lúc này!");
            return;
        }

        const nameInput = document.getElementById("input-agent-name");
        const roleSelect = document.getElementById("select-agent-role");
        const platformSelect = document.getElementById("select-agent-platform");
        const rateInput = document.getElementById("input-agent-rate");

        const name = nameInput.value.trim();
        const role = roleSelect.value;
        const platform = platformSelect.value;
        const rate = rateInput.value;

        if (!name) return;

        // Generate unique id
        const newId = `agent-${Date.now()}`;
        
        // Create and add new Agent
        const newAgent = new Agent(newId, name, role, platform, rate, 0, Math.floor(Math.random() * 8) + 85);
        
        if (autopilotActive) {
            newAgent.status = "scanning";
        }

        agents.push(newAgent);
        if (simulationEngine) {
            simulationEngine.setAgents(agents);
        }
        
        if (api.isOnline()) {
            await api.addAgent(newAgent);
        }

        await saveState();
        
        txtAgentCount.innerText = agents.length;
        
        addLogLine(`[HỆ THỐNG] Bổ nhiệm AI Agent mới thành công: <strong>${name}</strong> (Lớp chuyên môn: <em>${newAgent.roleLabel}</em>). Đã đăng ký mã định danh định dạng RSA-2048.`, "earn-msg");

        // Clear Form fields
        nameInput.value = "";
        rateInput.value = "25";

        renderAgentCards();
    });

    // ==========================================
    // 3b. AI BIDDING BRAIN SETTINGS HANDLERS
    // ==========================================
    async function loadAISettings() {
        if (!formAiSettings) return;
        try {
            const settings = await api.getAISettings();
            if (settings) {
                selectAiProvider.value = settings.aiProvider || "9router";
                selectAiModel.value = settings.aiModel || "auto";
                inputSystemPrompt.value = settings.customSystemPrompt || "";
            }
        } catch (e) {
            console.error("Failed to load AI settings:", e);
        }
    }

    if (formAiSettings) {
        formAiSettings.addEventListener("submit", async (e) => {
            e.preventDefault();
            if (userRole === 'readonly') {
                addLogLine("[HỆ THỐNG] Lỗi: Quyền Read-Only không thể thay đổi cấu hình AI Bidding Brain.", "system-msg");
                alert("Bạn đang ở chế độ Read-Only, không thể thay đổi cấu hình AI!");
                return;
            }
            
            const settings = {
                aiProvider: selectAiProvider.value,
                aiModel: selectAiModel.value,
                customSystemPrompt: inputSystemPrompt.value
            };
            
            const result = await api.saveAISettings(settings);
            if (result && result.success) {
                addLogLine(`[HỆ THỐNG] Đã cập nhật cấu hình AI Bidding Brain thành công.`, "earn-msg");
                alert("Đã lưu cấu hình AI Bidding Brain!");
            } else {
                addLogLine(`[HỆ THỐNG] Lỗi khi lưu cấu hình AI: ${result && result.message ? result.message : "lỗi không xác định"}`, "system-msg");
                alert("Lỗi: Không thể lưu cấu hình AI!");
            }
        });
    }

    // ==========================================
    // 4. RESET DEMO DATA
    // ==========================================
    btnResetDemo.addEventListener("click", async () => {
        if (userRole !== "owner" && userRole !== "operator") {
            alert("[🚨 ACCESS DENIED] Tài khoản của bạn không có quyền thực hiện Reset dữ liệu hệ thống!");
            return;
        }
        
        if (confirm("Bạn có chắc chắn muốn Reset toàn bộ dữ liệu giả lập về ban đầu không? Trạng thái hiện tại sẽ bị xóa sạch.")) {
            // Clear storage
            localStorage.removeItem(STORAGE_KEY_AGENTS);
            localStorage.removeItem(STORAGE_KEY_STATS);
            localStorage.removeItem(STORAGE_KEY_REVENUE);
            localStorage.removeItem("agentgig_approvals");
            localStorage.removeItem(STORAGE_KEY_PILOT);

            if (autopilotActive) {
                autopilotCheckbox.checked = false;
                autopilotActive = false;
                if (simulationInterval) {
                    clearInterval(simulationInterval);
                    simulationInterval = null;
                }
            }

            // Restore defaults
            agents = INITIAL_AGENTS.map(a => new Agent(a.id, a.name, a.role, a.platform, a.minRate, a.earnings, a.successRate));
            simulatedEarnings = 0.00;
            verifiedRevenue = 0.00;
            bidsSentCount = 0;
            jobsWonCount = 0;
            weeklyRevenue = [0, 0, 0, 0, 0, 0, 0];
            approvals = [];
            pilotSubmissions = [];

            if (simulationEngine) {
                simulationEngine.setAgents(agents);
                simulationEngine.setApprovals(approvals);
                simulationEngine.setAutopilotActive(autopilotActive);
            }


            if (api.isOnline()) {
                await api.saveState({
                    agents,
                    stats: { totalEarnings: simulatedEarnings, simulatedEarnings, verifiedRevenue, bidsSentCount, jobsWonCount },
                    weeklyRevenue,
                    logs: [{
                        message: "[HỆ THỐNG] Đã thực hiện RESET thành công toàn bộ dữ liệu giả lập về cấu hình hạt giống ban đầu.",
                        type: "earn-msg",
                        timestamp: new Date().toISOString()
                    }],
                    approvals: [],
                    pilotSubmissions: [],
                    userRole
                });
            } else {
                await saveState();
            }

            // Reset UI components
            txtAgentCount.innerText = agents.length;
            if (txtGlobalSimulated) txtGlobalSimulated.innerText = `$${simulatedEarnings.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
            if (txtGlobalVerified) txtGlobalVerified.innerText = `$${verifiedRevenue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
            txtJobsWon.innerText = jobsWonCount;
            txtBidsSent.innerText = bidsSentCount;
            
            // Reset filters
            filterRole.value = "all";
            filterStatus.value = "all";

            renderAgentCards();
            renderApprovalsQueue();
            renderManualPilotBoard();
            updateSVGChart();
            updateOptimizationUI();

            addLogLine("[HỆ THỐNG] Đã thực hiện RESET thành công toàn bộ dữ liệu giả lập về cấu hình hạt giống ban đầu.", "earn-msg");
            addLogLine("[HỆ THỐNG] Hệ thống sạch sẽ đã được thiết lập lại thành công.", "system-msg");
        }
    });

    // ==========================================
    // 5. PROPOSAL PREVIEW MODAL EVENT HANDLERS
    // ==========================================
    function openProposalModal(agent) {
        if (!agent || !agent.activeJob) return;
        
        const job = agent.activeJob;
        document.getElementById("modal-job-client").innerText = job.client;
        document.getElementById("modal-job-budget").innerText = `$${job.budget.toLocaleString()}`;
        document.getElementById("modal-job-platform").innerText = job.platform;
        document.getElementById("modal-job-title").innerText = job.title;
        document.getElementById("modal-job-desc").innerText = job.desc;
        
        document.getElementById("modal-match-score").innerText = `Điểm phù hợp: ${agent.matchScore || 95}%`;
        document.getElementById("modal-proposal-text").innerHTML = job.proposal;
        document.getElementById("modal-agent-name").innerHTML = `Được đề xuất bởi: <strong>${agent.name}</strong>`;
        
        const modalJobScore = document.getElementById("modal-job-score");
        const modalAiAllowed = document.getElementById("modal-ai-allowed");
        const modalAiReason = document.getElementById("modal-ai-allowed-reason");
        
        if (modalJobScore) {
            modalJobScore.innerText = `⚡ Score: ${job.jobScore || 0}/100`;
            const scoreColor = (job.jobScore || 0) >= 85 ? 'var(--color-emerald)' : '#fbbf24';
            const scoreBg = (job.jobScore || 0) >= 85 ? 'rgba(16, 185, 129, 0.1)' : 'rgba(251, 191, 36, 0.1)';
            const scoreBorder = (job.jobScore || 0) >= 85 ? 'rgba(16, 185, 129, 0.3)' : 'rgba(251, 191, 36, 0.3)';
            modalJobScore.style.color = scoreColor;
            modalJobScore.style.background = scoreBg;
            modalJobScore.style.borderColor = scoreBorder;
        }
        if (modalAiAllowed) {
            const isAllowed = job.aiAllowed && job.aiAllowed.status;
            modalAiAllowed.innerHTML = isAllowed ? `<i class="fa-solid fa-circle-check"></i> AI Allowed` : `<i class="fa-solid fa-triangle-exclamation"></i> AI Blocked`;
            modalAiAllowed.style.color = isAllowed ? 'var(--color-emerald)' : 'var(--color-danger)';
            modalAiAllowed.style.background = isAllowed ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)';
            modalAiAllowed.style.borderColor = isAllowed ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)';
        }
        if (modalAiReason) {
            modalAiReason.innerText = job.aiAllowed ? `Lý do: ${job.aiAllowed.reason}` : '';
        }

        proposalModal.classList.add("active");
    }

    function closeProposalModal() {
        proposalModal.classList.remove("active");
    }

    // Event delegation on agents container for 'Xem đề xuất' clicks
    agentCardsContainer.addEventListener("click", (e) => {
        const btn = e.target.closest(".btn-view-proposal");
        if (btn) {
            const agentId = btn.getAttribute("data-id");
            const agent = agents.find(a => a.id === agentId);
            if (agent && agent.activeJob) {
                openProposalModal(agent);
            }
        }
    });

    modalCloseBtn.addEventListener("click", closeProposalModal);
    btnModalCloseAction.addEventListener("click", closeProposalModal);
    
    // Close modal when clicking on the blurred background overlay
    proposalModal.addEventListener("click", (e) => {
        if (e.target === proposalModal) {
            closeProposalModal();
        }
    });

    // ==========================================
    // 6. HUMAN APPROVAL QUEUE BUTTON EVENTS (EVENT DELEGATION)
    // ==========================================
    approvalCardsContainer.addEventListener("click", async (e) => {
        const btnApprove = e.target.closest(".btn-action-approve");
        const btnReject = e.target.closest(".btn-action-reject");
        
        if (btnApprove) {
            const agentId = btnApprove.getAttribute("data-id");
            await resolveApproval(agentId, "approve");
        } else if (btnReject) {
            const agentId = btnReject.getAttribute("data-id");
            await resolveApproval(agentId, "reject");
        }
    });

    if (pilotSubmissionsContainer) {
        pilotSubmissionsContainer.addEventListener("click", async (e) => {
            const copyButton = e.target.closest(".btn-pilot-copy");
            const regenButton = e.target.closest(".btn-pilot-regenerate-ai");
            const savePaymentBtn = e.target.closest(".pilot-save-payment");

            if (copyButton) {
                const submission = pilotSubmissions.find(item => item.id === copyButton.getAttribute("data-id"));
                if (!submission) return;
                try {
                    await navigator.clipboard.writeText(submission.proposalText || "");
                    addLogLine(`[MANUAL PILOT] Đã copy proposal cho "${submission.jobTitle}".`, "system-msg");
                } catch (err) {
                    const textarea = document.createElement("textarea");
                    textarea.value = submission.proposalText || "";
                    document.body.appendChild(textarea);
                    textarea.select();
                    document.execCommand("copy");
                    textarea.remove();
                    addLogLine(`[MANUAL PILOT] Đã copy proposal bằng fallback cho "${submission.jobTitle}".`, "system-msg");
                }
            } else if (regenButton) {
                if (userRole === 'readonly') {
                    addLogLine("[HỆ THỐNG] Lỗi: Quyền Read-Only không thể thực hiện sinh lại proposal.", "system-msg");
                    alert("Bạn đang ở chế độ Read-Only, không thể sinh lại proposal!");
                    return;
                }
                const subId = regenButton.getAttribute("data-id");
                const submission = pilotSubmissions.find(item => item.id === subId);
                if (!submission) return;

                // Add loading indicator
                regenButton.classList.add("loading");
                const originalHtml = regenButton.innerHTML;
                regenButton.innerHTML = `<i class="fa-solid fa-wand-magic-sparkles fa-spin"></i> Chờ...`;

                addLogLine(`[MANUAL PILOT] Đang gọi 9Router sinh lại proposal cho "${submission.jobTitle}"...`, "system-msg");

                const result = await api.regeneratePilotSubmissionProposalWithAI(subId);
                
                regenButton.classList.remove("loading");
                regenButton.innerHTML = originalHtml;

                if (result && result.success) {
                    // Update pilotSubmissions list
                    pilotSubmissions = result.pilotSubmissions || pilotSubmissions.map(item => item.id === subId ? result.submission : item);
                    renderManualPilotBoard();
                    addLogLine(`[MANUAL PILOT] Sinh lại proposal thành công bằng AI cho "${submission.jobTitle}".`, "earn-msg");
                    await saveState();
                } else {
                    addLogLine(`[MANUAL PILOT] Lỗi khi sinh lại proposal: ${result && result.message ? result.message : "lỗi kết nối hoặc 9Router offline"}`, "system-msg");
                    alert(`Không thể sinh lại proposal: ${result && result.message ? result.message : "Vui lòng kiểm tra kết nối server hoặc 9Router!"}`);
                }
            } else if (savePaymentBtn) {
                if (userRole === 'readonly') {
                    addLogLine("[HỆ THỐNG] Lỗi: Quyền Read-Only không thể thay đổi thông tin thanh toán.", "system-msg");
                    alert("Bạn đang ở chế độ Read-Only, không thể cập nhật thanh toán!");
                    return;
                }
                const subId = savePaymentBtn.getAttribute("data-id");
                const submission = pilotSubmissions.find(item => item.id === subId);
                if (!submission) return;

                const submittedInput = document.querySelector(`.pilot-date-submitted[data-id="${subId}"]`);
                const approvedInput = document.querySelector(`.pilot-date-approved[data-id="${subId}"]`);
                const availableInput = document.querySelector(`.pilot-date-available[data-id="${subId}"]`);
                const withdrawnInput = document.querySelector(`.pilot-date-withdrawn[data-id="${subId}"]`);
                const paymentNoteInput = document.querySelector(`.pilot-payment-note[data-id="${subId}"]`);
                const statusSelect = document.querySelector(`.pilot-status-select[data-id="${subId}"]`);

                const payload = {
                    status: statusSelect ? statusSelect.value : submission.status,
                    submittedAt: submittedInput && submittedInput.value ? new Date(submittedInput.value).toISOString() : null,
                    approvedAt: approvedInput && approvedInput.value ? new Date(approvedInput.value).toISOString() : null,
                    availableAt: availableInput && availableInput.value ? new Date(availableInput.value).toISOString() : null,
                    withdrawnAt: withdrawnInput && withdrawnInput.value ? new Date(withdrawnInput.value).toISOString() : null,
                    paymentNote: paymentNoteInput ? paymentNoteInput.value : ""
                };

                savePaymentBtn.disabled = true;
                const originalHtml = savePaymentBtn.innerHTML;
                savePaymentBtn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Đang lưu...`;

                const result = await api.updatePilotSubmissionStatus(subId, payload.status, payload);

                savePaymentBtn.disabled = false;
                savePaymentBtn.innerHTML = originalHtml;

                if (result && result.success) {
                    pilotSubmissions = result.pilotSubmissions || pilotSubmissions.map(item => item.id === subId ? result.submission : item);
                    renderManualPilotBoard();
                    addLogLine(`[PAYMENT TRACKER] Cập nhật thông tin thanh toán cho "${submission.jobTitle}" thành công.`, "earn-msg");
                    await saveState();
                } else {
                    addLogLine(`[PAYMENT TRACKER] Lỗi khi cập nhật thanh toán: ${result && result.message ? result.message : "lỗi kết nối"}`, "system-msg");
                    alert("Lỗi: Không thể lưu thông tin thanh toán!");
                }
            }
        });

        pilotSubmissionsContainer.addEventListener("change", async (e) => {
            const statusSelect = e.target.closest(".pilot-status-select");
            if (!statusSelect) return;
            const id = statusSelect.getAttribute("data-id");
            const status = statusSelect.value;
            const response = await api.updatePilotSubmissionStatus(id, status);
            if (response && response.success) {
                pilotSubmissions = response.pilotSubmissions || pilotSubmissions.map(item => item.id === id ? response.submission : item);
                renderManualPilotBoard();
                addLogLine(`[MANUAL PILOT] Đã cập nhật trạng thái gói nộp sang <strong>${PILOT_STATUS_LABELS[status]}</strong>.`, "system-msg");
                await saveState();
            } else {
                addLogLine(`[MANUAL PILOT] Không thể cập nhật trạng thái pilot: ${response && response.message ? response.message : "lỗi không xác định"}`, "system-msg");
                renderManualPilotBoard();
            }
        });
    }

    if (btnExportPilotPack) {
        btnExportPilotPack.addEventListener("click", () => {
            window.open(api.getPilotSubmissionExportUrl(), "_blank", "noopener,noreferrer");
        });
    }

    async function resolveApproval(agentId, action) {
        const agent = agents.find(a => a.id === agentId);
        if (!agent) return;

        // Keep a copy of previous state in case of rate limiting
        const previousApprovals = [...approvals];
        const previousAgentStatus = agent.status;
        const previousAgentJob = agent.activeJob;
        const previousAgentProgress = agent.progress;
        const previousPilotSubmissions = [...pilotSubmissions];

        // Remove from memory
        approvals = approvals.filter(app => app.agentId !== agentId);
        if (simulationEngine) {
            simulationEngine.setApprovals(approvals);
        }
        
        if (action === "approve") {
            if (systemMode === "live-readonly") {
                agent.activeJob = null;
                agent.progress = 0;
                agent.updateStatus("idle");
                addLogLine(`[MANUAL PILOT] Operator đã duyệt proposal của <strong>${agent.name}</strong>. Đã chuẩn bị gói nộp thủ công; hệ thống KHÔNG gửi proposal tự động trong live-readonly.`, "system-msg");
            } else {
                agent.updateStatus("bidding");
                
                // Increment bids count on approve
                const prevBids = bidsSentCount;
                bidsSentCount += 1;
                animateCounter(txtBidsSent, prevBids, bidsSentCount);
                
                addLogLine(`[HỆ THỐNG] Operator ĐÃ PHÊ DUYỆT đề xuất của <strong>${agent.name}</strong>. Chuẩn bị hành động thầu theo chế độ hệ thống.`, "earn-msg");
                addLogLine(`[${agent.name}] Đang xử lý đề xuất thầu: <em>"${agent.activeJob.proposal.substring(0, 90)}..."</em>`, "bid-msg");
            }
        } else {
            agent.activeJob = null;
            agent.progress = 0;
            agent.updateStatus("idle");
            
            addLogLine(`[HỆ THỐNG] Operator TỪ CHỐI đề xuất của <strong>${agent.name}</strong>. Hủy bỏ thầu.`, "system-msg");
        }

        // Call server API action if online
        if (api.isOnline()) {
            const apiRes = await api.submitApprovalAction(agentId, action);
            if (apiRes && apiRes.error429) {
                // Rate limit triggered! Restore state and alert user
                approvals = previousApprovals;
                pilotSubmissions = previousPilotSubmissions;
                if (simulationEngine) {
                    simulationEngine.setApprovals(approvals);
                }
                agent.status = previousAgentStatus;
                agent.activeJob = previousAgentJob;
                agent.progress = previousAgentProgress;
                
                // Revert counter animation if we incremented it
                if (action === "approve") {
                    bidsSentCount -= 1;
                    txtBidsSent.innerText = bidsSentCount;
                }
                
                addLogLine(`[🚨 RATE LIMIT] ${apiRes.message}`, "system-msg");
                alert(`[⚠️ CẢNH BÁO AN TOÀN]\n\n${apiRes.message}`);
                
                renderAgentCards();
                renderApprovalsQueue();
                renderManualPilotBoard();
                updateStatsUI();
                return;
            }
            if (apiRes && apiRes.manualPilot) {
                pilotSubmissions = apiRes.pilotSubmissions || (apiRes.pilotSubmission ? [apiRes.pilotSubmission, ...pilotSubmissions] : pilotSubmissions);
                agents = (apiRes.agents || agents).map(a => {
                    const mapped = new Agent(a.id, a.name, a.role, a.platform, a.minRate, a.earnings, a.successRate);
                    mapped.status = a.status;
                    mapped.jobsCount = a.jobsCount;
                    mapped.progress = a.progress || 0;
                    mapped.activeJob = a.activeJob || null;
                    mapped.matchScore = a.matchScore || null;
                    return mapped;
                });
                if (simulationEngine) {
                    simulationEngine.setAgents(agents);
                }
            }
        }
        
        renderAgentCards();
        renderApprovalsQueue();
        renderManualPilotBoard();
        await saveState();
        updateStatsUI();
        updateOptimizationUI();
    }


    // ==========================================
    // 7. FILTER CHANGE EVENT LISTENERS
    // ==========================================
    filterRole.addEventListener("change", renderAgentCards);
    filterStatus.addEventListener("change", renderAgentCards);

    // ==========================================
    // PHASE 4 - CONNECTORS HEALTH & KILL SWITCH
    // ==========================================
    let emergencyKillActive = false;
    let connectorsInterval = null;

    const btnKillSwitch = document.getElementById("btn-kill-switch");
    const btnEmergencyRelease = document.getElementById("btn-emergency-release");
    const emergencyMask = document.getElementById("emergency-mask");
    const connGlobalStatus = document.getElementById("conn-global-status");

    async function syncConnectorsUI() {
        const connState = await api.getConnectors();
        emergencyKillActive = connState.emergencyKillActive;
        if (simulationEngine) {
            simulationEngine.setEmergencyKillActive(emergencyKillActive);
        }

        
        // Update global status badge
        if (emergencyKillActive) {
            emergencyMask.classList.add("active");
            connGlobalStatus.innerHTML = `<span class="live-dot" style="background-color: #ef4444;"></span> EMERGENCY BLOCK`;
            connGlobalStatus.style.background = "rgba(239, 68, 68, 0.1)";
            connGlobalStatus.style.borderColor = "rgba(239, 68, 68, 0.2)";
            connGlobalStatus.style.color = "#ef4444";
            
            // Turn off autopilot checkbox & disable it
            autopilotCheckbox.checked = false;
            autopilotCheckbox.disabled = true;
            autopilotActive = false;
            if (simulationInterval) {
                clearInterval(simulationInterval);
                simulationInterval = null;
            }
        } else {
            emergencyMask.classList.remove("active");
            autopilotCheckbox.disabled = false;
            
            if (api.isOnline()) {
                connGlobalStatus.innerHTML = `<span class="live-dot" style="background-color: var(--color-emerald);"></span> ONLINE`;
                connGlobalStatus.style.background = "rgba(16, 185, 129, 0.1)";
                connGlobalStatus.style.borderColor = "rgba(16, 185, 129, 0.2)";
                connGlobalStatus.style.color = "var(--color-emerald)";
            } else {
                connGlobalStatus.innerHTML = `<span class="live-dot" style="background-color: var(--color-amber);"></span> OFFLINE (LOCAL)`;
                connGlobalStatus.style.background = "rgba(245, 158, 11, 0.1)";
                connGlobalStatus.style.borderColor = "rgba(245, 158, 11, 0.2)";
                connGlobalStatus.style.color = "var(--color-amber)";
            }
        }

        // Update each connector in UI
        connState.connectors.forEach(c => {
            const dotEl = document.getElementById(`dot-${c.id}`);
            const pingEl = document.getElementById(`ping-${c.id}`);
            
            if (dotEl) {
                if (c.status === 'active') {
                    dotEl.className = "connector-status-dot active";
                } else {
                    dotEl.className = "connector-status-dot offline";
                }
            }

            if (pingEl) {
                if (c.status === 'offline') {
                    pingEl.innerText = "N/A";
                    pingEl.style.color = "#ef4444";
                } else {
                    // Generate organic fluctuations in ping time
                    let fluctuation = 0;
                    if (c.id === 'upwork') fluctuation = Math.floor(Math.random() * 30) + 20; // 20-50ms
                    else if (c.id === 'ugig') fluctuation = Math.floor(Math.random() * 15) + 15; // 15-30ms
                    else if (c.id === 'vlance') fluctuation = Math.floor(Math.random() * 30) + 30; // 30-60ms
                    
                    pingEl.innerText = `${fluctuation}ms`;
                    pingEl.style.color = ""; // default
                }
            }
            
            // Optionally update bids count on DOM if we want it live
            const bidsEl = document.getElementById(`bids-${c.id}`);
            if (bidsEl) {
                bidsEl.innerText = c.bidsCount || "0";
            }
        });
    }

    async function triggerEmergencyKill() {
        if (userRole === "readonly") {
            alert("[🚨 ACCESS DENIED] Tài khoản chỉ đọc không có quyền kích hoạt khóa khẩn cấp!");
            return;
        }

        addLogLine("[🚨 URGENT] PHÁT HIỆN LỆNH KHÓA KHẨN CẤP! Đang ngắt kết nối với tất cả các sàn và thu hồi thầu...", "system-msg");
        
        // 1. Send kill state to API Client
        const res = await api.toggleKillSwitch(true);
        if (res) {
            // Force state update
            agents = res.agents.map(a => {
                const agent = new Agent(a.id, a.name, a.role, a.platform, a.minRate, a.earnings, a.successRate);
                agent.status = a.status;
                agent.jobsCount = a.jobsCount;
                agent.progress = a.progress || 0;
                agent.activeJob = a.activeJob || null;
                agent.matchScore = a.matchScore || null;
                return agent;
            });
            approvals = res.approvals || [];
        } else {
            // Local fallback manual triggers
            agents.forEach(a => {
                a.status = 'idle';
                a.activeJob = null;
                a.progress = 0;
            });
            approvals = [];
        }

        if (simulationEngine) {
            simulationEngine.setAgents(agents);
            simulationEngine.setApprovals(approvals);
            simulationEngine.setEmergencyKillActive(true);
        }

        renderAgentCards();
        renderApprovalsQueue();
        updateStatsUI();
        await syncConnectorsUI();
    }

    async function releaseEmergencyKill() {
        if (userRole === "readonly" || userRole === "reviewer") {
            alert("[🚨 ACCESS DENIED] Quyền hạn tài khoản không được phép giải phóng khóa khẩn cấp!");
            return;
        }

        addLogLine("[HỆ THỐNG] Đang giải phóng Khóa khẩn cấp. Khởi tạo lại cổng kết nối an toàn...", "earn-msg");
        
        const res = await api.toggleKillSwitch(false);
        if (res) {
            // Force state update
            agents = res.agents.map(a => {
                const agent = new Agent(a.id, a.name, a.role, a.platform, a.minRate, a.earnings, a.successRate);
                agent.status = a.status;
                agent.jobsCount = a.jobsCount;
                agent.progress = a.progress || 0;
                agent.activeJob = a.activeJob || null;
                agent.matchScore = a.matchScore || null;
                return agent;
            });
        }

        if (simulationEngine) {
            simulationEngine.setAgents(agents);
            simulationEngine.setEmergencyKillActive(false);
        }
        
        renderAgentCards();
        await syncConnectorsUI();
    }


    // ==========================================
    // PHASE 5 - MARKETING & FANPAGE AUTOMATION
    // ==========================================
    let marketingStats = {
        facebookBuilt: false,
        facebookFollowers: 0,
        linkedinBuilt: false,
        linkedinFollowers: 0
    };
    let socialPosts = [];

    const btnWizardFanpage = document.getElementById("btn-wizard-fanpage");
    const statusFb = document.getElementById("status-fb");
    const followersFb = document.getElementById("followers-fb");
    const statusLi = document.getElementById("status-li");
    const followersLi = document.getElementById("followers-li");
    const marketingFeedContainer = document.getElementById("marketing-feed-container");

    async function loadMarketingState() {
        const data = await api.getMarketingData();
        if (data) {
            marketingStats = data.marketingStats;
            socialPosts = data.socialPosts || [];
        }
        renderMarketingUI();
    }

    function renderMarketingUI() {
        // Update Facebook Card
        if (marketingStats.facebookBuilt) {
            statusFb.className = "page-status status-active";
            statusFb.innerHTML = `<i class="fa-solid fa-circle-check"></i> Đang chạy (Active)`;
            followersFb.innerText = marketingStats.facebookFollowers.toLocaleString();
        } else {
            statusFb.className = "page-status status-unbuilt";
            statusFb.innerHTML = `<i class="fa-solid fa-circle-minus"></i> Chưa khởi tạo`;
            followersFb.innerText = "0";
        }

        // Update LinkedIn Card
        if (marketingStats.linkedinBuilt) {
            statusLi.className = "page-status status-active";
            statusLi.innerHTML = `<i class="fa-solid fa-circle-check"></i> Đang chạy (Active)`;
            followersLi.innerText = marketingStats.linkedinFollowers.toLocaleString();
        } else {
            statusLi.className = "page-status status-unbuilt";
            statusLi.innerHTML = `<i class="fa-solid fa-circle-minus"></i> Chưa khởi tạo`;
            followersLi.innerText = "0";
        }

        // Render Posts Feed
        marketingFeedContainer.innerHTML = "";
        if (socialPosts.length > 0) {
            socialPosts.forEach(post => {
                const postEl = document.createElement("div");
                postEl.className = "mock-social-post";
                
                const isFb = post.platform === "facebook";
                const platformLabel = isFb ? "Facebook" : "LinkedIn";
                const platformClass = isFb ? "tag-fb" : "tag-li";
                const iconClass = isFb ? "fa-brands fa-facebook" : "fa-brands fa-linkedin-in";
                const authorAvatar = isFb ? "FB" : "IN";
                
                const timeStr = new Date(post.timestamp).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) + " " + new Date(post.timestamp).toLocaleDateString('vi-VN', { day: 'numeric', month: 'numeric' });
                
                postEl.innerHTML = `
                    <div class="post-header">
                        <div class="post-author-info">
                            <div class="post-avatar-mock">${authorAvatar}</div>
                            <div class="post-author-meta">
                                <span class="author-name">${post.authorName}</span>
                                <span class="post-time-meta"><i class="${iconClass}"></i> ${timeStr}</span>
                            </div>
                        </div>
                        <span class="post-platform-tag ${platformClass}">${platformLabel}</span>
                    </div>
                    <div class="post-content">${post.content}</div>
                    <div class="post-visual-box">
                        <div class="visual-title-col">
                            <span class="visual-subtitle">${post.authorRole}</span>
                            <span class="visual-main-title">${post.visualTitle}</span>
                            <div class="visual-meta-row">
                                <span><i class="fa-solid fa-circle-check text-emerald"></i> Bàn giao xong</span>
                                <span><i class="fa-solid fa-star text-amber"></i> 5.0 Rating</span>
                            </div>
                        </div>
                        <div class="visual-value-col">
                            <span class="visual-cash">${post.visualValue}</span>
                            <span class="visual-stars">
                                <i class="fa-solid fa-star"></i>
                                <i class="fa-solid fa-star"></i>
                                <i class="fa-solid fa-star"></i>
                                <i class="fa-solid fa-star"></i>
                                <i class="fa-solid fa-star"></i>
                            </span>
                        </div>
                    </div>
                    <div class="post-action-bar">
                        <button type="button" class="post-action-btn btn-like" onclick="this.classList.toggle('btn-like-active')">
                            <i class="fa-solid fa-thumbs-up"></i> Thích
                        </button>
                        <button type="button" class="post-action-btn">
                            <i class="fa-solid fa-comment"></i> Bình luận
                        </button>
                        <button type="button" class="post-action-btn">
                            <i class="fa-solid fa-share"></i> Chia sẻ
                        </button>
                    </div>
                `;
                marketingFeedContainer.appendChild(postEl);
            });
        } else {
            marketingFeedContainer.innerHTML = `
                <div class="marketing-feed-empty" id="marketing-feed-empty">
                    <i class="fa-solid fa-rss text-purple" style="font-size: 20px; margin-bottom: 8px;"></i>
                    <br>Chưa có chiến dịch tiếp thị hoặc dự án nào được PR.
                </div>`;
        }
    }

    async function triggerFanpageBuilder() {
        if (marketingStats.facebookBuilt && marketingStats.linkedinBuilt) {
            alert("[💡 THÔNG BÁO] Các Fanpage AI của AgentGig đều đã được thiết lập và đang hoạt động tốt!");
            return;
        }

        addLogLine("[MARKETING] Kích hoạt Trình thuật sĩ AI tự động khởi dựng Fanpage mạng xã hội...", "system-msg");
        
        // Disable button during wizard
        btnWizardFanpage.disabled = true;
        btnWizardFanpage.innerHTML = `<i class="fa-solid fa-spinner animate-spin"></i> Đang dựng...`;

        // Step 1: Facebook Fanpage
        statusFb.className = "page-status status-building";
        statusFb.innerHTML = `<i class="fa-solid fa-circle-notch animate-spin"></i> Đang cấu hình FB...`;
        await new Promise(r => setTimeout(r, 1200));
        
        // Step 2: LinkedIn Page
        statusLi.className = "page-status status-building";
        statusLi.innerHTML = `<i class="fa-solid fa-circle-notch animate-spin"></i> Đang thiết lập LinkedIn...`;
        await new Promise(r => setTimeout(r, 1200));

        // Submit call to build
        const res = await api.buildMarketingProfile();
        if (res) {
            marketingStats = res.marketingStats;
        } else {
            // Local fallback
            marketingStats.facebookBuilt = true;
            marketingStats.facebookFollowers = 2450;
            marketingStats.linkedinBuilt = true;
            marketingStats.linkedinFollowers = 1840;
        }

        btnWizardFanpage.disabled = false;
        btnWizardFanpage.innerHTML = `<i class="fa-solid fa-wand-magic-sparkles"></i> Tạo Fanpage AI`;

        addLogLine("[MARKETING] Fanpage Facebook & LinkedIn đã được xây dựng và xác thực ĐÃ XÁC MINH thương hiệu!", "earn-msg");
        renderMarketingUI();
    }

    async function generateSocialCampaignForProject(agent, job) {
        // If fanpages aren't built, build them automatically in the background
        if (!marketingStats.facebookBuilt || !marketingStats.linkedinBuilt) {
            marketingStats.facebookBuilt = true;
            marketingStats.facebookFollowers = 2450;
            marketingStats.linkedinBuilt = true;
            marketingStats.linkedinFollowers = 1840;
            
            // If offline, save in localStorage too
            if (!api.isOnline()) {
                localStorage.setItem("fb_built", "true");
                localStorage.setItem("fb_followers", "2450");
                localStorage.setItem("li_built", "true");
                localStorage.setItem("li_followers", "1840");
            }
        }

        // Generate tailored post copy using the modular marketing engine
        const postPayload = generateMarketingCopy(agent, job);
        
        addLogLine(`[MARKETING] AI Marketer đã tự động viết bài tiếp thị dự án "${job.title}" và xuất bản lên Fanpage.`, "earn-msg");

        const res = await api.publishSocialPost(postPayload);

        if (res) {
            socialPosts = res.socialPosts || [];
            marketingStats = res.marketingStats;
        } else {
            // Local fallback
            const fallbackPost = {
                id: `post-${Date.now()}`,
                ...postPayload,
                timestamp: new Date().toISOString()
            };
            socialPosts.unshift(fallbackPost);
            if (socialPosts.length > 30) socialPosts.pop();
            localStorage.setItem("marketing_posts", JSON.stringify(socialPosts));
            
            // Increase followers
            if (postPayload.platform === "facebook") {
                marketingStats.facebookFollowers += 24;
                localStorage.setItem("fb_followers", marketingStats.facebookFollowers.toString());
            } else {
                marketingStats.linkedinFollowers += 32;
                localStorage.setItem("li_followers", marketingStats.linkedinFollowers.toString());
            }
        }

        renderMarketingUI();
        updateOptimizationUI();
    }


    // Attach Event Handlers for Kill Switch & Fanpage Wizard
    if (btnKillSwitch) {
        btnKillSwitch.addEventListener("click", triggerEmergencyKill);
    }
    if (btnEmergencyRelease) {
        btnEmergencyRelease.addEventListener("click", releaseEmergencyKill);
    }
    if (btnWizardFanpage) {
        btnWizardFanpage.addEventListener("click", () => {
            if (userRole !== "owner" && userRole !== "operator") {
                alert("[🚨 ACCESS DENIED] Quyền hạn tài khoản của bạn không được phép khởi tạo Fanpage!");
                return;
            }
            triggerFanpageBuilder();
        });
    }
    
    // User Role Selection Event Listener
    if (userRoleSelect) {
        userRoleSelect.addEventListener("change", async () => {
            userRole = userRoleSelect.value;
            addLogLine(`[HỆ THỐNG] Đã chuyển đổi quyền hạn người dùng sang: <strong>${userRole.toUpperCase()}</strong>`, "system-msg");
            applyRolePrivileges();
            await saveState();
        });
    }

    // ==========================================
    // PHASE 7 - LIVE SCANNER WIDGET (MÁY QUÉT TRỰC TIẾP)
    // ==========================================

    /**
     * Cập nhật giao diện widget scanner dựa trên dữ liệu trạng thái.
     * Được gọi bởi cả pollScannerStatus (tự động) và triggerManualScan (thủ công).
     */
    function updateScannerUI(data) {
        if (!scannerWidget || !data) return;

        // Cập nhật trạng thái widget (CSS class để điều khiển animation)
        scannerWidget.classList.remove("scanner-active", "scanner-error", "scanner-scanning");

        const status = data.status || "idle";
        if (status === "active" || status === "scanning") {
            scannerWidget.classList.add("scanner-active");
            scannerStatusText.textContent = "Đang quét";
        } else if (status === "error") {
            scannerWidget.classList.add("scanner-error");
            scannerStatusText.textContent = "Lỗi";
        } else if (status === "paused") {
            scannerStatusText.textContent = "Tạm dừng";
        } else {
            scannerStatusText.textContent = "Chờ lệnh";
        }

        // Cập nhật timestamp lần quét cuối
        if (data.lastScanAt) {
            const d = new Date(data.lastScanAt);
            scannerLastScan.textContent = d.toLocaleTimeString('vi-VN', { hour12: false });
        }

        // Cập nhật tổng job tìm thấy
        if (typeof data.totalJobsFound === "number") {
            scannerJobsFound.textContent = data.totalJobsFound.toLocaleString();
        }

        // Render mini feed (tối đa 3 jobs gần nhất)
        renderScannerFeed(data.recentJobs || []);
    }

    /**
     * Render danh sách 3 job gần nhất vào mini feed.
     * Mỗi item hiển thị: tiêu đề, nền tảng, ngân sách.
     */
    function renderScannerFeed(jobs) {
        if (!scannerFeedList) return;
        scannerFeedList.innerHTML = "";

        if (!jobs || jobs.length === 0) {
            scannerFeedList.innerHTML = `
                <div class="scanner-feed-empty">
                    <i class="fa-solid fa-satellite-dish text-emerald" style="font-size: 16px; margin-bottom: 6px;"></i>
                    <br>Chưa có job nào được phát hiện. Nhấn "Quét Ngay" để bắt đầu.
                </div>`;
            return;
        }

        // Chỉ lấy tối đa 3 job gần nhất
        const displayJobs = jobs.slice(0, 3);
        displayJobs.forEach(job => {
            const item = document.createElement("div");
            item.className = "scanner-feed-item";

            // Chọn icon phù hợp cho nền tảng
            let platformIcon = "fa-solid fa-globe";
            if (job.platform === "Upwork") platformIcon = "fa-brands fa-upwork";
            else if (job.platform === "ugig.net") platformIcon = "fa-solid fa-robot";
            else if (job.platform === "vLance") platformIcon = "fa-solid fa-globe";

            item.innerHTML = `
                <span class="scanner-feed-item-title" title="${job.title}">${job.title}</span>
                <div class="scanner-feed-item-meta">
                    <span class="feed-platform"><i class="${platformIcon}"></i> ${job.platform}</span>
                    <span class="feed-budget"><i class="fa-solid fa-dollar-sign"></i> $${(job.budget || 0).toLocaleString()}</span>
                </div>
            `;
            scannerFeedList.appendChild(item);
        });
    }

    /**
     * Hàm polling: gọi API lấy trạng thái scanner mỗi 10 giây.
     * Cập nhật widget tự động mà không cần người dùng thao tác.
     */
    async function pollScannerStatus() {
        try {
            const data = await api.getScannerStatus();
            updateScannerUI(data);
        } catch (e) {
            console.error("[Scanner] Lỗi khi polling trạng thái scanner:", e);
            if (scannerWidget) {
                scannerWidget.classList.remove("scanner-active", "scanner-scanning");
                scannerWidget.classList.add("scanner-error");
                scannerStatusText.textContent = "Lỗi kết nối";
            }
        }
    }

    /**
     * Đồng bộ hóa trạng thái ứng dụng từ Backend Server (Chế độ Trực tuyến).
     * Chỉ cập nhật giao diện khi có thay đổi thực tế nhằm tránh nháy màn hình.
     */
    async function pollState() {
        if (!api.isOnline()) return;
        try {
            const state = await api.getState();
            if (state) {
                let changed = false;

                // 1. Đồng bộ các chỉ số thống kê
                if (state.stats.totalEarnings !== simulatedEarnings || 
                    state.stats.verifiedRevenue !== verifiedRevenue ||
                    state.stats.bidsSentCount !== bidsSentCount || 
                    state.stats.jobsWonCount !== jobsWonCount) {
                    simulatedEarnings = state.stats.simulatedEarnings !== undefined ? state.stats.simulatedEarnings : state.stats.totalEarnings;
                    verifiedRevenue = state.stats.verifiedRevenue || 0;
                    bidsSentCount = state.stats.bidsSentCount;
                    jobsWonCount = state.stats.jobsWonCount;
                    updateStatsUI();
                    updateSVGChart();
                    await loadRevenueLedger();
                    changed = true;
                }

                // 2. Đồng bộ hàng đợi phê duyệt (approvals)
                const stateApprovalsStr = JSON.stringify(state.approvals || []);
                const localApprovalsStr = JSON.stringify(approvals);
                if (stateApprovalsStr !== localApprovalsStr) {
                    approvals = state.approvals || [];
                    renderApprovalsQueue();
                    if (simulationEngine) {
                        simulationEngine.setApprovals(approvals);
                    }
                    changed = true;
                }

                const statePilotStr = JSON.stringify(state.pilotSubmissions || []);
                const localPilotStr = JSON.stringify(pilotSubmissions);
                if (statePilotStr !== localPilotStr) {
                    pilotSubmissions = state.pilotSubmissions || [];
                    renderManualPilotBoard();
                    changed = true;
                }

                // 3. Đồng bộ trạng thái AI Agents
                let agentsChanged = false;
                if (state.agents.length !== agents.length) {
                    agentsChanged = true;
                } else {
                    for (let i = 0; i < agents.length; i++) {
                        const localA = agents[i];
                        const serverA = state.agents.find(sa => sa.id === localA.id);
                        if (!serverA || 
                            serverA.status !== localA.status || 
                            serverA.progress !== localA.progress || 
                            serverA.earnings !== localA.earnings ||
                            JSON.stringify(serverA.activeJob) !== JSON.stringify(localA.activeJob)) {
                            agentsChanged = true;
                            break;
                        }
                    }
                }

                if (agentsChanged) {
                    agents = state.agents.map(a => {
                        const agent = new Agent(a.id, a.name, a.role, a.platform, a.minRate, a.earnings, a.successRate);
                        agent.status = a.status;
                        agent.jobsCount = a.jobsCount;
                        agent.progress = a.progress || 0;
                        agent.activeJob = a.activeJob || null;
                        agent.matchScore = a.matchScore || null;
                        return agent;
                    });
                    renderAgentCards();
                    if (simulationEngine) {
                        simulationEngine.setAgents(agents);
                    }
                    changed = true;
                }

                // 4. Đồng bộ Nhật ký sự kiện (Logs)
                const lastLocalLog = logTerminalFeed.lastElementChild ? logTerminalFeed.lastElementChild.innerHTML : "";
                const serverLogs = state.logs || [];
                const lastServerLog = serverLogs.length > 0 ? serverLogs[serverLogs.length - 1].message : "";
                
                if (serverLogs.length > 0 && !lastLocalLog.includes(lastServerLog)) {
                    logTerminalFeed.innerHTML = "";
                    serverLogs.forEach(l => {
                        const logLine = document.createElement("div");
                        logLine.className = `log-line ${l.type}`;
                        logLine.innerHTML = `<span style="color: rgba(255,255,255,0.25)">[${new Date(l.timestamp).toLocaleTimeString('vi-VN', { hour12: false })}]</span> ${l.message}`;
                        logTerminalFeed.appendChild(logLine);
                    });
                    logTerminalFeed.scrollTop = logTerminalFeed.scrollHeight;
                    changed = true;
                }

                if (changed) {
                    updateOptimizationUI();
                }
            }
        } catch (e) {
            console.error("[SyncState] Lỗi đồng bộ trạng thái từ server:", e);
        }
    }

    /**
     * Kích hoạt quét thủ công khi người dùng nhấn nút "Quét Ngay".
     * Hiển thị animation scanning trong quá trình chờ kết quả.
     */
    async function triggerManualScan() {
        if (scannerIsTriggering) return;
        if (emergencyKillActive) {
            alert("[🚨 EMERGENCY BLOCK] Hệ thống đang kích hoạt khóa khẩn cấp. Không thể quét lúc này!");
            return;
        }

        scannerIsTriggering = true;

        // Bật animation scanning
        btnScanNow.classList.add("scanning");
        btnScanNow.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Đang quét...`;
        scannerWidget.classList.add("scanner-active", "scanner-scanning");
        scannerStatusText.textContent = "Đang quét";

        addLogLine("[SCANNER] Kích hoạt quét thủ công trên tất cả nền tảng kết nối...", "scan-msg");

        try {
            const result = await api.triggerScan();

            if (result && result.success) {
                updateScannerUI(result);
                const count = result.newJobsCount || 0;
                addLogLine(`[SCANNER] Quét hoàn tất! Phát hiện <strong>${count}</strong> job mới trên các nền tảng.`, "earn-msg");
            } else {
                addLogLine("[SCANNER] Quét hoàn tất nhưng không tìm thấy job mới.", "system-msg");
            }
        } catch (e) {
            console.error("[Scanner] Lỗi khi kích hoạt quét thủ công:", e);
            addLogLine("[SCANNER] Lỗi khi kích hoạt quét. Vui lòng thử lại sau.", "system-msg");
            scannerWidget.classList.add("scanner-error");
            scannerStatusText.textContent = "Lỗi";
        } finally {
            // Tắt animation scanning sau 1.5s delay cho hiệu ứng đẹp
            setTimeout(() => {
                btnScanNow.classList.remove("scanning");
                btnScanNow.innerHTML = `<i class="fa-solid fa-bolt"></i> Quét Ngay`;
                scannerWidget.classList.remove("scanner-scanning");
                scannerIsTriggering = false;
            }, 1500);
        }
    }

    // Gắn sự kiện cho nút Quét Ngay
    if (btnScanNow) {
        btnScanNow.addEventListener("click", triggerManualScan);
    }

    // ==========================================
    // PHASE 10 - REVENUE PROOF LEDGER INTERACTION
    // ==========================================
    const btnAddProof = document.getElementById("btn-add-proof");
    const formAddProof = document.getElementById("form-add-proof");
    const btnCancelProof = document.getElementById("btn-cancel-proof");
    const revenueProofList = document.getElementById("revenue-proof-list");

    if (btnAddProof) {
        btnAddProof.addEventListener("click", () => {
            if (userRole === "readonly") {
                alert("[🚨 ACCESS DENIED] Quyền hạn tài khoản của bạn không được phép thêm minh chứng!");
                return;
            }
            formAddProof.style.display = "block";
        });
    }

    if (btnCancelProof) {
        btnCancelProof.addEventListener("click", () => {
            formAddProof.style.display = "none";
            formAddProof.reset();
        });
    }

    if (formAddProof) {
        formAddProof.addEventListener("submit", async (e) => {
            e.preventDefault();

            if (userRole === "readonly") {
                alert("[🚨 ACCESS DENIED] Quyền hạn tài khoản của bạn không được phép thêm minh chứng!");
                return;
            }

            const platform = document.getElementById("input-proof-platform").value;
            const jobRef = document.getElementById("input-proof-client").value.trim();
            const amount = parseFloat(document.getElementById("input-proof-amount").value);
            const currency = document.getElementById("input-proof-currency").value;
            const proofType = document.getElementById("input-proof-type").value;
            const status = document.getElementById("input-proof-status").value;

            if (!jobRef || isNaN(amount)) return;

            const entry = {
                platform,
                jobRef,
                amount,
                currency,
                proofType,
                status,
                proofTimestamp: new Date().toISOString()
            };

            const res = await api.addRevenueProof(entry);
            if (res && res.success) {
                verifiedRevenue = res.stats.verifiedRevenue;
                simulatedEarnings = res.stats.simulatedEarnings !== undefined ? res.stats.simulatedEarnings : res.stats.totalEarnings;
                updateStatsUI();
                await loadRevenueLedger();
                formAddProof.style.display = "none";
                formAddProof.reset();
                addLogLine(`[HỆ THỐNG] Đã lưu minh chứng doanh thu mới: +$${amount} ${currency} trên ${platform}.`, "earn-msg");
            } else {
                alert("Lỗi khi lưu minh chứng doanh thu. Vui lòng kiểm tra lại thông tin!");
            }
        });
    }

    async function loadRevenueLedger() {
        if (!revenueProofList) return;
        const ledger = await api.getRevenueLedger();
        
        revenueProofList.innerHTML = "";
        if (!ledger || ledger.length === 0) {
            revenueProofList.innerHTML = `<div style="text-align: center; color: rgba(255,255,255,0.3); font-size: 0.85rem; padding: 15px 0;">Không có minh chứng doanh thu nào.</div>`;
            return;
        }

        const sorted = [...ledger].sort((a,b) => new Date(b.proofTimestamp) - new Date(a.proofTimestamp));
        
        sorted.forEach(entry => {
            const item = document.createElement("div");
            item.className = "revenue-proof-item";
            item.style.cssText = "display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: rgba(255,255,255,0.03); border-radius: 6px; border: 1px solid rgba(255,255,255,0.05); font-size: 0.85rem;";
            
            let statusBadge = "";
            if (entry.status === "verified") {
                statusBadge = `<span class="badge-proof verified" style="color: #10b981; background: rgba(16,185,129,0.1); border: 1px solid rgba(16,185,129,0.2); padding: 2px 6px; border-radius: 4px; font-size: 0.75rem;"><i class="fa-solid fa-check"></i> Verified</span>`;
            } else if (entry.status === "pending") {
                statusBadge = `<span class="badge-proof pending" style="color: #f59e0b; background: rgba(245,158,11,0.1); border: 1px solid rgba(245,158,11,0.2); padding: 2px 6px; border-radius: 4px; font-size: 0.75rem;"><i class="fa-solid fa-clock"></i> Pending</span>`;
            } else {
                statusBadge = `<span class="badge-proof simulated" style="color: #a5b4fc; background: rgba(165,180,252,0.1); border: 1px solid rgba(165,180,252,0.2); padding: 2px 6px; border-radius: 4px; font-size: 0.75rem;"><i class="fa-solid fa-flask"></i> Simulated</span>`;
            }

            const formattedAmount = `${entry.currency === "USD" ? "$" : ""}${entry.amount.toLocaleString()}${entry.currency === "VND" ? "đ" : ""}`;
            const time = new Date(entry.proofTimestamp).toLocaleDateString('vi-VN', { day: 'numeric', month: 'numeric' });

            item.innerHTML = `
                <div style="display: flex; flex-direction: column; gap: 2px;">
                    <div style="font-weight: 600; color: #fff;">${formattedAmount} <span style="font-weight: 400; color: rgba(255,255,255,0.5);">(${entry.platform})</span></div>
                    <div style="font-size: 0.75rem; color: rgba(255,255,255,0.4);">Job/Client: ${entry.jobRef} | Loại: ${entry.proofType} | ${time}</div>
                </div>
                <div>${statusBadge}</div>
            `;
            revenueProofList.appendChild(item);
        });
    }

    // ==========================================
    // 8. INITIALIZE APP STATE (DUAL-MODE)
    // ==========================================
    await loadState();
    await loadAISettings();
    await loadMarketingState();
    await loadRevenueLedger();
    await syncConnectorsUI();
    connectorsInterval = setInterval(syncConnectorsUI, 3500);

    // Khởi tạo Scanner Widget - polling trạng thái ngay lập tức và mỗi 10 giây
    await pollScannerStatus();
    scannerPollInterval = setInterval(pollScannerStatus, 10000);
    
    // Start state polling when online to synchronize background scheduler scans
    if (api.isOnline()) {
        statePollInterval = setInterval(pollState, 3000);
    }
    
    // Auto-trigger autopilot on load if checkbox is checked
    if (autopilotCheckbox.checked) {
        autopilotActive = true;
        agents.forEach(agent => {
            if (agent.status === "idle") {
                agent.status = "scanning";
            }
        });
        renderAgentCards();
        saveState();
        
        addLogLine("[HỆ THỐNG] TỰ ĐỘNG KÍCH HOẠT CHẾ ĐỘ AUTOPILOT. Đội ngũ AI Agent đang đồng loạt trực tuyến!", "earn-msg");
        simulationInterval = setInterval(runSimulationTick, 2800);
    }
});
