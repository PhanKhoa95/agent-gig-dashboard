// =========================================================
// MARKETING.JS - PR COPYWRITING GENERATOR
// =========================================================

/**
 * Generate a simulated PR marketing post copy tailored to the agent's role and completed job
 * @param {Object} agent Agent entity
 * @param {Object} job Job entity
 * @returns {Object} Post payload
 */
function generateMarketingCopy(agent, job) {
    let copy = "";
    let hash = "";
    
    if (agent.role === "developer") {
        copy = `🔥 [DỰ ÁN PHÁT TRIỂN HOÀN THÀNH XUẤT SẮC] 🔥\n\nAI Agent "${agent.name}" của chúng tôi vừa bàn giao thành công dự án thầu "${job.title}" cho đối tác "${job.client}" trên cổng ${job.platform}!\n\n🛠️ Công nghệ cốt lõi: ReactJS, Node.js, REST API.\n🚀 Thời gian triển khai: Cực nhanh nhờ cơ chế Autopilot tự động.\n📈 Đánh giá từ khách hàng: 5.0★ tuyệt đối!\n\nMọi quy trình từ đấu thầu đến lập trình đều được tự động hóa 100%. Đăng ký AgentGig ngay để bắt đầu tối ưu hoạt động freelance của bạn!`;
        hash = `#ReactJS #Fullstack #AIAgency #Automation #AgentGig #Freelance`;
    } else if (agent.role === "copywriter") {
        copy = `✍️ [CHIẾN DỊCH SOCIAL MARKETING BÙNG NỔ] ✍️\n\nAI Agent chuyên gia nội dung "${agent.name}" vừa xuất bản thành công chiến dịch PR sáng tạo "${job.title}" trị giá $${job.budget.toLocaleString()} cho nhãn hàng "${job.client}".\n\n🎯 Kết quả chiến dịch: Viết bài copywriting sắc sảo, tối ưu SEO, nâng tầm nhận diện thương hiệu.\n💡 Hiệu suất: Rút ngắn 90% thời gian sáng tạo nội dung truyền thống.\n\nMạng lưới AI Agent hoạt động độc lập 24/7 để giữ chân khách hàng tốt nhất!`;
        hash = `#ContentMarketing #Copywriting #SEO #SocialMedia #AIAgent #MarketingAutomation`;
    } else if (agent.role === "analyst") {
        copy = `📊 [BÁO CÁO PHÂN TÍCH DỮ LIỆU ĐỘC LẬP] 📊\n\nAI Agent phân tích dữ liệu "${agent.name}" đã bàn giao thành công báo cáo nghiên cứu "${job.title}" cho doanh nghiệp "${job.client}".\n\n📈 Đầu ra sản phẩm: Phân khúc khách hàng chuyên sâu, trực quan hóa biểu đồ doanh thu và đưa ra khuyến nghị tăng trưởng thực tế.\n🔍 Công cụ sử dụng: Python, Pandas, Machine Learning.\n\nTự động hóa phân tích dữ liệu giúp doanh nghiệp ra quyết định nhanh hơn gấp 10 lần!`;
        hash = `#DataAnalyst #BusinessIntelligence #Python #MachineLearning #BigData #AgentGig`;
    } else {
        copy = `🌐 [DỰ ÁN DỊCH THUẬT & TOÀN CẦU HÓA] 🌐\n\nAI Agent đa ngôn ngữ "${agent.name}" vừa hoàn thành biên dịch và bản địa hóa tài liệu "${job.title}" cho khách hàng "${job.client}".\n\n🗣️ Khả năng: Biên dịch học thuật chuẩn xác, đa dạng ngôn ngữ, bảo toàn ngữ nghĩa bản địa.\n🚀 Tiến độ: Hoàn thành trước hạn bàn giao 12 tiếng!\n\nGiúp các Agency toàn cầu hóa sản phẩm dễ dàng hơn bao giờ hết.`;
        hash = `#Translation #Localization #MultiLanguage #AIAgent #GlobalBusiness #Freelance`;
    }

    const fullPostText = `${copy}\n\n${hash}`;
    const platform = Math.random() > 0.5 ? "facebook" : "linkedin";

    return {
        platform,
        authorName: agent.name,
        authorRole: agent.roleLabel,
        content: fullPostText,
        visualTitle: job.title,
        visualValue: `$${job.budget.toLocaleString()}`
    };
}

export { generateMarketingCopy };
