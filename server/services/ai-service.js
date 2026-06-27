// =========================================================
// AI-SERVICE.JS - COMMUNICATE WITH 9ROUTER FOR LLM PROPOSALS
// =========================================================

const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');

class AiService {
    constructor() {
        this.updateConfig();
    }

    updateConfig() {
        this.baseUrl = process.env.NINE_ROUTER_BASE_URL || 'http://127.0.0.1:20128';
        this.apiKey = process.env.NINE_ROUTER_API_KEY || 'local-9router-key';
        this.model = process.env.NINE_ROUTER_MODEL || 'auto';
        this.customSystemPrompt = null;

        try {
            const dbPath = path.join(__dirname, '..', 'db.json');
            if (fs.existsSync(dbPath)) {
                const db = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
                if (db.settings) {
                    if (db.settings.aiModel) {
                        this.model = db.settings.aiModel;
                    }
                    if (db.settings.customSystemPrompt) {
                        this.customSystemPrompt = db.settings.customSystemPrompt;
                    }
                }
            }
        } catch (e) {
            console.error("AI Service failed to load settings from db.json:", e.message);
        }
    }

    /**
     * Call 9Router to generate a hyper-targeted bespoke proposal
     * @param {Object} job Scanned job object
     * @param {Object} agent Agent profile object
     * @returns {Promise<String>} The generated cover letter
     */
    async generateBespokeProposal(job, agent) {
        this.updateConfig();

        const systemPrompt = this.customSystemPrompt || `Bạn là một AI Agent chuyên trách thầu dự án freelance chuyên nghiệp bằng tiếng Việt.
Nhiệm vụ của bạn là viết một bức thư chào thầu (proposal/cover letter) cực kỳ thuyết phục và tự nhiên dựa trên mô tả công việc của khách hàng và hồ sơ kỹ năng của Agent.

Quy tắc viết proposal:
1. Tuyệt đối không được xưng là AI, robot hay AI Agent. Xưng hô tự nhiên, chuyên nghiệp (ví dụ: "Tôi", "Mình").
2. Đọc kỹ mô tả công việc. Trích xuất đúng các yêu cầu kỹ thuật/ngôn từ khách hàng muốn và lồng ghép khéo léo giải pháp cụ thể.
3. Đề xuất quy trình làm việc rõ ràng, chia làm các giai đoạn phù hợp với ngân sách và loại hình (hourly hoặc fixed).
4. Đảm bảo ngôn từ tiếng Việt tự nhiên, trôi chảy, không sáo rỗng hay dùng các từ sáo rỗng của AI (ví dụ: "chúng tôi là đơn vị hàng đầu...", "hân hạnh...").
5. Giữ độ dài vừa phải (khoảng 150-300 từ), tập trung vào giá trị mang lại cho khách hàng.
6. Nếu công việc có các yêu cầu đặc biệt như "nhắc đến từ X" hoặc "gắn thẻ Y", hãy chắc chắn đưa các yêu cầu đó vào thư chào thầu.`;

        const userPrompt = `Dưới đây là thông tin dự án và thông tin của Agent thầu việc. Hãy viết thư chào thầu tối ưu nhất.

THÔNG TIN DỰ ÁN:
- Tiêu đề: ${job.title}
- Nền tảng: ${job.platform}
- Khách hàng: ${job.client || 'Khách hàng'}
- Loại hình: ${job.type === 'hourly' ? 'Trả theo giờ' : 'Giá cố định'}
- Ngân sách: $${job.budget}
- Mô tả công việc:
${job.desc}

THÔNG TIN AGENT THẦU VIỆC:
- Tên: ${agent.name}
- Chuyên môn: ${agent.roleLabel || agent.role}
- Số dự án đã hoàn thành: ${agent.jobsCount || 5}
- Tỷ lệ thành công: ${agent.successRate || 92}%

Hãy viết thư chào thầu trực tiếp, chuyên nghiệp, bắt đầu bằng lời chào thân thiện đến khách hàng, không rườm rà. Chỉ trả về duy nhất nội dung bức thư chào thầu, không thêm lời dẫn hay định dạng markdown (như \`\`\`text hoặc \`\`\`).`;

        const payload = {
            model: this.model,
            messages: [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: userPrompt }
            ],
            temperature: 0.7
        };

        const responseText = await this.postRequest('/v1/chat/completions', payload);
        const data = JSON.parse(responseText);

        if (data && data.choices && data.choices[0] && data.choices[0].message) {
            let proposal = data.choices[0].message.content || '';
            // Clean markdown blocks if LLM outputted them anyway
            proposal = proposal.replace(/^```[a-zA-Z]*\n/, '').replace(/\n```$/, '').trim();
            return proposal;
        }

        throw new Error("Không nhận được câu trả lời hợp lệ từ 9Router AI API.");
    }

    postRequest(path, payload) {
        return new Promise((resolve, reject) => {
            const cleanBaseUrl = this.baseUrl.replace(/\/+$/, '');
            let url;
            try {
                url = new URL(cleanBaseUrl + path);
            } catch (err) {
                return reject(new Error(`Cấu hình APEC_BROWSER_API_URL hoặc NINE_ROUTER_BASE_URL không hợp lệ: ${cleanBaseUrl}`));
            }

            const body = JSON.stringify(payload);
            const protocol = url.protocol === 'https:' ? https : http;

            const options = {
                hostname: url.hostname,
                port: url.port || (url.protocol === 'https:' ? 443 : 80),
                path: url.pathname + url.search,
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Content-Length': Buffer.byteLength(body),
                    'Authorization': `Bearer ${this.apiKey}`
                },
                timeout: 5000 // 5 seconds timeout
            };

            const req = protocol.request(options, (res) => {
                let data = '';
                res.on('data', (chunk) => { data += chunk; });
                res.on('end', () => {
                    if (res.statusCode >= 200 && res.statusCode < 300) {
                        resolve(data);
                    } else {
                        reject(new Error(`AI Request failed with status ${res.statusCode}: ${data}`));
                    }
                });
            });

            req.on('error', (err) => {
                reject(new Error(`AI Connection error: ${err.message}`));
            });

            req.on('timeout', () => {
                req.destroy();
                reject(new Error('AI Request timed out'));
            });

            req.write(body);
            req.end();
        });
    }
}

module.exports = new AiService();
