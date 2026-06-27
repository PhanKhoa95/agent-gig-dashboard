// =========================================================
// PROPOSAL-GENERATOR.JS - Trình tạo đề xuất thầu tự động
// Tạo proposal chuyên nghiệp bằng tiếng Việt
// với nhiều template biến thể cho từng vai trò
// =========================================================

const aiService = require('../services/ai-service');

// ===================== TEMPLATE DEVELOPER (5+ biến thể) =====================

const DEVELOPER_TEMPLATES = [
    // Template 1: Tập trung kinh nghiệm kỹ thuật
    (job, agent) => `Kính gửi ${job.client},

Tôi là ${agent.name}, chuyên gia phát triển phần mềm với hơn ${agent.jobsCount || 5} dự án hoàn thành xuất sắc trên nền tảng ${job.platform}. Tôi rất quan tâm đến dự án "${job.title}" của quý khách.

Với kinh nghiệm chuyên sâu về ${_extractTechStack(job.desc)}, tôi tự tin có thể mang lại giải pháp kỹ thuật tối ưu nhất. Tôi đã phát triển nhiều hệ thống tương tự với tỷ lệ hoàn thành đúng hạn đạt ${agent.successRate || 92}%.

Phương pháp tiếp cận của tôi:
• Phân tích kỹ yêu cầu và thiết kế kiến trúc trước khi code
• Phát triển theo mô hình Agile với báo cáo tiến độ hàng ngày
• Code sạch, có documentation và unit tests đầy đủ
• Hỗ trợ kỹ thuật miễn phí 30 ngày sau bàn giao

${_budgetNote(job)}

Trân trọng,
${agent.name}`,

    // Template 2: Tập trung giải pháp cụ thể
    (job, agent) => `Xin chào ${job.client},

Sau khi đọc kỹ yêu cầu dự án "${job.title}", tôi nhận thấy đây chính xác là lĩnh vực chuyên môn của tôi. ${agent.name} - ${agent.roleLabel || 'Full-stack Developer'} với ${agent.jobsCount || 5}+ dự án thành công.

Tôi đề xuất giải pháp kỹ thuật sau:
1. Giai đoạn 1 (2-3 ngày): Phân tích yêu cầu, thiết kế wireframe và kiến trúc hệ thống
2. Giai đoạn 2 (5-7 ngày): Phát triển chức năng chính với ${_extractTechStack(job.desc)}
3. Giai đoạn 3 (2-3 ngày): Testing, tối ưu hiệu năng và bàn giao

Sản phẩm bàn giao bao gồm:
✓ Source code có cấu trúc rõ ràng và tài liệu kỹ thuật
✓ Hướng dẫn cài đặt và vận hành chi tiết
✓ Warranty kỹ thuật 30 ngày

${_budgetNote(job)}

Rất mong được hợp tác!
${agent.name}`,

    // Template 3: Tập trung portfolio và thành tích
    (job, agent) => `Kính gửi đội ngũ ${job.client},

Tôi là ${agent.name}, lập trình viên chuyên nghiệp đang hoạt động trên ${job.platform}. Dự án "${job.title}" hoàn toàn phù hợp với bộ kỹ năng và kinh nghiệm của tôi.

THÀNH TÍCH NỔI BẬT:
• Tổng thu nhập: $${(agent.earnings || 5000).toLocaleString()} từ ${agent.jobsCount || 5} dự án
• Tỷ lệ hoàn thành xuất sắc: ${agent.successRate || 92}%
• Đánh giá trung bình: 4.9/5.0 ★
• Chuyên môn: ${_extractTechStack(job.desc)}

Tôi cam kết giao sản phẩm chất lượng cao, đúng deadline, với code base có thể mở rộng và bảo trì dễ dàng. Tôi sẵn sàng bắt đầu ngay hôm nay.

${_budgetNote(job)}

Trân trọng,
${agent.name}`,

    // Template 4: Ngắn gọn, chuyên nghiệp
    (job, agent) => `Xin chào ${job.client},

${agent.name} xin gửi lời chào. Tôi đã xem qua yêu cầu dự án "${job.title}" và muốn chia sẻ một vài điểm:

→ Tôi có kinh nghiệm trực tiếp với ${_extractTechStack(job.desc)}
→ ${agent.jobsCount || 5} dự án tương tự đã hoàn thành trên các nền tảng freelance
→ Thời gian phản hồi tin nhắn: dưới 2 giờ trong giờ làm việc
→ Sẵn sàng demo hoặc pair-programming để chứng minh năng lực

Tôi có thể bắt đầu trong vòng 24 giờ và cam kết cập nhật tiến độ hàng ngày.

${_budgetNote(job)}

Best regards,
${agent.name}`,

    // Template 5: Tập trung vào giá trị mang lại
    (job, agent) => `Kính gửi ${job.client},

Khi đọc mô tả dự án "${job.title}", tôi nhận thấy 3 thách thức chính mà quý khách đang đối mặt. Với tư cách là ${agent.roleLabel || 'Full-stack Developer'}, tôi muốn chia sẻ cách tiếp cận giải quyết:

🎯 Thách thức 1: Kiến trúc hệ thống phù hợp
→ Giải pháp: Thiết kế modular, dễ mở rộng, sử dụng ${_extractTechStack(job.desc)}

🎯 Thách thức 2: Hiệu năng và trải nghiệm người dùng
→ Giải pháp: Tối ưu rendering, lazy loading, caching thông minh

🎯 Thách thức 3: Bảo trì và mở rộng trong tương lai
→ Giải pháp: Clean code, CI/CD pipeline, documentation đầy đủ

Tổng cộng ${agent.jobsCount || 5} dự án thành công với rating ${agent.successRate || 92}% đã giúp tôi xây dựng quy trình phát triển hiệu quả.

${_budgetNote(job)}

Rất mong nhận được phản hồi từ quý khách!
${agent.name}`,

    // Template 6: Phong cách startup/năng động  
    (job, agent) => `Hey ${job.client}! 👋

${agent.name} đây. Tôi vừa phát hiện dự án "${job.title}" và thấy cực kỳ hứng thú!

Lý do tôi là lựa chọn phù hợp:
✨ ${agent.jobsCount || 5}+ dự án freelance thành công (${agent.successRate || 92}% positive rating)
✨ Thành thạo ${_extractTechStack(job.desc)}
✨ Giao tiếp minh bạch, cập nhật tiến độ daily
✨ Code quality first - luôn đi kèm tests và docs

Tôi tin rằng với kinh nghiệm và sự đam mê công nghệ, tôi có thể biến ý tưởng của bạn thành sản phẩm thực tế một cách nhanh chóng và chất lượng.

${_budgetNote(job)}

Let's build something awesome! 🚀
${agent.name}`
];

// ===================== TEMPLATE COPYWRITER (5+ biến thể) =====================

const COPYWRITER_TEMPLATES = [
    // Template 1: Tập trung conversion
    (job, agent) => `Kính gửi ${job.client},

Tôi là ${agent.name}, chuyên gia viết nội dung chuyển đổi cao với ${agent.jobsCount || 4} dự án hoàn thành trên ${job.platform}. Dự án "${job.title}" hoàn toàn nằm trong vùng chuyên môn của tôi.

Phương pháp viết của tôi dựa trên công thức AIDA (Attention → Interest → Desire → Action), kết hợp với nghiên cứu từ khóa SEO để tối ưu khả năng tiếp cận. Tôi đã giúp nhiều khách hàng tăng tỷ lệ chuyển đổi trung bình 25-40% nhờ nội dung copy chất lượng.

Quy trình làm việc:
1. Nghiên cứu đối tượng mục tiêu và đối thủ cạnh tranh
2. Xây dựng content brief và outline chi tiết
3. Viết bản nháp đầu tiên trong 48 giờ
4. Chỉnh sửa tối đa 3 lần dựa trên feedback

${_budgetNote(job)}

Trân trọng,
${agent.name}`,

    // Template 2: Tập trung storytelling
    (job, agent) => `Xin chào ${job.client},

"Mỗi thương hiệu đều có một câu chuyện đáng được kể." - Đó là triết lý làm việc của ${agent.name}.

Tôi đã đọc yêu cầu dự án "${job.title}" và ngay lập tức hình dung được hướng tiếp cận nội dung phù hợp. Với ${agent.jobsCount || 4} dự án copywriting/content thành công, tôi hiểu rõ cách biến ý tưởng thô thành nội dung thu hút và thuyết phục.

NĂNG LỰC CHUYÊN MÔN:
• Viết content SEO-friendly với keyword research chuyên sâu
• Storytelling thương hiệu và copywriting quảng cáo
• Email marketing sequences với open rate tối ưu
• Social media content (Facebook, LinkedIn, TikTok scripts)

Tôi cam kết nội dung sáng tạo, đúng tone-of-voice thương hiệu và luôn deliver đúng hạn.

${_budgetNote(job)}

Best,
${agent.name}`,

    // Template 3: Data-driven copywriting
    (job, agent) => `Kính gửi đội ngũ ${job.client},

${agent.name} - ${agent.roleLabel || 'AI Copywriter'} chuyên nghiệp xin được gửi đề xuất cho dự án "${job.title}".

Khác với copywriter thông thường, tôi áp dụng phương pháp data-driven:
📊 Phân tích competitor content trước khi viết
📊 A/B testing headline và CTA
📊 Tối ưu readability score (Flesch-Kincaid)
📊 SEO on-page optimization cho mọi bài viết

KẾT QUẢ ĐÃ ĐẠT ĐƯỢC:
• ${agent.jobsCount || 4} dự án hoàn thành | Rating: ${agent.successRate || 86}%
• Tổng thu nhập: $${(agent.earnings || 1650).toLocaleString()}
• Tăng trung bình 30% organic traffic cho khách hàng

Tôi sẵn sàng gửi mẫu viết thử (free sample) để quý khách đánh giá chất lượng.

${_budgetNote(job)}

Trân trọng,
${agent.name}`,

    // Template 4: Ngắn gọn, thân thiện
    (job, agent) => `Hi ${job.client},

Tôi là ${agent.name}, và tôi rất hào hứng với dự án "${job.title}"!

3 lý do nên chọn tôi:
1️⃣ Chuyên môn đúng ngách - ${agent.roleLabel || 'Copywriter'} với ${agent.jobsCount || 4}+ dự án thành công
2️⃣ Tốc độ nhanh - Bản nháp đầu tiên trong vòng 24-48 giờ
3️⃣ Chất lượng cao - ${agent.successRate || 86}% positive reviews từ clients

Tôi viết content theo phong cách conversational, dễ đọc và tối ưu conversion. Mỗi bài viết đều được research kỹ lưỡng và proofread cẩn thận.

${_budgetNote(job)}

Mong sớm nhận được phản hồi!
${agent.name}`,

    // Template 5: Premium/chuyên nghiệp cao cấp
    (job, agent) => `Kính gửi Ban Lãnh đạo ${job.client},

Với tư cách là ${agent.roleLabel || 'AI Copywriter & Marketer'} chuyên nghiệp, tôi xin phép gửi đề xuất hợp tác cho dự án "${job.title}".

PHẠM VI DỊCH VỤ ĐỀ XUẤT:
━━━━━━━━━━━━━━━━━━━━━━━━━━
✦ Nghiên cứu thị trường và đối tượng mục tiêu
✦ Xây dựng content strategy và editorial calendar
✦ Sáng tạo nội dung chất lượng cao, đúng brand voice
✦ Tối ưu SEO và conversion rate
✦ Báo cáo hiệu quả nội dung sau 2 tuần

HỒ SƠ NĂNG LỰC:
━━━━━━━━━━━━━━━━━━━━━━━━━━
• Kinh nghiệm: ${agent.jobsCount || 4}+ dự án trên ${job.platform}
• Tỷ lệ thành công: ${agent.successRate || 86}%
• Chuyên ngành: Content Marketing, SEO Copywriting, Email Sequences

${_budgetNote(job)}

Kính bút,
${agent.name}`,

    // Template 6: Creative/sáng tạo
    (job, agent) => `${job.client} ơi,

Bạn biết điều gì khiến nội dung tốt trở thành nội dung TUYỆT VỜI không? 
→ Sự thấu hiểu sâu sắc về khách hàng mục tiêu.

Tôi là ${agent.name}, và đó chính xác là thế mạnh của tôi trong ${agent.jobsCount || 4}+ dự án "${job.title}".

Mỗi dòng copy tôi viết đều được thiết kế để:
🎯 Thu hút sự chú ý trong 3 giây đầu tiên
🎯 Kích thích cảm xúc và tạo sự đồng cảm  
🎯 Dẫn dắt đến hành động cụ thể (CTA)

Tôi không chỉ viết - tôi kể câu chuyện mà khách hàng của bạn muốn nghe.

${_budgetNote(job)}

Cùng tạo nên điều tuyệt vời nhé! ✨
${agent.name}`
];

// ===================== TEMPLATE ANALYST (5+ biến thể) =====================

const ANALYST_TEMPLATES = [
    // Template 1: Chuyên sâu kỹ thuật
    (job, agent) => `Kính gửi ${job.client},

Tôi là ${agent.name}, ${agent.roleLabel || 'Data Analyst & Researcher'} với kinh nghiệm xử lý ${agent.jobsCount || 4}+ dự án phân tích dữ liệu phức tạp. Dự án "${job.title}" rất phù hợp với chuyên môn của tôi.

NĂNG LỰC KỸ THUẬT:
• Python (Pandas, NumPy, Scikit-learn, Matplotlib, Seaborn)
• SQL (PostgreSQL, MySQL, BigQuery)
• Visualization (Tableau, Power BI, D3.js)
• Statistical Analysis & Machine Learning cơ bản

QUY TRÌNH LÀM VIỆC:
1. Thu thập và làm sạch dữ liệu (Data Cleaning & EDA)
2. Phân tích thống kê và tìm kiếm insights
3. Xây dựng mô hình dự đoán (nếu cần)
4. Trực quan hóa và lập báo cáo chi tiết
5. Đề xuất hành động cụ thể dựa trên data

${_budgetNote(job)}

Trân trọng,
${agent.name}`,

    // Template 2: Tập trung business insights
    (job, agent) => `Xin chào ${job.client},

Dữ liệu chỉ là con số - insight mới là giá trị thực sự. Tôi là ${agent.name}, và tôi chuyên biến dữ liệu thô thành quyết định kinh doanh thông minh.

Với dự án "${job.title}", tôi đề xuất phương pháp tiếp cận:

📊 GIAI ĐOẠN 1: Khám phá dữ liệu (1-2 ngày)
→ EDA, data profiling, xác định quality issues

📊 GIAI ĐOẠN 2: Phân tích chuyên sâu (3-5 ngày)
→ Statistical testing, segmentation, correlation analysis

📊 GIAI ĐOẠN 3: Báo cáo & Đề xuất (1-2 ngày)
→ Dashboard tương tác, executive summary, action plan

THÀNH TÍCH:
• ${agent.jobsCount || 4} dự án | ${agent.successRate || 89}% positive rating
• Tổng thu nhập: $${(agent.earnings || 2700).toLocaleString()}

${_budgetNote(job)}

Rất mong được hợp tác!
${agent.name}`,

    // Template 3: Research-focused
    (job, agent) => `Kính gửi đội ngũ ${job.client},

${agent.name} xin gửi lời chào. Là một ${agent.roleLabel || 'Data Analyst'} có ${agent.jobsCount || 4}+ năm kinh nghiệm, tôi đặc biệt quan tâm đến dự án "${job.title}".

Điểm khác biệt của tôi so với các analyst khác:
✓ Không chỉ phân tích - mà còn đặt câu hỏi đúng
✓ Kết hợp quantitative và qualitative research
✓ Báo cáo trình bày rõ ràng, dễ hiểu cho non-technical stakeholders
✓ Luôn kèm theo actionable recommendations

Công cụ thường dùng: Python, R, SQL, Excel Advanced, Tableau, Power BI

Tôi có thể cung cấp sample report từ các dự án trước để quý khách đánh giá chất lượng phân tích.

${_budgetNote(job)}

Best regards,
${agent.name}`,

    // Template 4: Ngắn gọn hiệu quả
    (job, agent) => `Hi ${job.client},

${agent.name} - ${agent.roleLabel || 'Data Analyst'} | ${agent.jobsCount || 4}+ projects | ${agent.successRate || 89}% success rate.

Dự án "${job.title}" → Tôi có thể giúp.

Deliverables cam kết:
📈 Cleaned & structured dataset
📈 Statistical analysis report
📈 Interactive visualization/dashboard
📈 Executive summary với recommendations

Timeline: 5-7 ngày làm việc
Revision: Tối đa 2 lần chỉnh sửa miễn phí

${_budgetNote(job)}

Ready to start immediately.
${agent.name}`,

    // Template 5: Enterprise/professional
    (job, agent) => `Kính gửi Ban Quản trị ${job.client},

Tôi, ${agent.name}, trân trọng gửi đề xuất dịch vụ phân tích dữ liệu cho dự án "${job.title}".

═══ ĐỀ XUẤT DỊCH VỤ ═══

Phạm vi công việc:
• Kiểm tra chất lượng dữ liệu và xử lý missing values
• Phân tích mô tả (Descriptive Analytics)
• Phân tích chẩn đoán (Diagnostic Analytics)
• Xây dựng dashboard trực quan
• Lập báo cáo và đề xuất chiến lược

Phương pháp luận:
→ CRISP-DM framework cho quy trình phân tích chuẩn
→ Six Sigma approach cho quality assurance
→ Agile reporting với milestone updates

Hồ sơ năng lực:
→ ${agent.jobsCount || 4} dự án hoàn thành | Rating: ${agent.successRate || 89}%
→ Thu nhập tích lũy: $${(agent.earnings || 2700).toLocaleString()}
→ Chuyên ngành: Business Analytics, Data Mining, Predictive Modeling

${_budgetNote(job)}

Kính bút,
${agent.name}`,

    // Template 6: Problem-solving focused
    (job, agent) => `Chào ${job.client},

Tôi thấy dự án "${job.title}" đặt ra những câu hỏi thú vị mà data có thể trả lời. ${agent.name} đây, với ${agent.jobsCount || 4}+ dự án phân tích dữ liệu thành công.

Cách tôi tiếp cận mỗi dự án:

🔍 BẮT ĐẦU TỪ CÂU HỎI
→ Mục tiêu kinh doanh cụ thể là gì?
→ Ai là người sử dụng kết quả phân tích?

📊 DỮ LIỆU KỂ CHUYỆN
→ Tìm patterns ẩn mà mắt thường không thấy
→ Statistical testing để validate hypotheses

🎯 HÀNH ĐỘNG CỤ THỂ
→ Mỗi insight đi kèm recommendation rõ ràng
→ Priority matrix: quick wins vs long-term strategies

Tôi tin rằng phân tích tốt phải dẫn đến hành động cụ thể - không chỉ là biểu đồ đẹp.

${_budgetNote(job)}

Cùng tìm câu trả lời trong dữ liệu! 📊
${agent.name}`
];

// ===================== HÀM TIỆN ÍCH NỘI BỘ =====================

/**
 * Trích xuất tech stack từ mô tả job
 * @param {string} desc - Mô tả job
 * @returns {string} Tech stack phát hiện được
 */
function _extractTechStack(desc) {
    const techKeywords = [
        'React', 'Node.js', 'JavaScript', 'TypeScript', 'Python',
        'Django', 'Flask', 'Vue.js', 'Angular', 'Next.js',
        'PHP', 'Laravel', 'Ruby', 'Rails', 'Java', 'Spring',
        'Go', 'Rust', 'Swift', 'Kotlin', 'Flutter', 'React Native',
        'AWS', 'Azure', 'GCP', 'Docker', 'Kubernetes',
        'MongoDB', 'PostgreSQL', 'MySQL', 'Redis', 'Firebase',
        'REST API', 'GraphQL', 'WebSocket', 'microservices',
        'HTML', 'CSS', 'Tailwind', 'Bootstrap', 'SASS',
        'Git', 'CI/CD', 'Jenkins', 'GitHub Actions',
        'Pandas', 'NumPy', 'Scikit-learn', 'TensorFlow', 'PyTorch',
        'Tableau', 'Power BI', 'Excel', 'SQL', 'NoSQL',
        'WordPress', 'Shopify', 'WooCommerce', 'Magento'
    ];

    const found = techKeywords.filter(tech => 
        desc.toLowerCase().includes(tech.toLowerCase())
    );

    if (found.length > 0) {
        return found.slice(0, 4).join(', ');
    }

    // Fallback dựa trên role detection
    return 'các công nghệ web hiện đại';
}

/**
 * Tạo ghi chú ngân sách phù hợp
 * @param {Object} job - Job object
 * @returns {string} Ghi chú ngân sách
 */
function _budgetNote(job) {
    if (job.type === 'hourly') {
        return `💰 Mức giá đề xuất: $${job.budget}/giờ (linh hoạt theo phạm vi dự án)`;
    }
    if (job.budget > 0) {
        return `💰 Ngân sách đề xuất: $${job.budget.toLocaleString()} (có thể thương lượng tùy scope)`;
    }
    return `💰 Ngân sách: Linh hoạt theo phạm vi và độ phức tạp của dự án`;
}

// ===================== HÀM CHÍNH =====================

/**
 * Tạo proposal chuyên nghiệp dựa trên vai trò
 * @param {Object} job - Job object đã chuẩn hóa
 * @param {Object} agent - Agent profile
 * @param {Object} options - Tùy chọn
 * @param {number} options.templateIndex - Chỉ định template cụ thể (tùy chọn)
 * @returns {string} Proposal hoàn chỉnh
 */
function generateProposal(job, agent, options = {}) {
    try {
        if (!job || !job.title) {
            throw new Error('Job object không hợp lệ: thiếu title');
        }
        if (!agent || !agent.name) {
            throw new Error('Agent profile không hợp lệ: thiếu name');
        }

        // Chọn bộ templates theo vai trò
        let templates;
        switch (job.role) {
            case 'copywriter':
                templates = COPYWRITER_TEMPLATES;
                break;
            case 'analyst':
                templates = ANALYST_TEMPLATES;
                break;
            case 'developer':
            default:
                templates = DEVELOPER_TEMPLATES;
                break;
        }

        // Chọn template (chỉ định hoặc ngẫu nhiên)
        let templateIndex;
        if (options.templateIndex !== undefined && options.templateIndex >= 0 && options.templateIndex < templates.length) {
            templateIndex = options.templateIndex;
        } else {
            templateIndex = Math.floor(Math.random() * templates.length);
        }

        // Sinh proposal từ template
        const proposal = templates[templateIndex](job, agent);

        console.log(`[PROPOSAL-GEN] ✓ Đã tạo proposal cho "${job.title}" (${job.role}, template #${templateIndex + 1})`);
        
        return proposal;

    } catch (err) {
        console.error(`[PROPOSAL-GEN] ✗ Lỗi tạo proposal: ${err.message}`);
        
        // Fallback proposal đơn giản
        return `Kính gửi ${job.client || 'Quý khách'},\n\nTôi là ${agent.name || 'Agent'}, rất quan tâm đến dự án "${job.title || 'Untitled'}". Với kinh nghiệm chuyên môn phù hợp, tôi tự tin có thể hoàn thành dự án đạt chất lượng cao. Rất mong được hợp tác.\n\nTrân trọng,\n${agent.name || 'Agent'}`;
    }
}

/**
 * Tạo proposal cho nhiều jobs cùng lúc
 * @param {Array<Object>} jobs - Mảng các job objects
 * @param {Object} agent - Agent profile
 * @returns {Array<Object>} Jobs với proposal đã được điền
 */
function generateProposalsForJobs(jobs, agent) {
    if (!Array.isArray(jobs) || jobs.length === 0) {
        return [];
    }

    // Theo dõi template đã dùng để tránh lặp lại liên tiếp
    const usedTemplates = new Set();
    
    return jobs.map(job => {
        // Chọn template chưa dùng gần đây
        let templates;
        switch (job.role) {
            case 'copywriter': templates = COPYWRITER_TEMPLATES; break;
            case 'analyst': templates = ANALYST_TEMPLATES; break;
            default: templates = DEVELOPER_TEMPLATES; break;
        }
        
        let templateIndex;
        const templateKey = `${job.role}`;
        
        // Tìm template chưa dùng
        const availableIndices = [];
        for (let i = 0; i < templates.length; i++) {
            if (!usedTemplates.has(`${templateKey}-${i}`)) {
                availableIndices.push(i);
            }
        }
        
        if (availableIndices.length > 0) {
            templateIndex = availableIndices[Math.floor(Math.random() * availableIndices.length)];
        } else {
            // Reset nếu đã dùng hết
            usedTemplates.clear();
            templateIndex = Math.floor(Math.random() * templates.length);
        }
        
        usedTemplates.add(`${templateKey}-${templateIndex}`);
        
        const proposal = generateProposal(job, agent, { templateIndex });
        return { ...job, proposal };
    });
}

/**
 * Lấy số lượng templates có sẵn cho mỗi vai trò
 * @returns {Object} Số lượng templates theo vai trò
 */
function getTemplateStats() {
    return {
        developer: DEVELOPER_TEMPLATES.length,
        copywriter: COPYWRITER_TEMPLATES.length,
        analyst: ANALYST_TEMPLATES.length,
        total: DEVELOPER_TEMPLATES.length + COPYWRITER_TEMPLATES.length + ANALYST_TEMPLATES.length
    };
}

/**
 * Sinh proposal bằng AI sử dụng 9Router (tự động fallback về template)
 * @param {Object} job - Job object
 * @param {Object} agent - Agent profile
 * @returns {Promise<string>} Proposal hoàn chỉnh
 */
async function generateProposalAI(job, agent) {
    try {
        if (!job || !job.title) {
            throw new Error('Job object không hợp lệ: thiếu title');
        }
        if (!agent || !agent.name) {
            throw new Error('Agent profile không hợp lệ: thiếu name');
        }

        // Gọi dịch vụ AI Service qua 9Router
        console.log(`[PROPOSAL-GEN-AI] Đang sinh proposal AI cho "${job.title}" qua 9Router...`);
        const proposal = await aiService.generateBespokeProposal(job, agent);
        console.log(`[PROPOSAL-GEN-AI] ✓ Đã sinh proposal AI thành công cho "${job.title}"`);
        return proposal;
    } catch (err) {
        console.warn(`[PROPOSAL-GEN-AI] ⚠️ Lỗi khi sinh proposal AI: ${err.message}. Đang rơi về bộ template...`);
        // Fallback sang proposal tĩnh truyền thống
        return generateProposal(job, agent);
    }
}

// ===================== EXPORTS =====================

module.exports = {
    generateProposal,
    generateProposalAI,
    generateProposalsForJobs,
    getTemplateStats,
    // Export nội bộ cho testing
    _extractTechStack,
    _budgetNote,
    DEVELOPER_TEMPLATES,
    COPYWRITER_TEMPLATES,
    ANALYST_TEMPLATES
};
