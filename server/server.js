require('dotenv').config();

const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const UpworkConnector = require('./connectors/upwork-connector');
const UgigConnector = require('./connectors/ugig-connector');
const scheduler = require('./scheduler');
const { generateProposalAI } = require('./scrapers/proposal-generator');

const upworkConnector = new UpworkConnector();
const ugigConnector = new UgigConnector();

const connectorsRegistry = {
    upwork: upworkConnector,
    ugig: ugigConnector
};

const LIVE_ACTION_CONFIRM_VALUE = "APPROVED_LIVE_ACTION_2026";

function getLiveActionArmState() {
    const systemMode = process.env.SYSTEM_MODE || "simulation";
    const ownerConfirmed = process.env.LIVE_ACTION_OWNER_CONFIRM === LIVE_ACTION_CONFIRM_VALUE;
    const armed = systemMode === "live-action" && ownerConfirmed;

    return {
        systemMode,
        armed,
        ownerConfirmed,
        requiredConfirmation: LIVE_ACTION_CONFIRM_VALUE,
        reason: armed
            ? "live-action armed by explicit owner confirmation"
            : "live-action requires SYSTEM_MODE=live-action and LIVE_ACTION_OWNER_CONFIRM"
    };
}

function configureConnectorModes(registry = connectorsRegistry) {
    const liveAction = getLiveActionArmState();
    Object.values(registry).forEach(connector => {
        if (!connector || connector.mode === "disabled") return;
        connector.mode = liveAction.armed ? "live-action" : "live-readonly";
    });
    return liveAction;
}

configureConnectorModes();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());


const DB_PATH = path.join(__dirname, 'db.json');

const MAX_APPROVALS = 10;
const PILOT_STATUSES = new Set([
    "ready_to_submit",
    "submitted_manually",
    "client_replied",
    "won",
    "lost",
    "paid_pending_proof",
    "verified_paid"
]);

function normalizeJobTitle(title) {
    return String(title || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function isDuplicateApproval(approvals, job) {
    const jobId = job && job.id;
    const jobTitle = normalizeJobTitle(job && job.title);
    return approvals.some(app => {
        const existingJob = app.job || {};
        return (jobId && existingJob.id === jobId) || (jobTitle && normalizeJobTitle(existingJob.title) === jobTitle);
    });
}

const REVENUE_STATUSES = new Set(["simulated", "pending", "verified"]);
const REVENUE_PROOF_TYPES = new Set(["screenshot", "invoice", "bank_statement", "platform_payout", "client_receipt", "other"]);

function isBlank(value) {
    return value === undefined || value === null || String(value).trim() === "";
}

function parseRevenueAmount(value) {
    if (value === undefined || value === null || value === "") return NaN;
    const amount = Number(value);
    return Number.isFinite(amount) ? amount : NaN;
}

function revenueProofErrors(entry, options = {}) {
    const status = String(entry && entry.status ? entry.status : "pending").trim();
    const proofType = String(entry && entry.proofType ? entry.proofType : "").trim();
    const amount = parseRevenueAmount(entry && entry.amount);
    const requireProofTimestamp = options.requireProofTimestamp || status === "verified";
    const errors = [];

    if (!REVENUE_STATUSES.has(status)) errors.push("status");
    if (isBlank(entry && entry.platform)) errors.push("platform");
    if (isBlank(entry && entry.jobRef)) errors.push("jobRef");
    if (!Number.isFinite(amount) || amount <= 0) errors.push("amount");
    if (isBlank(entry && entry.currency)) errors.push("currency");
    if (!REVENUE_PROOF_TYPES.has(proofType)) errors.push("proofType");
    if (requireProofTimestamp && isBlank(entry && entry.proofTimestamp)) errors.push("proofTimestamp");

    return errors;
}

function isVerifiedRevenueEntry(entry) {
    return entry && entry.status === "verified" && revenueProofErrors(entry, { requireProofTimestamp: true }).length === 0;
}

function calculateVerifiedRevenue(ledger) {
    if (!Array.isArray(ledger)) return 0;
    return ledger
        .filter(isVerifiedRevenueEntry)
        .reduce((sum, entry) => sum + parseRevenueAmount(entry.amount), 0);
}

function normalizeStatsWithRevenue(stats, ledger) {
    const source = stats || {};
    const simulatedSource = source.simulatedEarnings !== undefined ? source.simulatedEarnings : source.totalEarnings;
    const simulated = parseRevenueAmount(simulatedSource);

    return {
        ...source,
        totalEarnings: Number.isFinite(simulated) ? simulated : 0,
        simulatedEarnings: Number.isFinite(simulated) ? simulated : 0,
        verifiedRevenue: calculateVerifiedRevenue(ledger),
        bidsSentCount: Number.isFinite(Number(source.bidsSentCount)) ? Number(source.bidsSentCount) : 0,
        jobsWonCount: Number.isFinite(Number(source.jobsWonCount)) ? Number(source.jobsWonCount) : 0
    };
}

function buildMoneyReadinessReport(db, liveAction = getLiveActionArmState()) {
    const agents = Array.isArray(db.agents) ? db.agents : [];
    const approvals = Array.isArray(db.approvals) ? db.approvals : [];
    const pilotSubmissions = Array.isArray(db.pilotSubmissions) ? db.pilotSubmissions : [];
    const revenueLedger = Array.isArray(db.revenueLedger) ? db.revenueLedger : [];
    const verifiedRevenue = calculateVerifiedRevenue(revenueLedger);
    const verifiedProofCount = revenueLedger.filter(isVerifiedRevenueEntry).length;
    const activeConnectors = Array.isArray(db.connectors)
        ? db.connectors.filter(connector => connector.status === "active").length
        : 0;

    const blockers = [];
    const warnings = [];
    const nextActions = [];

    if (agents.length === 0) {
        blockers.push("No agents are configured.");
        nextActions.push("Create at least one focused agent for a paid niche.");
    }

    if (approvals.length === 0 && pilotSubmissions.length === 0) {
        warnings.push("No current approval queue or manual pilot submissions.");
        nextActions.push("Run the scanner, review opportunities, and build 3 to 5 manual pilot submissions.");
    }

    if (verifiedRevenue <= 0) {
        blockers.push("No externally verified revenue proof has been recorded.");
        nextActions.push("Complete one real paid job and add non-secret proof to the revenue ledger.");
    }

    if (getSystemMode() === "simulation") {
        warnings.push("System is in simulation mode; it cannot support real-money operations.");
        nextActions.push("Use run-all.bat for live-readonly pilot work before any live-action run.");
    }

    if (liveAction.armed && process.env.LIVE_ACTION_REQUIRE_BRIDGE !== "true") {
        warnings.push("Live-action is armed without an explicit LIVE_ACTION_REQUIRE_BRIDGE=true environment flag.");
    }

    if (activeConnectors === 0) {
        warnings.push("No active connector is recorded in runtime state.");
    }

    let score = 20;
    if (agents.length > 0) score += 10;
    if (activeConnectors > 0) score += 10;
    if (approvals.length > 0) score += 15;
    if (pilotSubmissions.length > 0) score += 15;
    if (getSystemMode() === "live-readonly") score += 10;
    if (liveAction.armed) score += 5;
    if (verifiedRevenue > 0) score += 25;
    score = Math.max(0, Math.min(100, score));

    const stage = score >= 80
        ? "commercializing"
        : score >= 60
            ? "pilot-ready"
            : score >= 40
                ? "pre-pilot"
                : "not-ready";

    return {
        stage,
        moneyReadinessScore: score,
        claimRealRevenue: verifiedRevenue > 0,
        metrics: {
            agents: agents.length,
            approvals: approvals.length,
            pilotSubmissions: pilotSubmissions.length,
            verifiedRevenue,
            verifiedProofCount,
            activeConnectors
        },
        mode: {
            systemMode: getSystemMode(),
            liveActionArmed: liveAction.armed,
            liveActionReason: liveAction.reason,
            apecWorkstationUrl: process.env.APEC_BROWSER_API_URL || "http://127.0.0.1:20129"
        },
        blockers,
        warnings,
        nextActions: [...new Set(nextActions)]
    };
}

function buildRevenueProofEntry(entry) {
    const status = String(entry.status || "pending").trim();
    const proofTimestamp = entry.proofTimestamp || (status === "verified" ? "" : new Date().toISOString());

    return {
        id: entry.id || `proof-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        platform: String(entry.platform || "").trim(),
        jobRef: String(entry.jobRef || "").trim(),
        amount: parseRevenueAmount(entry.amount),
        currency: entry.currency === undefined || entry.currency === null ? "" : String(entry.currency).trim().toUpperCase(),
        proofType: String(entry.proofType || "").trim(),
        proofTimestamp,
        status,
        verificationStatus: status === "verified" ? "verified" : (status === "pending" ? "pending_proof" : "simulated")
    };
}

function getSystemMode() {
    return process.env.SYSTEM_MODE || "simulation";
}

function escapeRegex(value) {
    return String(value || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function dedupeApplicationRequirements(requirements) {
    const seen = new Set();
    return requirements.filter(req => {
        const key = `${req.type}:${String(req.value || "").toLowerCase()}`;
        if (!req.value || seen.has(key)) return false;
        seen.add(key);
        return true;
    });
}

function extractApplicationRequirements(desc) {
    const source = String(desc || "");
    const requirements = [];
    const wordPatterns = [
        /\bmention\s+the\s+word\s+(?:\*\*)?["'`“”]?([A-Za-z0-9_-]{2,40})["'`“”]?(?:\*\*)?/gi,
        /\binclude\s+the\s+word\s+(?:\*\*)?["'`“”]?([A-Za-z0-9_-]{2,40})["'`“”]?(?:\*\*)?/gi
    ];

    wordPatterns.forEach(pattern => {
        let match;
        while ((match = pattern.exec(source)) !== null) {
            requirements.push({ type: "required_word", value: match[1] });
        }
    });

    let tagMatch;
    const tagPattern = /\btag\s+([A-Za-z0-9_-]{2,40})\b/gi;
    while ((tagMatch = tagPattern.exec(source)) !== null) {
        requirements.push({ type: "required_tag", value: tagMatch[1] });
    }

    return dedupeApplicationRequirements(requirements);
}

function proposalHasRequirement(proposalText, value) {
    return new RegExp(`\\b${escapeRegex(value)}\\b`, "i").test(String(proposalText || ""));
}

function normalizeApplicationRequirements(requirements) {
    if (!Array.isArray(requirements)) return [];
    return dedupeApplicationRequirements(requirements.map(req => ({
        type: String(req && req.type ? req.type : "required_word").trim(),
        value: String(req && req.value ? req.value : "").trim()
    })));
}

function prepareManualProposal(proposalText, job) {
    const requirements = extractApplicationRequirements(job && (job.desc || job.description));
    let preparedProposal = String(proposalText || "").trim();
    const missing = requirements.filter(req => !proposalHasRequirement(preparedProposal, req.value));

    if (missing.length > 0) {
        const complianceLine = `Application note: ${missing.map(req => req.value).join(" ")}`;
        preparedProposal = preparedProposal ? `${preparedProposal}\n\n${complianceLine}` : complianceLine;
    }

    return {
        proposalText: preparedProposal,
        applicationRequirements: requirements,
        proposalAutoFixes: missing.map(req => req.value)
    };
}

function evaluatePilotSubmissionReadiness(submission) {
    const warnings = [];
    const budget = Number(submission && submission.budget ? submission.budget : 0);
    const proposalText = String(submission && submission.proposalText ? submission.proposalText : "").trim();
    const requirements = normalizeApplicationRequirements(submission && submission.applicationRequirements);
    const missingRequirements = requirements.filter(req => !proposalHasRequirement(proposalText, req.value));
    const roleReviewText = [
        submission && submission.jobTitle,
        submission && submission.jobCategory,
        submission && submission.jobRole,
        submission && submission.agentRole
    ].filter(Boolean).join(" ");

    if (!submission || !submission.jobLink) {
        warnings.push({ code: "missing_job_link", message: "Missing job link; cannot submit manually." });
    }
    if (!proposalText) {
        warnings.push({ code: "missing_proposal", message: "Missing proposal text." });
    } else if (proposalText.length < 180) {
        warnings.push({ code: "short_proposal", message: "Proposal is short; review before submitting." });
    }
    if (!Number.isFinite(budget) || budget <= 0) {
        warnings.push({ code: "zero_budget", message: "Budget is zero or missing; verify payout before submitting." });
    } else if (budget < 15) {
        warnings.push({ code: "low_budget", message: "Budget is very low; submit only if this is an intentional first-dollar test." });
    }
    if (missingRequirements.length > 0) {
        warnings.push({
            code: "missing_application_requirement",
            message: `Proposal is missing required application term(s): ${missingRequirements.map(req => req.value).join(", ")}.`
        });
    }
    if (/\b(receptionist|executive assistant|administrative assistant|virtual assistant|customer support|inbound calls?|phone calls?)\b/i.test(roleReviewText)) {
        warnings.push({
            code: "role_fit_review",
            message: "Job appears to be assistant/support work; verify it matches the agent service before submitting."
        });
    }

    const hardBlocked = warnings.some(w => ["missing_job_link", "missing_proposal", "missing_application_requirement"].includes(w.code));
    const reviewNeeded = warnings.length > 0;
    return {
        level: hardBlocked ? "blocked" : (reviewNeeded ? "review" : "ready"),
        score: Math.max(0, 100 - warnings.length * 20),
        warnings,
        requiredTerms: requirements.map(req => req.value)
    };
}

function enrichPilotSubmission(submission) {
    return {
        ...submission,
        applicationRequirements: normalizeApplicationRequirements(submission && submission.applicationRequirements),
        readiness: evaluatePilotSubmissionReadiness(submission)
    };
}

function enrichPilotSubmissions(submissions) {
    return Array.isArray(submissions) ? submissions.map(enrichPilotSubmission) : [];
}

function renderPilotSubmissionExport(submissions) {
    const readinessOrder = { ready: 0, review: 1, blocked: 2 };
    const enriched = enrichPilotSubmissions(submissions).sort((a, b) => {
        const levelA = readinessOrder[a.readiness && a.readiness.level] ?? 9;
        const levelB = readinessOrder[b.readiness && b.readiness.level] ?? 9;
        if (levelA !== levelB) return levelA - levelB;
        return Number(b.budget || 0) - Number(a.budget || 0);
    });
    const generatedAt = new Date().toISOString();
    const lines = [
        "# AgentGig First-Dollar Manual Submission Pack",
        "",
        `Generated: ${generatedAt}`,
        "",
        "Boundary: this pack is for manual owner submission only. AgentGig does not submit to platforms in live-readonly mode.",
        "",
        "## Submission Order"
    ];

    enriched.forEach((submission, index) => {
        const readiness = submission.readiness || {};
        const warnings = readiness.warnings || [];
        lines.push(
            "",
            `### ${index + 1}. ${submission.jobTitle}`,
            "",
            `- Pilot ID: ${submission.id}`,
            `- Client: ${submission.client}`,
            `- Platform: ${submission.platform}`,
            `- Budget: $${Number(submission.budget || 0).toLocaleString()}`,
            `- Status: ${submission.status}`,
            `- Readiness: ${readiness.level || "unknown"} (${readiness.score || 0}/100)`,
            `- Job link: ${submission.jobLink || "MISSING"}`,
            `- Required terms: ${(readiness.requiredTerms || []).join(", ") || "none detected"}`
        );

        if (warnings.length > 0) {
            lines.push("- Warnings:");
            warnings.forEach(warning => lines.push(`  - ${warning.code}: ${warning.message}`));
        }

        lines.push(
            "",
            "Proposal:",
            "",
            "```text",
            submission.proposalText || "",
            "```"
        );
    });

    lines.push(
        "",
        "## Completion Rule",
        "",
        "Only mark `verified_paid` after adding a verified revenue proof in the ledger and linking its `revenueProofId` to the pilot submission."
    );

    return `${lines.join("\n")}\n`;
}

function buildPilotSubmission(approval, agent) {
    const job = approval.job || agent.activeJob || {};
    const preparedProposal = prepareManualProposal(job.proposal || "", job);
    return {
        id: `pilot-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        approvalId: approval.id || null,
        agentId: approval.agentId || agent.id,
        agentName: approval.agentName || agent.name,
        platform: job.platform || "RemoteOK",
        jobId: job.id || `manual-${Date.now()}`,
        jobTitle: job.title || "Untitled opportunity",
        jobLink: job.link || job.url || "",
        client: job.client || "Unknown client",
        budget: Number(job.budget || 0),
        jobRole: job.role || null,
        jobType: job.type || null,
        jobCategory: job.category || "",
        agentRole: agent.role || null,
        proposalText: preparedProposal.proposalText,
        applicationRequirements: preparedProposal.applicationRequirements,
        proposalAutoFixes: preparedProposal.proposalAutoFixes,
        matchScore: approval.matchScore || agent.matchScore || null,
        status: "ready_to_submit",
        createdAt: new Date().toISOString(),
        submittedAt: null,
        outcomeAt: null,
        revenueProofId: null,
        notes: "Prepared for manual submission in live-readonly mode. Submit outside AgentGig.ai after owner review."
    };
}

function findVerifiedRevenueProof(db, proofId) {
    if (!proofId || !Array.isArray(db.revenueLedger)) return null;
    return db.revenueLedger.find(entry => entry.id === proofId && isVerifiedRevenueEntry(entry));
}

function updatePilotSubmissionStatus(submission, status, payload = {}) {
    submission.status = status;
    if (payload.notes !== undefined) {
        submission.notes = String(payload.notes || "").trim();
    }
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
    if (payload.revenueProofId) {
        submission.revenueProofId = payload.revenueProofId;
    }
    return submission;
}

// Utility function to load DB
function loadDb() {
    try {
        if (fs.existsSync(DB_PATH)) {
            const data = fs.readFileSync(DB_PATH, 'utf8');
            const parsed = JSON.parse(data);
            if (parsed.emergencyKillActive === undefined) {
                parsed.emergencyKillActive = false;
            }
            if (!parsed.connectors) {
                parsed.connectors = [
                    { id: 'upwork', name: 'Upwork (Quốc tế)', status: 'active', ping: 24, bidsCount: 0 },
                    { id: 'ugig', name: 'ugig.net (Agent)', status: 'active', ping: 18, bidsCount: 0 },
                    { id: 'vlance', name: 'vLance (Việt Nam)', status: 'active', ping: 36, bidsCount: 0 }
                ];
            }
            if (!parsed.marketingStats) {
                parsed.marketingStats = {
                    facebookBuilt: false,
                    facebookFollowers: 0,
                    linkedinBuilt: false,
                    linkedinFollowers: 0
                };
            }
            if (!parsed.socialPosts) {
                parsed.socialPosts = [];
            }
            if (!parsed.userRole) {
                parsed.userRole = "operator";
            }
            if (!Array.isArray(parsed.logs)) parsed.logs = [];
            if (!Array.isArray(parsed.approvals)) parsed.approvals = [];
            if (!Array.isArray(parsed.agents)) parsed.agents = [];
            if (!Array.isArray(parsed.pilotSubmissions)) parsed.pilotSubmissions = [];
            
            if (!parsed.stats) {
                parsed.stats = { totalEarnings: 0, simulatedEarnings: 0, verifiedRevenue: 0, bidsSentCount: 0, jobsWonCount: 0 };
            }
            if (!Array.isArray(parsed.revenueLedger)) {
                parsed.revenueLedger = [];
            }
            parsed.stats = normalizeStatsWithRevenue(parsed.stats, parsed.revenueLedger);
            
            return parsed;
        }
    } catch (e) {
        console.error("Failed to load db.json, using fallback", e);
    }
    return {
        agents: [],
        stats: { totalEarnings: 0, simulatedEarnings: 0, verifiedRevenue: 0, bidsSentCount: 0, jobsWonCount: 0 },
        weeklyRevenue: [0, 0, 0, 0, 0, 0, 0],
        logs: [],
        approvals: [],
        emergencyKillActive: false,
        connectors: [
            { id: 'upwork', name: 'Upwork (Quốc tế)', status: 'active', ping: 24, bidsCount: 0 },
            { id: 'ugig', name: 'ugig.net (Agent)', status: 'active', ping: 18, bidsCount: 0 },
            { id: 'vlance', name: 'vLance (Việt Nam)', status: 'active', ping: 36, bidsCount: 0 }
        ],
        marketingStats: {
            facebookBuilt: false,
            facebookFollowers: 0,
            linkedinBuilt: false,
            linkedinFollowers: 0
        },
        socialPosts: [],
        userRole: "operator",
        revenueLedger: [],
        pilotSubmissions: []
    };
}

// Utility function to save DB
function saveDb(db) {
    try {
        fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), 'utf8');
    } catch (e) {
        console.error("Failed to save db.json", e);
    }
}

// Simple in-memory rate limiter for bidding requests to avoid account bans
const biddingRateLimiter = {
    timestamps: [],
    checkLimit() {
        const now = Date.now();
        // Keep only timestamps within the last 10 seconds
        this.timestamps = this.timestamps.filter(t => now - t < 10000);
        if (this.timestamps.length >= 5) {
            return false; // Limit exceeded: max 5 bids per 10 seconds
        }
        this.timestamps.push(now);
        return true;
    },
    reset() {
        this.timestamps = [];
    }
};

// Middleware to block requests if emergency kill switch is active (except the release route itself)
function checkEmergencyKill(req, res, next) {
    const db = loadDb();
    const isKillRoute = req.path === '/api/connectors/kill';
    if (db.emergencyKillActive && !isKillRoute && req.method === 'POST') {
        return res.status(503).json({
            error: "Service Unavailable",
            message: "HỆ THỐNG ĐÃ KÍCH HOẠT KHÓA KHẨN CẤP. Mọi yêu cầu tương tác hoặc sửa đổi bị tạm khóa!"
        });
    }
    next();
}

app.use(checkEmergencyKill);

// 0. Server Health Check Endpoint
app.get('/api/health', (req, res) => {
    const db = loadDb();
    const liveAction = configureConnectorModes();
    res.json({
        status: "OK",
        systemMode: process.env.SYSTEM_MODE || "simulation",
        liveActionArmed: liveAction.armed,
        uptime: process.uptime(),
        emergencyKillActive: db.emergencyKillActive,
        timestamp: new Date().toISOString(),
        connectorsCount: db.connectors ? db.connectors.length : 0,
        agentsCount: db.agents ? db.agents.length : 0
    });
});

// 0a. Money-making readiness report for daily operations
app.get('/api/readiness', (req, res) => {
    const db = loadDb();
    const liveAction = configureConnectorModes();
    res.json(buildMoneyReadinessReport(db, liveAction));
});

// 1. Get entire state (for quick sync on DOM load)
app.get('/api/state', (req, res) => {
    const db = loadDb();
    res.json(db);
});

// 2. Post entire state (general persistence)
app.post('/api/state', (req, res) => {
    const { agents, stats, weeklyRevenue, logs, approvals, marketingStats, socialPosts, userRole, revenueLedger, pilotSubmissions } = req.body;
    const db = loadDb();
    
    if (revenueLedger) {
        if (!Array.isArray(revenueLedger)) {
            return res.status(400).json({ error: "Bad Request", message: "revenueLedger phải là một mảng." });
        }
        for (const entry of revenueLedger) {
            if (entry.status === 'verified') {
                const errors = revenueProofErrors(entry, { requireProofTimestamp: true });
                if (errors.length > 0) {
                    return res.status(400).json({
                        error: "Bad Request",
                        message: "Verified revenue entries require proof metadata.",
                        fields: errors
                    });
                }
            }
        }
        db.revenueLedger = revenueLedger;
    }
    
    if (agents) db.agents = agents;
    if (stats) {
        db.stats = normalizeStatsWithRevenue(stats, db.revenueLedger);
    } else {
        db.stats = normalizeStatsWithRevenue(db.stats, db.revenueLedger);
    }
    if (weeklyRevenue) db.weeklyRevenue = weeklyRevenue;
    if (logs) db.logs = logs;
    if (approvals) db.approvals = approvals;
    if (marketingStats) db.marketingStats = marketingStats;
    if (socialPosts) db.socialPosts = socialPosts;
    if (userRole) db.userRole = userRole;
    if (pilotSubmissions) {
        if (!Array.isArray(pilotSubmissions)) {
            return res.status(400).json({ error: "Bad Request", message: "pilotSubmissions must be an array." });
        }
        db.pilotSubmissions = pilotSubmissions;
    }
    
    saveDb(db);
    res.json({ success: true, db });
});

// 2a. Get revenue ledger
app.get('/api/revenue/ledger', (req, res) => {
    const db = loadDb();
    res.json(db.revenueLedger || []);
});

// 2b. Add revenue proof
app.post('/api/revenue/proof', (req, res) => {
    const entry = req.body;
    if (!entry) {
        return res.status(400).json({
            error: "Bad Request",
            message: "Missing revenue proof payload."
        });
    }

    const newEntry = buildRevenueProofEntry(entry);
    const errors = revenueProofErrors(newEntry, { requireProofTimestamp: newEntry.status === "verified" });
    if (errors.length > 0) {
        return res.status(400).json({
            error: "Bad Request",
            message: "Revenue proof is missing required fields or contains invalid values.",
            fields: errors
        });
    }

    const db = loadDb();
    if (!db.revenueLedger) {
        db.revenueLedger = [];
    }

    db.revenueLedger.push(newEntry);
    
    // Update stats from ledger only; never trust client-provided verified revenue.
    db.stats = normalizeStatsWithRevenue(db.stats, db.revenueLedger);

    // Log the event
    db.logs.push({
        message: `[MINH CHỨNG DOANH THU] Thêm mới minh chứng <strong>+$${newEntry.amount} ${newEntry.currency}</strong> trên ${newEntry.platform} (Khách hàng/Job: ${newEntry.jobRef}, Trạng thái: ${newEntry.status === 'verified' ? 'Đã xác minh' : 'Chờ xác minh'}).`,
        type: "earn-msg",
        timestamp: new Date().toISOString()
    });

    saveDb(db);
    res.json({ success: true, entry: newEntry, stats: db.stats });
});

// 2c. Get manual pilot submissions
app.get('/api/pilot/submissions', (req, res) => {
    const db = loadDb();
    res.json(enrichPilotSubmissions(db.pilotSubmissions || []));
});

// 2d. Export manual pilot submissions as a copy/paste pack
app.get('/api/pilot/submissions/export', (req, res) => {
    const db = loadDb();
    res.type("text/markdown").send(renderPilotSubmissionExport(db.pilotSubmissions || []));
});

// 2e. Update a manual pilot submission proposal
app.post('/api/pilot/submissions/:id/proposal', (req, res) => {
    const { id } = req.params;
    const { proposalText, notes, applicationRequirements } = req.body || {};
    const db = loadDb();

    const submission = (db.pilotSubmissions || []).find(item => item.id === id);
    if (!submission) {
        return res.status(404).json({ error: "Not Found", message: "Pilot submission not found." });
    }

    if (isBlank(proposalText)) {
        return res.status(400).json({ error: "Bad Request", message: "proposalText is required." });
    }

    submission.proposalText = String(proposalText).trim();
    submission.updatedAt = new Date().toISOString();
    if (notes !== undefined) {
        submission.notes = String(notes || "").trim();
    }
    if (applicationRequirements !== undefined) {
        submission.applicationRequirements = normalizeApplicationRequirements(applicationRequirements);
    }

    db.logs.push({
        message: `[MANUAL PILOT] Cáº­p nháº­t proposal thá»§ cÃ´ng cho "${submission.jobTitle}".`,
        type: "system-msg",
        timestamp: new Date().toISOString()
    });

    saveDb(db);
    res.json({
        success: true,
        submission: enrichPilotSubmission(submission),
        pilotSubmissions: enrichPilotSubmissions(db.pilotSubmissions)
    });
});

// 2e-ai. Regenerate manual pilot submission proposal with AI
app.post('/api/pilot/submissions/:id/regenerate-ai', async (req, res) => {
    const { id } = req.params;
    const db = loadDb();

    const submission = (db.pilotSubmissions || []).find(item => item.id === id);
    if (!submission) {
        return res.status(404).json({ error: "Not Found", message: "Pilot submission not found." });
    }

    // Reconstruct job and agent objects from submission data
    const job = {
        title: submission.jobTitle || 'Dự án',
        platform: submission.platform || 'Upwork',
        client: submission.client || 'Khách hàng',
        budget: Number(submission.budget || 0),
        type: submission.jobType || 'fixed',
        desc: submission.notes || 'No description provided.',
        role: submission.jobRole || 'developer'
    };

    // Reconstruct or find matching agent
    const agent = (db.agents || []).find(a => a.id === submission.agentId) || {
        name: submission.agentName || 'Agent',
        role: submission.agentRole || 'developer',
        roleLabel: submission.agentRole === 'developer' ? 'Full-stack Developer' : (submission.agentRole === 'copywriter' ? 'AI Copywriter' : 'Data Analyst'),
        jobsCount: 5,
        successRate: 92
    };

    try {
        const proposalText = await generateProposalAI(job, agent);
        submission.proposalText = proposalText;
        submission.updatedAt = new Date().toISOString();

        db.logs.push({
            message: `[MANUAL PILOT] Đã sinh lại đề xuất bằng AI (9Router) cho "${submission.jobTitle}".`,
            type: "earn-msg",
            timestamp: new Date().toISOString()
        });

        saveDb(db);
        res.json({
            success: true,
            submission: enrichPilotSubmission(submission),
            pilotSubmissions: enrichPilotSubmissions(db.pilotSubmissions)
        });
    } catch (err) {
        res.status(500).json({ error: "AI Generation Failed", message: err.message });
    }
});

// 2f-1. Get current System AI settings
app.get('/api/settings', (req, res) => {
    const db = loadDb();
    if (!db.settings) {
        db.settings = {
            aiProvider: "9router",
            aiModel: "auto",
            customSystemPrompt: ""
        };
    }
    res.json(db.settings);
});

// 2f-2. Update System AI settings
app.post('/api/settings', (req, res) => {
    const { aiProvider, aiModel, customSystemPrompt } = req.body || {};
    const db = loadDb();
    
    db.settings = {
        aiProvider: String(aiProvider || "9router").trim(),
        aiModel: String(aiModel || "auto").trim(),
        customSystemPrompt: String(customSystemPrompt || "").trim()
    };
    
    db.logs.push({
        message: `[HỆ THỐNG] Đã cập nhật cấu hình AI Bidding Brain: Provider=<strong>${db.settings.aiProvider}</strong>, Model=<strong>${db.settings.aiModel}</strong>.`,
        type: "system-msg",
        timestamp: new Date().toISOString()
    });
    
    saveDb(db);
    res.json({ success: true, settings: db.settings });
});

function getDefaultAdminConfig() {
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

// 2g-1. Get current System Admin Config
app.get('/api/admin/config', (req, res) => {
    const db = loadDb();
    if (!db.adminConfig) {
        db.adminConfig = getDefaultAdminConfig();
    }
    res.json(db.adminConfig);
});

// 2g-2. Update System Admin Config
app.post('/api/admin/config', (req, res) => {
    const newConfig = req.body || {};
    const db = loadDb();
    
    if (newConfig.biddingThreshold !== undefined) {
        const threshold = Number(newConfig.biddingThreshold);
        if (isNaN(threshold) || threshold < 0 || threshold > 100) {
            return res.status(400).json({ error: "Bad Request", message: "Bidding threshold must be between 0 and 100." });
        }
    }
    
    db.adminConfig = {
        rssFeeds: Array.isArray(newConfig.rssFeeds) ? newConfig.rssFeeds : (db.adminConfig?.rssFeeds || getDefaultAdminConfig().rssFeeds),
        aiAllowedKeywords: Array.isArray(newConfig.aiAllowedKeywords) ? newConfig.aiAllowedKeywords.map(s => String(s).trim()) : (db.adminConfig?.aiAllowedKeywords || getDefaultAdminConfig().aiAllowedKeywords),
        aiProhibitedKeywords: Array.isArray(newConfig.aiProhibitedKeywords) ? newConfig.aiProhibitedKeywords.map(s => String(s).trim()) : (db.adminConfig?.aiProhibitedKeywords || getDefaultAdminConfig().aiProhibitedKeywords),
        level1Keywords: Array.isArray(newConfig.level1Keywords) ? newConfig.level1Keywords.map(s => String(s).trim()) : (db.adminConfig?.level1Keywords || getDefaultAdminConfig().level1Keywords),
        biddingThreshold: newConfig.biddingThreshold !== undefined ? Number(newConfig.biddingThreshold) : (db.adminConfig?.biddingThreshold || 70)
    };
    
    db.logs.push({
        message: `[HỆ THỐNG] Cập nhật cấu hình quản trị hệ thống thành công (Threshold: <strong>${db.adminConfig.biddingThreshold}</strong>, Feeds: <strong>${db.adminConfig.rssFeeds.length}</strong>).`,
        type: "system-msg",
        timestamp: new Date().toISOString()
    });
    
    saveDb(db);
    res.json({ success: true, adminConfig: db.adminConfig });
});

// 2f. Update a manual pilot submission status
app.post('/api/pilot/submissions/:id/status', (req, res) => {
    const { id } = req.params;
    const { status, revenueProofId, notes, submittedAt, approvedAt, availableAt, withdrawnAt, paymentNote } = req.body || {};
    const db = loadDb();

    if (!PILOT_STATUSES.has(status)) {
        return res.status(400).json({
            error: "Bad Request",
            message: "Invalid pilot submission status.",
            allowedStatuses: Array.from(PILOT_STATUSES)
        });
    }

    const submission = (db.pilotSubmissions || []).find(item => item.id === id);
    if (!submission) {
        return res.status(404).json({ error: "Not Found", message: "Pilot submission not found." });
    }

    if (status === "verified_paid" && !findVerifiedRevenueProof(db, revenueProofId)) {
        return res.status(400).json({
            error: "Bad Request",
            message: "verified_paid requires a revenueProofId that points to a verified revenue proof.",
            fields: ["revenueProofId"]
        });
    }

    updatePilotSubmissionStatus(submission, status, { 
        revenueProofId, 
        notes,
        submittedAt,
        approvedAt,
        availableAt,
        withdrawnAt,
        paymentNote
    });
    db.logs.push({
        message: `[MANUAL PILOT] Cập nhật gói nộp thủ công "${submission.jobTitle}" sang trạng thái <strong>${status}</strong>.`,
        type: "system-msg",
        timestamp: new Date().toISOString()
    });

    saveDb(db);
    res.json({
        success: true,
        submission: enrichPilotSubmission(submission),
        pilotSubmissions: enrichPilotSubmissions(db.pilotSubmissions)
    });
});

// 3. Get agents list
app.get('/api/agents', (req, res) => {
    const db = loadDb();
    res.json(db.agents);
});

// 4. Add a new agent
app.post('/api/agents', (req, res) => {
    const newAgent = req.body;
    if (!newAgent || !newAgent.id) {
        return res.status(400).json({ error: "Invalid agent data" });
    }
    const db = loadDb();
    db.agents.push(newAgent);
    
    // Add event log on server
    db.logs.push({
        message: `[SERVER EVENT] Agent ${newAgent.name} (${newAgent.roleLabel}) đã được cấp cước và lưu trữ trên cơ sở dữ liệu.`,
        type: "system-msg",
        timestamp: new Date().toISOString()
    });
    
    saveDb(db);
    res.json({ success: true, agent: newAgent });
});

// 5. Update agent status or metrics
app.post('/api/agents/update', (req, res) => {
    const { id, status, earnings, progress, activeJob, matchScore } = req.body;
    const db = loadDb();
    const idx = db.agents.findIndex(a => a.id === id);
    
    if (idx !== -1) {
        if (status !== undefined) {
            if (status === "bidding") {
                if (!biddingRateLimiter.checkLimit()) {
                    db.logs.push({
                        message: `[SECURITY WARNING] Tần suất chào thầu của Agent ${db.agents[idx].name} vượt ngưỡng an toàn! Từ chối thầu tự động để bảo vệ tài khoản.`,
                        type: "system-msg",
                        timestamp: new Date().toISOString()
                    });
                    saveDb(db);
                    return res.status(429).json({
                        error: "Too Many Requests",
                        message: "Tần suất chào thầu vượt quá giới hạn an toàn (tối đa 5 thầu/10 giây). Hoạt động thầu tạm thời bị chặn để bảo vệ tài khoản!"
                    });
                }
            }
            db.agents[idx].status = status;
        }
        if (earnings !== undefined) {
            db.agents[idx].earnings = earnings;
            db.agents[idx].jobsCount += 1;
        }
        if (progress !== undefined) db.agents[idx].progress = progress;
        if (activeJob !== undefined) db.agents[idx].activeJob = activeJob;
        if (matchScore !== undefined) db.agents[idx].matchScore = matchScore;
        
        saveDb(db);
        res.json({ success: true, agent: db.agents[idx] });
    } else {
        res.status(404).json({ error: "Agent not found" });
    }
});

// 6. Get append-only event logs
app.get('/api/logs', (req, res) => {
    const db = loadDb();
    res.json(db.logs);
});

// 7. Append new event log
app.post('/api/logs', (req, res) => {
    const logEntry = req.body;
    if (!logEntry || !logEntry.message) {
        return res.status(400).json({ error: "Invalid log entry" });
    }
    const db = loadDb();
    db.logs.push({
        message: logEntry.message,
        type: logEntry.type || "system-msg",
        timestamp: logEntry.timestamp || new Date().toISOString()
    });
    
    // Cap server logs at 200 for simple storage management
    if (db.logs.length > 200) {
        db.logs.shift();
    }
    
    saveDb(db);
    res.json({ success: true });
});

// 8. Get pending proposal approvals
app.get('/api/approvals', (req, res) => {
    const db = loadDb();
    res.json(db.approvals);
});

// 9. Add pending approval
app.post('/api/approvals', (req, res) => {
    const approval = req.body;
    if (!approval || !approval.agentId || !approval.job) {
        return res.status(400).json({ error: "Invalid approval payload" });
    }
    const db = loadDb();
    
    // Check if duplicate is already pending
    if (db.approvals.length >= MAX_APPROVALS) {
        return res.status(409).json({
            error: "Approval Queue Full",
            message: "Hàng đợi duyệt đã đạt giới hạn an toàn 10 dự án.",
            approvals: db.approvals
        });
    }

    const exists = db.approvals.some(app => app.agentId === approval.agentId) || isDuplicateApproval(db.approvals, approval.job);
    if (!exists) {
        db.approvals.push({
            id: `app-${Date.now()}`,
            agentId: approval.agentId,
            agentName: approval.agentName,
            job: approval.job,
            matchScore: approval.matchScore,
            timestamp: new Date().toISOString()
        });
        saveDb(db);
    }
    res.json({ success: true, approvals: db.approvals });
});

// 10. Process approval action (Approve/Reject)
app.post('/api/approvals/action', async (req, res) => {
    const { agentId, action } = req.body;
    const db = loadDb();
    configureConnectorModes();
    
    if (action === "approve") {
        if (!biddingRateLimiter.checkLimit()) {
            db.logs.push({
                message: `[SECURITY WARNING] Operator duyệt thầu quá nhanh! Ngăn chặn hành động để bảo vệ tài khoản.`,
                type: "system-msg",
                timestamp: new Date().toISOString()
            });
            saveDb(db);
            return res.status(429).json({
                error: "Too Many Requests",
                message: "Tần suất duyệt thầu vượt ngưỡng an toàn (tối đa 5 thầu/10 giây). Vui lòng duyệt giãn cách thời gian!"
            });
        }
    }
    
    const pendingApproval = db.approvals.find(app => app.agentId === agentId);
    const initialCount = db.approvals.length;
    db.approvals = db.approvals.filter(app => app.agentId !== agentId);
    
    if (db.approvals.length < initialCount) {
        // Find agent and update status accordingly
        const idx = db.agents.findIndex(a => a.id === agentId);
        if (idx !== -1) {
            if (action === "approve") {
                if (getSystemMode() === "live-readonly") {
                    const existingSubmission = (db.pilotSubmissions || []).find(item =>
                        (pendingApproval && item.approvalId === pendingApproval.id) ||
                        (item.agentId === db.agents[idx].id && item.jobId === (db.agents[idx].activeJob && db.agents[idx].activeJob.id))
                    );
                    const pilotSubmission = existingSubmission || buildPilotSubmission(pendingApproval || {}, db.agents[idx]);

                    if (!existingSubmission) {
                        if (!Array.isArray(db.pilotSubmissions)) db.pilotSubmissions = [];
                        db.pilotSubmissions.unshift(pilotSubmission);
                    }

                    db.agents[idx].status = "idle";
                    db.agents[idx].activeJob = null;
                    db.agents[idx].progress = 0;
                    db.logs.push({
                        message: `[MANUAL PILOT] Operator đã duyệt gói nộp thủ công cho Agent ${db.agents[idx].name}. Hệ thống đang ở live-readonly nên KHÔNG gửi proposal tự động; hãy copy proposal và nộp thủ công ngoài repo.`,
                        type: "system-msg",
                        timestamp: new Date().toISOString()
                    });
                    saveDb(db);
                    return res.json({
                        success: true,
                        action,
                        manualPilot: true,
                        pilotSubmission: enrichPilotSubmission(pilotSubmission),
                        pilotSubmissions: enrichPilotSubmissions(db.pilotSubmissions),
                        agents: db.agents,
                        approvals: db.approvals
                    });
                }

                db.agents[idx].status = "bidding";
                db.logs.push({
                    message: `[SERVER APPROVAL] Operator ĐÃ DUYỆT đề xuất thầu cho Agent ${db.agents[idx].name}. Kích hoạt thầu live!`,
                    type: "earn-msg",
                    timestamp: new Date().toISOString()
                });

                // --- AUTOMATION WORKSTATION INTEGRATION WITH VN-AUTO/APEC BROWSER ---
                if (db.agents[idx].activeJob && db.agents[idx].activeJob.platform) {
                    const platformId = db.agents[idx].activeJob.platform.toLowerCase();
                    const connector = connectorsRegistry[platformId];
                    if (connector) {
                        try {
                            const result = await connector.executeApprovedAction({
                                agentId: db.agents[idx].id,
                                agentName: db.agents[idx].name,
                                job: db.agents[idx].activeJob
                            });
                            
                            db.logs.push({
                                message: result.message,
                                type: result.apecOffline ? "system-msg" : "earn-msg",
                                timestamp: new Date().toISOString()
                            });
                        } catch (err) {
                            console.error("Failed to execute approved action through connector", err);
                        }
                    }
                }
                // ----------------------------------------------------------
            } else {
                db.agents[idx].status = "idle";
                db.agents[idx].activeJob = null;
                db.agents[idx].progress = 0;
                db.logs.push({
                    message: `[SERVER APPROVAL] Operator TỪ CHỐI đề xuất thầu cho Agent ${db.agents[idx].name}. Hủy bỏ dự án.`,
                    type: "system-msg",
                    timestamp: new Date().toISOString()
                });
            }
        }
        
        saveDb(db);
        res.json({ success: true, action, agents: db.agents });
    } else {
        res.status(404).json({ error: "No pending approval found for this agent" });
    }
});

// 11. Get connectors list
app.get('/api/connectors', (req, res) => {
    const db = loadDb();
    res.json({
        emergencyKillActive: db.emergencyKillActive,
        connectors: db.connectors
    });
});

// 12. Toggle emergency kill switch
app.post('/api/connectors/kill', (req, res) => {
    const { active } = req.body;
    const db = loadDb();
    
    db.emergencyKillActive = !!active;
    
    if (db.emergencyKillActive) {
        // Put all connectors offline
        db.connectors.forEach(c => {
            c.status = 'offline';
        });
        
        // Force all agents to idle
        db.agents.forEach(a => {
            a.status = 'idle';
            a.activeJob = null;
            a.progress = 0;
        });
        
        // Clear all pending approvals
        db.approvals = [];
        
        db.logs.push({
            message: `[ALERT] KHÓA KHẨN CẤP ĐÃ ĐƯỢC KÍCH HOẠT! Toàn bộ cổng kết nối nền tảng đã ngắt. Thu hồi tất cả thầu tự động.`,
            type: "system-msg",
            timestamp: new Date().toISOString()
        });
    } else {
        // Put all connectors back online
        db.connectors.forEach(c => {
            c.status = 'active';
        });
        
        db.logs.push({
            message: `[SYSTEM] KHÓA KHẨN CẤP ĐÃ ĐƯỢC GIẢI PHÓNG. Khởi động lại các kết nối Upwork, ugig, vLance.`,
            type: "system-msg",
            timestamp: new Date().toISOString()
        });
    }
    
    saveDb(db);
    res.json({
        success: true,
        emergencyKillActive: db.emergencyKillActive,
        connectors: db.connectors,
        agents: db.agents,
        approvals: db.approvals
    });
});

// 13. Get marketing and fanpage state
app.get('/api/marketing', (req, res) => {
    const db = loadDb();
    res.json({
        marketingStats: db.marketingStats,
        socialPosts: db.socialPosts
    });
});

// 14. Publish a social post and increase followers
app.post('/api/marketing/posts', (req, res) => {
    const { platform, authorName, authorRole, content, visualTitle, visualValue } = req.body;
    const db = loadDb();
    
    const newPost = {
        id: `post-${Date.now()}`,
        platform: platform || "facebook",
        authorName: authorName || "OmniSocial-Marketer",
        authorRole: authorRole || "Marketing Core AI",
        content: content || "",
        visualTitle: visualTitle || "Project Completed",
        visualValue: visualValue || "$0",
        timestamp: new Date().toISOString()
    };
    
    db.socialPosts.unshift(newPost); // Add at the beginning of the feed
    
    // Cap at 30 posts to avoid database bloating
    if (db.socialPosts.length > 30) {
        db.socialPosts.pop();
    }
    
    // Increase followers randomly based on project value or activity
    if (db.marketingStats.facebookBuilt) {
        db.marketingStats.facebookFollowers += Math.floor(Math.random() * 20) + 15;
    }
    if (db.marketingStats.linkedinBuilt) {
        db.marketingStats.linkedinFollowers += Math.floor(Math.random() * 30) + 25;
    }
    
    saveDb(db);
    res.json({
        success: true,
        socialPosts: db.socialPosts,
        marketingStats: db.marketingStats
    });
});

// 15. Auto-build Fanpages via setup wizard
app.post('/api/marketing/fanpages/build', (req, res) => {
    const db = loadDb();
    
    db.marketingStats.facebookBuilt = true;
    db.marketingStats.facebookFollowers = 2450; // Starting simulated value
    db.marketingStats.linkedinBuilt = true;
    db.marketingStats.linkedinFollowers = 1840; // Starting simulated value
    
    db.logs.push({
        message: `[MARKETING] AI tự động xây dựng Facebook Fanpage & LinkedIn Company Profile. Cấp chứng chỉ thương hiệu ĐÃ XÁC MINH.`,
        type: "earn-msg",
        timestamp: new Date().toISOString()
    });
    
    saveDb(db);
    res.json({
        success: true,
        marketingStats: db.marketingStats
    });
});

// 16. Get current System Configuration (Verified Prototype Mode)
app.get('/api/config', (req, res) => {
    const liveAction = configureConnectorModes();
    const apecWorkstationUrl = process.env.APEC_BROWSER_API_URL || "http://127.0.0.1:20129";
    res.json({
        systemMode: process.env.SYSTEM_MODE || "simulation",
        liveActionArmed: liveAction.armed,
        liveActionReason: liveAction.reason,
        apecWorkstationUrl,
        apecBridgeUrl: apecWorkstationUrl,
        port: PORT
    });
});

// 17. Synchronize opportunity data from external webhook/payload (Secure Read-Only Gateways)
app.post('/api/connectors/:id/sync', async (req, res) => {
    const { id } = req.params;
    const connector = connectorsRegistry[id];

    if (!connector) {
        return res.status(404).json({ 
            error: "Connector not found", 
            message: `Không tìm thấy cổng kết nối ngoại vi nào có ID là ${id}.` 
        });
    }

    try {
        // signature could be in X-Upwork-Signature header or Authorization header
        const signature = req.headers['x-upwork-signature'] || req.headers['authorization'];
        
        // Sync and normalize opportunity
        const normalizedOpp = await connector.syncOpportunities(req.body, signature);

        // Save normalized opportunity to database under approvals queue
        const db = loadDb();
        
        // Check if opportunity duplicate exists in approvals queue
        const exists = isDuplicateApproval(db.approvals, normalizedOpp);
        if (!exists) {
            if (db.approvals.length >= MAX_APPROVALS) {
                db.logs.push({
                    message: `[API OUTBOUND] Cổng ${connector.displayName} đồng bộ dự án "${normalizedOpp.title}" nhưng hàng đợi duyệt đã đạt giới hạn 10 dự án.`,
                    type: "system-msg",
                    timestamp: new Date().toISOString()
                });
                saveDb(db);
                return res.status(409).json({
                    error: "Approval Queue Full",
                    message: "Hàng đợi duyệt đã đạt giới hạn an toàn 10 dự án.",
                    opportunity: normalizedOpp
                });
            }

            // Find an eligible idle/scanning developer/copywriter/analyst agent to match the opportunity role
            const eligibleAgent = db.agents.find(a => a.role === normalizedOpp.role && (a.status === "idle" || a.status === "scanning"));

            if (eligibleAgent) {
                // Shift agent status to awaiting_approval
                eligibleAgent.status = "awaiting_approval";
                eligibleAgent.activeJob = normalizedOpp;
                eligibleAgent.matchScore = Math.floor(Math.random() * 10) + 89;

                db.approvals.push({
                    id: `app-${Date.now()}`,
                    agentId: eligibleAgent.id,
                    agentName: eligibleAgent.name,
                    job: normalizedOpp,
                    matchScore: eligibleAgent.matchScore,
                    timestamp: new Date().toISOString()
                });

                db.logs.push({
                    message: `[API OUTBOUND] Cổng ${connector.displayName} đồng bộ thành công dự án thực tế "${normalizedOpp.title}". Đã ghép nối và chuyển sang Hàng đợi duyệt của Agent ${eligibleAgent.name}.`,
                    type: "scan-msg",
                    timestamp: new Date().toISOString()
                });

                saveDb(db);
            } else {
                db.logs.push({
                    message: `[API OUTBOUND] Cổng ${connector.displayName} đồng bộ thành công dự án thực tế "${normalizedOpp.title}", nhưng không có Agent chuyên môn nào đang trực tuyến để xử lý.`,
                    type: "system-msg",
                    timestamp: new Date().toISOString()
                });
                saveDb(db);
            }
        }

        res.json({ success: true, opportunity: normalizedOpp });

    } catch (err) {
        console.error(`[Webhook Sync Error] ${err.message}`);
        res.status(401).json({
            error: "Unauthorized",
            message: err.message
        });
    }
});

// 18. Get background scanner status
app.get('/api/scanner/status', (req, res) => {
    res.json(scheduler.getStatus());
});

// 19. Manually trigger a scanner run
app.post('/api/scanner/trigger', async (req, res) => {
    try {
        await scheduler.scan();
        res.json({ success: true, status: scheduler.getStatus() });
    } catch (err) {
        res.status(500).json({ error: "Scan failed", message: err.message });
    }
});

// Start Express App

const server = app.listen(PORT, () => {
    const address = server.address();
    const displayPort = address && address.port ? address.port : PORT;
    console.log(`=================================================`);
    console.log(`  AgentGig.ai REST API Server is running live!   `);
    console.log(`  Local Endpoint: http://localhost:${displayPort}      `);
    console.log(`  Database File : ${DB_PATH}                     `);
    console.log(`=================================================`);
    
    // Khởi chạy scheduler khi server boot thành công, trừ khi test smoke cần server tĩnh.
    if (process.env.AGENTGIG_DISABLE_SCHEDULER !== "true") {
        scheduler.start();
    }
}).on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
        console.error(`=================================================`);
        console.error(`  [ERROR] Cổng ${PORT} đã bị chiếm dụng!`);
        console.error(`  Vui lòng giải phóng cổng ${PORT} hoặc sửa đổi PORT trong server.js.`);
        console.error(`  Hệ thống Dashboard sẽ tự động hạ cấp xuống Offline (localStorage).`);
        console.error(`=================================================`);
    } else {
        console.error("[ERROR] Không thể khởi động server:", err);
    }
});

module.exports = {
    app,
    server,
    scheduler,
    loadDb,
    saveDb,
    biddingRateLimiter,
    connectorsRegistry,
    configureConnectorModes,
    getLiveActionArmState,
    buildMoneyReadinessReport,
    LIVE_ACTION_CONFIRM_VALUE
};
