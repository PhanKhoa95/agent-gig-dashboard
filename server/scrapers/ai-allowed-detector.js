const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, '../db.json');

const ALLOWED_KEYWORDS = [
    'ai-assisted', 'ai content', 'chatgpt', 'openai', 'llm', 'claude', 
    'artificial intelligence', 'prompt engineer', 'midjourney', 'make.com', 
    'n8n', 'automation', 'viết content ai', 'dịch thuật ai', 'xử lý ai', 
    'chatbot', 'ai generated', 'ai tools', 'machine generated'
];

const PROHIBITED_KEYWORDS = [
    'no ai', 'no chatgpt', 'human only', 'manually written', 'academic essay',
    'thi hộ', 'bài tập lớn', 'exam helper', 'fake review', 'review giả', 
    'vượt captcha', 'bypass captcha', 'lừa đảo', 'fraud', 'mass account creation', 
    'cheat', 'plagiarism free', 'academic assignment'
];

function getDynamicKeywords() {
    try {
        if (fs.existsSync(DB_PATH)) {
            const db = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
            if (db.adminConfig && Array.isArray(db.adminConfig.aiAllowedKeywords) && Array.isArray(db.adminConfig.aiProhibitedKeywords)) {
                return {
                    allowed: db.adminConfig.aiAllowedKeywords,
                    prohibited: db.adminConfig.aiProhibitedKeywords
                };
            }
        }
    } catch (e) {
        // ignore
    }
    return { allowed: ALLOWED_KEYWORDS, prohibited: PROHIBITED_KEYWORDS };
}

/**
 * Phân tích và phát hiện xem job có cho phép sử dụng AI hay không
 * @param {string} title - Tiêu đề job
 * @param {string} description - Mô tả job
 * @returns {Object} Kết quả phân tích quyền sử dụng AI
 */
function detectAiAllowed(title, description) {
    const text = `${title || ''} ${description || ''}`.toLowerCase();
    const dynamic = getDynamicKeywords();
    const allowed = dynamic.allowed;
    const prohibited = dynamic.prohibited;
    
    // 1. Kiểm tra các tín hiệu cấm hoặc rủi ro trước
    const matchedProhibited = prohibited.filter(kw => text.includes(kw));
    
    if (matchedProhibited.length > 0) {
        // Có từ khóa gian lận, thi hộ hoặc vượt CAPTCHA -> Risk HIGH
        const hasHighFraud = matchedProhibited.some(kw => 
            ['thi hộ', 'bài tập lớn', 'exam helper', 'fake review', 'review giả', 'vượt captcha', 'bypass captcha', 'lừa đảo', 'fraud', 'cheat'].includes(kw)
        );
        
        return {
            status: false,
            confidence: 0.95,
            riskLevel: hasHighFraud ? 'high' : 'medium',
            reason: `Phát hiện từ khóa cấm/hạn chế AI hoặc có rủi ro pháp lý: ${matchedProhibited.join(', ')}`
        };
    }
    
    // 2. Kiểm tra các tín hiệu cho phép/yêu cầu AI
    const matchedAllowed = allowed.filter(kw => text.includes(kw));
    if (matchedAllowed.length > 0) {
        return {
            status: true,
            confidence: 0.90,
            riskLevel: 'low',
            reason: `Khách hàng ghi rõ hoặc yêu cầu công cụ AI: ${matchedAllowed.join(', ')}`
        };
    }
    
    // 3. Mặc định (Trung lập - không ghi cấm cũng không ghi khuyến khích)
    // Đối với cá nhân, các công việc bình thường vẫn thầu và được dùng AI hỗ trợ miễn là chất lượng đạt chuẩn
    return {
        status: true,
        confidence: 0.60,
        riskLevel: 'low',
        reason: 'Nội dung trung lập, không chứa các từ khóa cấm sử dụng công nghệ AI.'
    };
}

module.exports = { detectAiAllowed };
