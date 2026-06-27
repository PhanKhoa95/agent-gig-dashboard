const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, '../db.json');

const LEVEL_1_KEYWORDS = [
    'translation', 'translator', 'dịch thuật', 'dịch', 'summary', 'summarization', 
    'tóm tắt', 'caption', 'content', 'blog', 'social media', 'viết bài', 'slide', 
    'powerpoint', 'presentation', 'excel', 'spreadsheet', 'data clean', 'làm sạch dữ liệu',
    'product description', 'mô tả sản phẩm', 'research', 'nghiên cứu', 'data entry',
    'nhập liệu'
];

function getDynamicLevel1Keywords() {
    try {
        if (fs.existsSync(DB_PATH)) {
            const db = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
            if (db.adminConfig && Array.isArray(db.adminConfig.level1Keywords)) {
                return db.adminConfig.level1Keywords;
            }
        }
    } catch (e) {
        // ignore
    }
    return LEVEL_1_KEYWORDS;
}

/**
 * Tính toán điểm cơ hội thầu (Job Score) dựa trên thang điểm 100
 * @param {Object} job - Thông tin job đã chuẩn hóa sơ bộ
 * @param {Object} aiAllowed - Kết quả từ bộ phát hiện quyền sử dụng AI
 * @returns {Object} Điểm chi tiết và tổng điểm
 */
function scoreJob(job, aiAllowed) {
    const text = `${job.title || ''} ${job.desc || job.description || ''}`.toLowerCase();
    
    // 1. Phạt lập tức nếu phát hiện cấm AI hoặc rủi ro pháp lý cao (Gian lận, thi hộ, CAPTCHA)
    if (!aiAllowed.status || aiAllowed.riskLevel === 'high') {
        return {
            total: 0,
            breakdown: {
                aiAllowed: 0,
                technicalFit: 0,
                clarity: 0,
                budget: 0,
                deadline: 0,
                communication: 0,
                risk: 0
            },
            reason: 'Bị loại bỏ do cấm sử dụng AI hoặc có nguy cơ gian lận/rủi ro cao.'
        };
    }
    
    let scoreAiAllowed = 10; // Trung lập mặc định
    if (aiAllowed.reason.includes('yêu cầu công cụ AI') || aiAllowed.reason.includes('ghi rõ')) {
        scoreAiAllowed = 20; // Khách khuyến khích AI
    }
    
    // 2. Chuyên môn/Độ phù hợp của AI (AI xử lý được nhanh)
    let scoreTechnicalFit = 10; // Mặc định trung bình cho các việc lập trình/viết chatbot phức tạp
    const activeLevel1 = getDynamicLevel1Keywords();
    const matchesLevel1 = activeLevel1.some(kw => text.includes(kw));
    if (matchesLevel1) {
        scoreTechnicalFit = 20; // Thuộc nhóm Cấp 1 dễ giao phó AI và sửa lỗi nhanh
    }
    
    // 3. Độ rõ ràng của mô tả công việc (Clarity)
    const descLength = (job.desc || job.description || '').length;
    let scoreClarity = 3;
    if (descLength > 250) {
        scoreClarity = 15;
    } else if (descLength > 100) {
        scoreClarity = 8;
    }
    
    // 4. Ngân sách tốt (Budget)
    const budget = Number(job.budget || 0);
    let scoreBudget = 2;
    if (budget >= 500) {
        scoreBudget = 15;
    } else if (budget >= 200) {
        scoreBudget = 10;
    } else if (budget >= 50) {
        scoreBudget = 5;
    }
    
    // 5. Deadline hợp lý (Mặc định cho MVP)
    const scoreDeadline = 10;
    
    // 6. Ít cần trao đổi (Mặc định cho MVP)
    const scoreCommunication = 10;
    
    // 7. Điểm rủi ro (Risk)
    let scoreRisk = 10;
    if (aiAllowed.riskLevel === 'medium') {
        scoreRisk = 5; // Trừ điểm nếu có cảnh báo rủi ro vừa phải
    }
    
    const total = scoreAiAllowed + scoreTechnicalFit + scoreClarity + scoreBudget + scoreDeadline + scoreCommunication + scoreRisk;
    
    return {
        total: Math.min(100, total),
        breakdown: {
            aiAllowed: scoreAiAllowed,
            technicalFit: scoreTechnicalFit,
            clarity: scoreClarity,
            budget: scoreBudget,
            deadline: scoreDeadline,
            communication: scoreCommunication,
            risk: scoreRisk
        },
        reason: `Chấm điểm hoàn tất: AI Fit = ${scoreAiAllowed}, Tech Fit = ${scoreTechnicalFit}, Clarity = ${scoreClarity}, Budget = ${scoreBudget}, Risk = ${scoreRisk}`
    };
}

module.exports = { scoreJob };
