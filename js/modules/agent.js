// =========================================================
// AGENT.JS - CORE AGENT DOMAIN ENTITY & METADATA
// =========================================================

// Role metadata mappings
const ROLE_METADATA = {
    developer: {
        label: "Full-stack Developer",
        avatar: "fa-solid fa-code",
        defaultRate: 45
    },
    copywriter: {
        label: "AI Copywriter & Marketer",
        avatar: "fa-solid fa-feather-pointed",
        defaultRate: 30
    },
    analyst: {
        label: "Data Analyst & Researcher",
        avatar: "fa-solid fa-magnifying-glass-chart",
        defaultRate: 40
    },
    translator: {
        label: "Multi-lang Translator",
        avatar: "fa-solid fa-language",
        defaultRate: 25
    }
};

// Agent Data Model Class
class Agent {
    constructor(id, name, role, platform = "all", minRate = 25, initialEarnings = 0, successRate = 85) {
        this.id = id;
        this.name = name;
        this.role = role; // developer, copywriter, analyst, translator
        this.roleLabel = ROLE_METADATA[role].label;
        this.avatar = ROLE_METADATA[role].avatar;
        this.platform = platform; // all, upwork, ugig, vlance
        this.minRate = parseInt(minRate);
        this.earnings = initialEarnings;
        this.jobsCount = Math.floor(initialEarnings / 400); // Backfill job counts
        this.successRate = successRate;
        this.status = "idle"; // idle, scanning, bidding, working, awaiting_approval
        
        // Simulation parameters
        this.activeJob = null;
        this.progress = 0;
        this.targetPlatformName = this.getPlatformFriendlyName(platform);
    }

    getPlatformFriendlyName(plat) {
        switch(plat) {
            case "upwork": return "Upwork";
            case "ugig": return "ugig.net";
            case "vlance": return "vLance";
            default: return "Đa Nền Tảng";
        }
    }

    updateStatus(newStatus) {
        this.status = newStatus;
    }

    addEarnings(amount) {
        this.earnings += amount;
        this.jobsCount += 1;
    }
}

// Initial Agent Fleet Data
const INITIAL_AGENTS = [
    new Agent("agent-1", "AegisCoder-V4", "developer", "all", 50, 0, 92),
    new Agent("agent-2", "AdCopyGen-Agent", "copywriter", "upwork", 30, 0, 86),
    new Agent("agent-3", "OmniAnalyst-AI", "analyst", "ugig", 40, 0, 89)
];

export { Agent, ROLE_METADATA, INITIAL_AGENTS };
