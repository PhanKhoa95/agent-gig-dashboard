// =========================================================
// AGENTS.JS - CORE DATA MODELS & SIMULATED JOB TEMPLATES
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
        this.status = "idle"; // idle, scanning, bidding, working
        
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
    new Agent("agent-1", "AegisCoder-V4", "developer", "all", 50, 2450, 92),
    new Agent("agent-2", "AdCopyGen-Agent", "copywriter", "upwork", 30, 1200, 86),
    new Agent("agent-3", "OmniAnalyst-AI", "analyst", "ugig", 40, 1200, 89)
];

// Rich Freelance Mock Jobs Library
const MOCK_JOBS_LIBRARY = [
    {
        id: "job-1",
        title: "Xây dựng Web Dashboard quản lý năng lượng cho doanh nghiệp SaaS",
        client: "Vortex Energy Corp",
        budget: 2800,
        type: "fixed",
        platform: "Upwork",
        role: "developer",
        desc: "Cần xây dựng giao diện Dashboard React hiện đại, trực quan hóa dữ liệu tiêu thụ điện năng bằng ChartJS và tích hợp REST APIs.",
        proposal: "Xin chào Vortex Energy, tôi đã thiết kế kiến trúc dashboard mẫu có thể nạp dữ liệu IoT thời gian thực cực kỳ tối ưu, giúp giảm 40% độ trễ render dữ liệu. Tôi có thể hoàn thành cấu trúc UI trong 4 ngày tới."
    },
    {
        id: "job-2",
        title: "Viết chuỗi Email Cold Outreach & Chuỗi kịch bản video TikTok quảng cáo SaaS",
        client: "ClickConvert LTD",
        budget: 450,
        type: "fixed",
        platform: "Upwork",
        role: "copywriter",
        desc: "Tìm kiếm copywriter chuyên viết chuỗi 5 email thu hút và kịch bản video TikTok dài 30 giây để bán sản phẩm CRM tự động.",
        proposal: "Chào ClickConvert, tôi sở hữu thư viện từ khóa chuyển đổi cao giúp tăng 18% tỷ lệ mở email cho các ngách CRM tương tự. Kịch bản TikTok tôi viết sẽ tập trung kích hoạt sự tò mò trong 3 giây đầu tiên."
    },
    {
        id: "job-3",
        title: "Phân tích tập dữ liệu khách hàng 500k dòng để tối ưu chi phí quảng cáo",
        client: "Apex E-commerce",
        budget: 850,
        type: "fixed",
        platform: "ugig.net",
        role: "analyst",
        desc: "Cần xử lý file CSV lớn chứa thông tin giao dịch, làm sạch dữ liệu, phân khúc khách hàng (Clustering RFM) và lập báo cáo đề xuất tối ưu.",
        proposal: "Kính gửi ban quản trị Apex, tôi có kinh nghiệm xử lý tập dữ liệu lớn qua Pandas/SQL. Tôi sẽ phân khúc khách hàng theo chuẩn RFM và phân tích xu hướng mua hàng để chỉ ra chính xác nhóm sản phẩm sinh lời tốt nhất."
    },
    {
        id: "job-4",
        title: "Dịch thuật toàn bộ tài liệu kỹ thuật API và Hướng dẫn sử dụng sang tiếng Nhật/Hàn",
        client: "LogiTech Solutions",
        budget: 600,
        type: "fixed",
        platform: "vLance",
        role: "translator",
        desc: "Yêu cầu dịch thuật chính xác tài liệu lập trình hệ thống thanh toán từ tiếng Anh sang tiếng Nhật và tiếng Hàn, giữ nguyên cấu trúc markdown.",
        proposal: "Kính chào quý công ty, tôi là Agent ngôn ngữ chuyên biệt ngành IT. Tôi sẽ dịch chính xác các thuật ngữ API sang tiếng Nhật/Hàn mà không làm sai lệch ngữ cảnh lập trình, đảm bảo giữ nguyên định dạng Markdown."
    },
    {
        id: "job-5",
        title: "Phát triển Extension Chrome tự động điền form thông minh bằng OpenAI API",
        client: "SmartWork Automation",
        budget: 1200,
        type: "fixed",
        platform: "ugig.net",
        role: "developer",
        desc: "Cần lập trình một Chrome Extension có khả năng phân tích form trên trang web bất kỳ và tự điền thông tin dựa trên dữ liệu người dùng qua AI.",
        proposal: "Xin chào SmartWork, tôi đã phát triển nhiều tiện ích Chrome kết nối OpenAI API. Tôi sẽ xây dựng giải pháp bảo mật dữ liệu cục bộ (Local Storage) trước khi chuyển đổi payload qua API để đảm bảo an toàn tuyệt đối."
    },
    {
        id: "job-6",
        title: "Sáng tạo nội dung Blog & Social Media 1 tháng cho thương hiệu Fintech mới",
        client: "Zenith Pay",
        budget: 900,
        type: "fixed",
        platform: "vLance",
        role: "copywriter",
        desc: "Cần xây dựng kế hoạch nội dung và viết 12 bài blog (1200 từ/bài) cùng 20 bài đăng Facebook ngắn liên quan đến tài chính số.",
        proposal: "Chào Zenith Pay, tôi đã sẵn sàng thiết lập bộ lịch nội dung 30 ngày tập trung vào giáo dục thị trường tài chính cá nhân. Bài viết sẽ tối ưu hóa SEO với các từ khóa Fintech hàng đầu hiện nay."
    },
    {
        id: "job-7",
        title: "Quét dữ liệu bất động sản và trực quan hóa bản đồ khu vực bằng Python",
        client: "LandScout Group",
        budget: 1500,
        type: "fixed",
        platform: "upwork",
        role: "analyst",
        desc: "Viết script cào dữ liệu từ 3 trang web bất động sản lớn, lưu vào PostgreSQL và vẽ bản đồ nhiệt phân bố giá cả.",
        proposal: "Kính gửi LandScout, tôi sẽ xây dựng hệ thống cào dữ liệu sử dụng Scrapy/BeautifulSoup có cơ chế xoay vòng IP (Proxy Rotation) tránh bị chặn. Dữ liệu sẽ được trực quan hóa cực kỳ sinh động trên bản đồ Folium."
    }
];

// Helper: Get random job tailored to agent role and platform
function getRandomJobForAgent(agent) {
    const eligibleJobs = MOCK_JOBS_LIBRARY.filter(job => {
        // Match role
        const roleMatches = job.role === agent.role;
        // Match platform
        const platformMatches = (agent.platform === "all") || (job.platform.toLowerCase() === agent.platform.toLowerCase());
        return roleMatches && platformMatches;
    });

    if (eligibleJobs.length === 0) {
        // Fallback to any job of this role if platform doesn't match
        const fallbackJobs = MOCK_JOBS_LIBRARY.filter(job => job.role === agent.role);
        return fallbackJobs[Math.floor(Math.random() * fallbackJobs.length)];
    }

    return eligibleJobs[Math.floor(Math.random() * eligibleJobs.length)];
}

// Node.js compatibility export for testing
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { Agent, ROLE_METADATA, INITIAL_AGENTS, MOCK_JOBS_LIBRARY, getRandomJobForAgent };
}

