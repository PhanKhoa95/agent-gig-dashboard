// =========================================================
// RSS-SCRAPER.JS - Module quét dữ liệu việc làm từ RSS feeds
// Lấy danh sách việc làm thực tế từ các nguồn RSS công khai
// =========================================================

const https = require('https');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { detectAiAllowed } = require('./ai-allowed-detector');
const { scoreJob } = require('./job-scorer');

const DB_PATH = path.join(__dirname, '../db.json');

// ===================== CẤU HÌNH RSS FEEDS =====================
// CHÚ Ý: Upwork đã tắt public RSS feeds (trả về HTTP 410 Gone).
// Sử dụng UPWORK_RSS_URL trong .env nếu bạn có feed cá nhân Upwork.
// Các nguồn mặc định bên dưới đều là API/RSS công khai đang hoạt động.

let RSS_FEEDS = [
    // RemoteOK public JSON API (miễn phí, không cần auth)
    {
        url: 'https://remoteok.com/api',
        platform: 'RemoteOK',
        source: 'remoteok-api',
        category: 'remote-jobs',
        isJson: true
    },
    // Arbeitnow public JSON API (việc làm remote quốc tế)
    {
        url: 'https://www.arbeitnow.com/api/job-board-api',
        platform: 'Arbeitnow',
        source: 'arbeitnow-api',
        category: 'remote-international',
        isJson: true
    },
    // We Work Remotely RSS Feed (việc lập trình remote)
    {
        url: 'https://weworkremotely.com/categories/remote-programming-jobs.rss',
        platform: 'WeWorkRemotely',
        source: 'wwr-rss',
        category: 'programming'
    },
    // We Work Remotely RSS Feed (việc copywriting/marketing)
    {
        url: 'https://weworkremotely.com/categories/remote-copywriting-jobs.rss',
        platform: 'WeWorkRemotely',
        source: 'wwr-rss',
        category: 'copywriting'
    }
];

// Nếu có cấu hình UPWORK_RSS_URL thật trong .env, thêm nó vào danh sách feeds
if (process.env.UPWORK_RSS_URL) {
    console.log(`[RSS-SCRAPER] Phát hiện UPWORK_RSS_URL thật từ cấu hình môi trường.`);
    RSS_FEEDS.unshift({
        url: process.env.UPWORK_RSS_URL,
        platform: 'Upwork',
        source: 'upwork-rss',
        category: 'live-feed'
    });
}

function getDynamicFeeds() {
    try {
        if (fs.existsSync(DB_PATH)) {
            const db = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
            if (db.adminConfig && Array.isArray(db.adminConfig.rssFeeds)) {
                const feeds = [...db.adminConfig.rssFeeds];
                if (process.env.UPWORK_RSS_URL && !feeds.some(f => f.url === process.env.UPWORK_RSS_URL)) {
                    feeds.unshift({
                        url: process.env.UPWORK_RSS_URL,
                        platform: 'Upwork',
                        source: 'upwork-rss',
                        category: 'live-feed'
                    });
                }
                return feeds;
            }
        }
    } catch (e) {
        console.error("[RSS-SCRAPER] Lỗi đọc dynamic feeds, fallback", e);
    }
    return RSS_FEEDS;
}


// ===================== TỪ KHÓA PHÂN LOẠI VAI TRÒ =====================

const ROLE_KEYWORDS = {
    developer: [
        'developer', 'development', 'programming', 'code', 'coding',
        'software', 'web', 'app', 'api', 'frontend', 'backend',
        'fullstack', 'full-stack', 'react', 'node', 'javascript',
        'python', 'java', 'php', 'ruby', 'golang', 'rust',
        'mobile', 'ios', 'android', 'flutter', 'wordpress',
        'devops', 'database', 'sql', 'mongodb', 'aws', 'cloud',
        'html', 'css', 'typescript', 'angular', 'vue', 'svelte',
        'scraping', 'automation', 'bot', 'chrome extension',
        'ai agent', 'agentic', 'workflow automation', 'system design',
        'system architecture', 'architecture design', 'landing page',
        'ui ux', 'ui/ux', 'product design',
        'lập trình', 'phát triển', 'xây dựng web', 'thiết kế web',
        'thiết kế hệ thống', 'thiết kế agent', 'thiết kế app'
    ],
    copywriter: [
        'copywriter', 'copywriting', 'content', 'writing', 'writer',
        'blog', 'article', 'seo', 'marketing', 'social media',
        'email', 'newsletter', 'advertising', 'ad copy', 'creative',
        'editor', 'editing', 'proofreading', 'translation',
        'ghostwriter', 'ebook', 'script', 'branding', 'storytelling',
        'brand identity', 'brand strategy', 'logo', 'visual identity',
        'video', 'tvc', 'commercial', 'runway', 'sora', 'midjourney',
        'canva', 'capcut', 'ai video',
        'viết', 'nội dung', 'biên tập', 'quảng cáo', 'tiếp thị',
        'xây dựng branding', 'xây dựng thương hiệu', 'nhận diện thương hiệu',
        'thiết kế video', 'dựng video', 'video bằng ai'
    ],
    analyst: [
        'analyst', 'analysis', 'data', 'analytics', 'research',
        'report', 'reporting', 'visualization', 'dashboard',
        'excel', 'spreadsheet', 'statistics', 'machine learning',
        'ai', 'deep learning', 'nlp', 'pandas', 'tableau',
        'power bi', 'bigquery', 'etl', 'data mining', 'scraping',
        'business opportunity', 'business idea', 'market research',
        'market validation', 'go-to-market', 'monetization',
        'lead generation', 'growth strategy',
        'phân tích', 'dữ liệu', 'nghiên cứu', 'báo cáo',
        'cơ hội kinh doanh', 'ý tưởng kinh doanh', 'nhu cầu thị trường',
        'kiếm tiền', 'mô hình doanh thu'
    ]
};

// Danh sách ưu tiên kiếm tiền do operator cấu hình cho scanner.
const MONEY_PRIORITY_RULES = [
    {
        id: 'branding',
        label: 'Xây dựng Branding',
        roleHint: 'copywriter',
        priority: 100,
        keywords: [
            'branding', 'brand identity', 'brand strategy', 'brand guideline',
            'brand book', 'logo design', 'visual identity', 'rebrand',
            'xây dựng branding', 'xây dựng thương hiệu', 'nhận diện thương hiệu',
            'thiết kế thương hiệu'
        ]
    },
    {
        id: 'agent-design',
        label: 'Thiết kế Agent',
        roleHint: 'developer',
        priority: 98,
        keywords: [
            'ai agent', 'agentic', 'autonomous agent', 'multi-agent',
            'chatbot agent', 'workflow agent', 'agent design',
            'agent builder', 'ai automation', 'thiết kế agent', 'xây dựng agent',
            'trợ lý ai'
        ]
    },
    {
        id: 'system-design',
        label: 'Thiết kế hệ thống',
        roleHint: 'developer',
        priority: 96,
        keywords: [
            'system design', 'system architecture', 'solution architecture',
            'technical architecture', 'saas architecture', 'database design',
            'api architecture', 'thiết kế hệ thống', 'kiến trúc hệ thống'
        ]
    },
    {
        id: 'web-landing-page',
        label: 'Thiết kế web / landing page',
        roleHint: 'developer',
        priority: 94,
        keywords: [
            'landing page', 'website design', 'web design', 'sales page',
            'conversion page', 'webflow', 'wordpress landing',
            'thiết kế web', 'landingpage', 'landing page', 'trang bán hàng'
        ]
    },
    {
        id: 'app-ui-ux',
        label: 'Thiết kế app / UI UX',
        roleHint: 'developer',
        priority: 92,
        keywords: [
            'ui ux', 'ui/ux', 'ux design', 'ui design', 'product design',
            'mobile app design', 'app design', 'figma', 'prototype',
            'wireframe', 'thiết kế app', 'thiết kế ui ux', 'thiết kế giao diện'
        ]
    },
    {
        id: 'ai-video-tvc',
        label: 'Thiết kế video / TVC bằng AI',
        roleHint: 'copywriter',
        priority: 90,
        keywords: [
            'ai video', 'video editing', 'video editor', 'tvc', 'commercial video',
            'short video', 'reels', 'tiktok ads', 'runway', 'sora',
            'midjourney video', 'capcut', 'thiết kế video', 'dựng video',
            'video bằng ai', 'quảng cáo tvc'
        ]
    },
    {
        id: 'content-building',
        label: 'Xây dựng nội dung',
        roleHint: 'copywriter',
        priority: 88,
        keywords: [
            'content strategy', 'content plan', 'content calendar',
            'seo content', 'blog content', 'social content', 'copywriting',
            'email sequence', 'script writing', 'xây dựng nội dung',
            'kế hoạch nội dung', 'viết nội dung'
        ]
    },
    {
        id: 'business-opportunity',
        label: 'Cơ hội / ý tưởng kinh doanh',
        roleHint: 'analyst',
        priority: 86,
        keywords: [
            'business opportunity', 'business idea', 'startup idea',
            'market research', 'market validation', 'go-to-market',
            'monetization', 'revenue model', 'lead generation',
            'growth strategy', 'cơ hội kinh doanh', 'ý tưởng kinh doanh',
            'nhu cầu thị trường', 'mô hình doanh thu', 'kiếm tiền'
        ]
    }
];

// ===================== TỪ KHÓA ƯỚC TÍNH NGÂN SÁCH =====================

const BUDGET_HINTS = [
    { keywords: ['system architecture', 'system design', 'solution architecture', 'thiết kế hệ thống'], min: 1500, max: 10000 },
    { keywords: ['ai agent', 'agentic', 'multi-agent', 'thiết kế agent', 'xây dựng agent'], min: 1000, max: 8000 },
    { keywords: ['enterprise', 'saas', 'platform', 'marketplace'], min: 2000, max: 8000 },
    { keywords: ['full-stack', 'fullstack', 'complete', 'end-to-end'], min: 1500, max: 5000 },
    { keywords: ['mobile app', 'ios app', 'android app'], min: 1500, max: 6000 },
    { keywords: ['ui ux', 'ui/ux', 'app design', 'product design', 'figma'], min: 700, max: 5000 },
    { keywords: ['website', 'landing page', 'landingpage', 'portfolio'], min: 500, max: 3000 },
    { keywords: ['ai video', 'video editing', 'video editor', 'tvc', 'commercial video'], min: 500, max: 6000 },
    { keywords: ['branding', 'brand identity', 'logo design', 'visual identity'], min: 800, max: 5000 },
    { keywords: ['business opportunity', 'business idea', 'market validation', 'go-to-market'], min: 500, max: 4000 },
    { keywords: ['plugin', 'extension', 'widget', 'component'], min: 200, max: 1000 },
    { keywords: ['blog', 'article', 'post', 'content strategy', 'content calendar'], min: 200, max: 1500 },
    { keywords: ['email', 'newsletter'], min: 100, max: 500 },
    { keywords: ['data analysis', 'report', 'research'], min: 300, max: 2000 },
    { keywords: ['dashboard', 'visualization'], min: 500, max: 3000 },
    { keywords: ['script', 'automation', 'bot'], min: 200, max: 1500 },
    { keywords: ['api', 'integration', 'webhook'], min: 400, max: 2500 },
    { keywords: ['logo', 'design', 'branding'], min: 100, max: 800 }
];

// ===================== HÀM TIỆN ÍCH =====================

/**
 * Thực hiện HTTP(S) GET request với timeout
 * @param {string} url - URL cần fetch
 * @param {number} timeoutMs - Timeout tính bằng milliseconds (mặc định 15 giây)
 * @returns {Promise<string>} Response body
 */
function fetchUrl(url, timeoutMs = 15000) {
    return new Promise((resolve, reject) => {
        const protocol = url.startsWith('https') ? https : http;
        
        const req = protocol.get(url, {
            headers: {
                'User-Agent': 'AgentGig.ai/1.0 RSS-Scanner (compatible; Node.js)',
                'Accept': 'application/rss+xml, application/xml, application/json, text/xml, */*'
            },
            timeout: timeoutMs
        }, (res) => {
            // Xử lý redirect (301/302)
            if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
                fetchUrl(res.headers.location, timeoutMs).then(resolve).catch(reject);
                return;
            }

            if (res.statusCode !== 200) {
                reject(new Error(`HTTP ${res.statusCode} khi truy cập ${url}`));
                res.resume(); // Giải phóng bộ nhớ
                return;
            }

            let data = '';
            res.setEncoding('utf8');
            res.on('data', (chunk) => { data += chunk; });
            res.on('end', () => resolve(data));
            res.on('error', reject);
        });

        req.on('timeout', () => {
            req.destroy();
            reject(new Error(`Timeout ${timeoutMs}ms khi truy cập ${url}`));
        });

        req.on('error', (err) => {
            reject(new Error(`Lỗi mạng khi truy cập ${url}: ${err.message}`));
        });
    });
}

/**
 * Parse RSS XML thành mảng các item sử dụng regex
 * Không phụ thuộc thư viện XML bên ngoài
 * @param {string} xml - Nội dung XML RSS
 * @returns {Array<Object>} Mảng các item đã parse
 */
function parseRssXml(xml) {
    const items = [];
    
    // Trích xuất tất cả <item>...</item> blocks
    const itemRegex = /<item\b[^>]*>([\s\S]*?)<\/item>/gi;
    let match;

    while ((match = itemRegex.exec(xml)) !== null) {
        const itemXml = match[1];
        
        const title = extractTag(itemXml, 'title');
        const link = extractTag(itemXml, 'link');
        const description = extractTag(itemXml, 'description');
        const pubDate = extractTag(itemXml, 'pubDate');
        const guid = extractTag(itemXml, 'guid');

        if (title) {
            items.push({
                title: decodeHtmlEntities(title),
                link: link || '',
                description: decodeHtmlEntities(description || ''),
                pubDate: pubDate || '',
                guid: guid || link || `rss-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`
            });
        }
    }

    return items;
}

/**
 * Trích xuất nội dung tag XML bằng regex
 * @param {string} xml - Chuỗi XML
 * @param {string} tagName - Tên tag cần trích xuất
 * @returns {string|null} Nội dung tag
 */
function extractTag(xml, tagName) {
    // Xử lý cả CDATA và text thường
    const cdataRegex = new RegExp(`<${tagName}[^>]*>\\s*<!\\[CDATA\\[([\\s\\S]*?)\\]\\]>\\s*<\\/${tagName}>`, 'i');
    const textRegex = new RegExp(`<${tagName}[^>]*>([\\s\\S]*?)<\\/${tagName}>`, 'i');
    
    const cdataMatch = xml.match(cdataRegex);
    if (cdataMatch) return cdataMatch[1].trim();
    
    const textMatch = xml.match(textRegex);
    if (textMatch) return textMatch[1].trim();
    
    return null;
}

/**
 * Giải mã HTML entities cơ bản
 * @param {string} str - Chuỗi có chứa HTML entities
 * @returns {string} Chuỗi đã decode
 */
function decodeHtmlEntities(str) {
    if (!str) return '';
    return str
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&apos;/g, "'")
        .replace(/&nbsp;/g, ' ')
        .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(parseInt(code, 10)))
        .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCharCode(parseInt(code, 16)))
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<[^>]+>/g, '') // Xóa tất cả HTML tags
        .replace(/\s+/g, ' ')
        .trim();
}

function escapeRegExp(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function keywordMatches(text, keyword) {
    const normalizedKeyword = keyword.toLowerCase();

    if (/^[a-z0-9+#.]+$/i.test(normalizedKeyword)) {
        const boundaryPattern = new RegExp(`(^|[^a-z0-9])${escapeRegExp(normalizedKeyword)}([^a-z0-9]|$)`, 'i');
        return boundaryPattern.test(text);
    }

    return text.includes(normalizedKeyword);
}

function detectMoneyPriority(title, description = '', category = '') {
    const text = `${title || ''} ${description || ''} ${category || ''}`.toLowerCase();
    let best = null;

    for (const rule of MONEY_PRIORITY_RULES) {
        const matchedKeywords = rule.keywords.filter(keyword => keywordMatches(text, keyword));
        if (matchedKeywords.length === 0) continue;

        const score = rule.priority + Math.min(matchedKeywords.length, 6);
        if (!best || score > best.score) {
            best = {
                categoryId: rule.id,
                label: rule.label,
                roleHint: rule.roleHint,
                score,
                matchedKeywords: matchedKeywords.slice(0, 6)
            };
        }
    }

    return best || {
        categoryId: 'standard',
        label: 'Cơ hội tiêu chuẩn',
        roleHint: null,
        score: 0,
        matchedKeywords: []
    };
}

function attachMoneyPriority(job) {
    if (job.aiAllowed && job.jobScore !== undefined) {
        return job;
    }
    const priority = detectMoneyPriority(job.title, job.desc || job.description, job.category);
    const aiAllowed = detectAiAllowed(job.title, job.desc || job.description);
    const jobScore = scoreJob(job, aiAllowed);
    return {
        ...job,
        moneyPriorityScore: priority.score,
        moneyPriorityCategory: priority.categoryId,
        moneyPriorityLabel: priority.label,
        moneyPriorityKeywords: priority.matchedKeywords,
        moneyPriorityRoleHint: priority.roleHint,
        aiAllowed,
        jobScore: jobScore.total,
        jobScoreBreakdown: jobScore.breakdown,
        jobScoreReason: jobScore.reason
    };
}

function prioritizeJobs(jobs) {
    if (!Array.isArray(jobs)) return [];
    return jobs
        .map(attachMoneyPriority)
        .sort((a, b) => {
            if ((b.moneyPriorityScore || 0) !== (a.moneyPriorityScore || 0)) {
                return (b.moneyPriorityScore || 0) - (a.moneyPriorityScore || 0);
            }
            if (Number(b.budget || 0) !== Number(a.budget || 0)) {
                return Number(b.budget || 0) - Number(a.budget || 0);
            }
            return new Date(b.pubDate || 0).getTime() - new Date(a.pubDate || 0).getTime();
        });
}

/**
 * Phát hiện vai trò từ tiêu đề và mô tả công việc
 * @param {string} title - Tiêu đề công việc
 * @param {string} description - Mô tả công việc
 * @returns {string} Vai trò: 'developer', 'copywriter', hoặc 'analyst'
 */
function detectRole(title, description) {
    const text = `${title} ${description}`.toLowerCase();
    const moneyPriority = detectMoneyPriority(title, description);
    const educationSignals = [
        'teacher', 'tutor', 'professor', 'school', 'student', 'education',
        'lesson', 'course', 'class', 'language', 'spanish', 'english',
        'docente', 'profesor', 'aprendizaje'
    ];
    
    const scores = {};
    for (const [role, keywords] of Object.entries(ROLE_KEYWORDS)) {
        scores[role] = 0;
        for (const keyword of keywords) {
            if (keywordMatches(text, keyword)) {
                scores[role]++;
            }
        }
    }

    if (moneyPriority.roleHint && scores[moneyPriority.roleHint] !== undefined) {
        scores[moneyPriority.roleHint] += 2;
    }

    // Tìm vai trò có điểm cao nhất
    let bestRole = 'developer';
    let bestScore = 0;
    
    for (const [role, score] of Object.entries(scores)) {
        if (score > bestScore) {
            bestScore = score;
            bestRole = role;
        }
    }

    const looksEducational = educationSignals.some(signal => keywordMatches(text, signal));
    if (bestScore === 0 || (bestRole === 'developer' && bestScore <= 1 && looksEducational)) {
        return 'other'; // Không trả về developer mặc định để tránh thầu rác
    }

    return bestRole;
}

function parseNumericAmount(value) {
    if (!value) return 0;
    const compact = String(value).trim().replace(/\s/g, '');

    if (/^\d{1,3}([,.]\d{3})+([,.]\d{2})?$/.test(compact)) {
        const hasDecimalCents = /[,.]\d{2}$/.test(compact);
        const integerPart = hasDecimalCents ? compact.slice(0, -3) : compact;
        const decimalPart = hasDecimalCents ? compact.slice(-2) : '';
        return parseFloat(integerPart.replace(/[,.]/g, '') + (decimalPart ? `.${decimalPart}` : ''));
    }

    return parseFloat(compact.replace(/,/g, '')) || 0;
}

function normalizeCurrencyAmount(amount, currency) {
    const normalizedCurrency = String(currency || 'usd').toLowerCase();
    if (normalizedCurrency.includes('vnd') || normalizedCurrency.includes('₫') || normalizedCurrency.includes('đ')) {
        return Math.max(1, Math.round(amount / 25000));
    }

    return Math.round(amount);
}

function amountFromMatch(match, amountIndex, currencyIndex, altAmountIndex, altCurrencyIndex) {
    const amount = parseNumericAmount(match[amountIndex]);
    const altAmount = altAmountIndex ? parseNumericAmount(match[altAmountIndex]) : 0;
    const currency = match[currencyIndex] || (altCurrencyIndex ? match[altCurrencyIndex] : '') || 'usd';
    const selectedAmount = altAmount > amount ? altAmount : amount;
    return normalizeCurrencyAmount(selectedAmount, currency);
}

/**
 * Trích xuất ngân sách từ mô tả hoặc ước tính dựa trên từ khóa
 * @param {string} title - Tiêu đề
 * @param {string} description - Mô tả
 * @returns {{ budget: number, type: string }} Ngân sách ước tính và loại hình
 */
function extractBudget(title, description) {
    const text = `${title} ${description}`;

    const hourlyPatterns = [
        /(?:(\$|€|₫|usd|eur|vnd)\s*)?([\d,.]+)(?:\s*[-–]\s*(?:(\$|€|₫|usd|eur|vnd)\s*)?([\d,.]+))?\s*(?:\/hr|\/hour|\/h|per\s+hour|an\s+hour|hourly|giờ|gio)/i,
        /(?:hourly|rate|per\s+hour)[^\d$€₫]*(\$|€|₫|usd|eur|vnd)?\s*([\d,.]+)(?:\s*[-–]\s*(\$|€|₫|usd|eur|vnd)?\s*([\d,.]+))?/i
    ];

    for (const pattern of hourlyPatterns) {
        const match = text.match(pattern);
        if (match) {
            const currency = match[1] || match[3] || 'usd';
            const hourlyBudget = amountFromMatch(match, 2, 1, 4, 3);
            return { budget: hourlyBudget || normalizeCurrencyAmount(parseNumericAmount(match[2]), currency), type: 'hourly' };
        }
    }
    
    // Tìm kiếm pattern tiền tệ rõ ràng: $1000, $1,000, USD 500, 500 USD
    const moneyPatterns = [
        /([\d,.]+)\s*(usd|eur|vnd|dollars?)/i,
        /(?:budget|fixed\s+budget|project\s+budget|ngan\s+sach|ngân\s+sách)[^\d$€₫]*(\$|€|₫|usd|eur|vnd)?\s*([\d,.]+)(?:\s*[-–]\s*(\$|€|₫|usd|eur|vnd)?\s*([\d,.]+))?/i,
        /(\$|€|₫)\s*([\d,.]+)(?:\s*[-–]\s*(\$|€|₫)?\s*([\d,.]+))?/i,
        /(usd|eur|vnd)\s*([\d,.]+)(?:\s*[-–]\s*(usd|eur|vnd)?\s*([\d,.]+))?/i
    ];

    let foundAmount = 0;
    for (const pattern of moneyPatterns) {
        const match = text.match(pattern);
        if (match) {
            if (/^\d/.test(match[1])) {
                foundAmount = normalizeCurrencyAmount(parseNumericAmount(match[1]), match[2]);
            } else {
                foundAmount = amountFromMatch(match, 2, 1, 4, 3);
            }
            break;
        }
    }

    if (foundAmount > 0) {
        return { budget: Math.round(foundAmount), type: 'fixed' };
    }

    // Ước tính dựa trên từ khóa nội dung
    const lowerText = text.toLowerCase();
    for (const hint of BUDGET_HINTS) {
        if (hint.keywords.some(kw => lowerText.includes(kw))) {
            const estimated = Math.floor(Math.random() * (hint.max - hint.min)) + hint.min;
            return { budget: estimated, type: 'fixed' };
        }
    }

    // Ngân sách mặc định nếu không xác định được
    return { budget: Math.floor(Math.random() * 800) + 200, type: 'fixed' };
}

/**
 * Trích xuất tên client từ mô tả hoặc tạo tên mặc định
 * @param {string} description - Mô tả công việc
 * @param {string} platform - Tên nền tảng
 * @returns {string} Tên client
 */
function extractClient(description, platform) {
    // Thử tìm tên công ty trong mô tả
    const companyPatterns = [
        /(?:company|client|employer|tên công ty)[:\s]+([A-Z][A-Za-z\s&.]+)/,
        /(?:we are|we're|our company)\s+([A-Z][A-Za-z\s&.]{2,30})/,
        /(?:at|for|with)\s+([A-Z][A-Za-z]{2,20}\s(?:Inc|LLC|Ltd|Corp|Group|Co|Agency|Studio|Labs?))\b/
    ];

    for (const pattern of companyPatterns) {
        const match = description.match(pattern);
        if (match) {
            return match[1].trim().substring(0, 40);
        }
    }

    // Tạo tên client generic từ platform
    const genericClients = [
        `${platform} Client`,
        `${platform} Employer`,
        `Private Client (${platform})`
    ];
    return genericClients[Math.floor(Math.random() * genericClients.length)];
}

/**
 * Tạo ID duy nhất cho mỗi công việc
 * @param {string} guid - GUID gốc từ RSS
 * @param {string} source - Nguồn RSS
 * @returns {string} ID chuẩn hóa
 */
function generateJobId(guid, source) {
    // Tạo hash đơn giản từ guid
    let hash = 0;
    const str = `${source}-${guid}`;
    for (let i = 0; i < str.length; i++) {
        const char = str.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash = hash & hash; // Convert to 32bit integer
    }
    return `rss-${Math.abs(hash).toString(36)}`;
}

// ===================== HÀM CHUẨN HÓA =====================

/**
 * Chuẩn hóa item RSS thành định dạng chuẩn AgentGig.ai
 * @param {Object} item - Item RSS đã parse
 * @param {Object} feedConfig - Cấu hình feed nguồn
 * @returns {Object} Job đã chuẩn hóa
 */
function normalizeRssItem(item, feedConfig) {
    const role = detectRole(item.title, item.description);
    const { budget, type } = extractBudget(item.title, item.description);
    const client = extractClient(item.description, feedConfig.platform);

    return attachMoneyPriority({
        id: generateJobId(item.guid, feedConfig.source),
        source: feedConfig.source,
        platform: feedConfig.platform,
        title: item.title.substring(0, 120), // Giới hạn độ dài tiêu đề
        client: client,
        budget: budget,
        type: type,
        role: role,
        desc: item.description.substring(0, 500), // Giới hạn mô tả
        proposal: '', // Sẽ được điền bởi proposal-generator
        link: item.link || '',
        pubDate: item.pubDate || new Date().toISOString(),
        category: feedConfig.category || 'general'
    });
}

/**
 * Chuẩn hóa item từ RemoteOK API (JSON)
 * @param {Object} item - Item từ RemoteOK
 * @returns {Object|null} Job đã chuẩn hóa hoặc null nếu không hợp lệ
 */
function normalizeRemoteOkItem(item) {
    if (!item.position || item.position === 'Legal') return null;
    if (!item.id) return null;

    const title = item.position || 'Remote Job';
    const description = (item.description || '').replace(/<[^>]+>/g, ' ').trim();
    const company = item.company || 'Remote Company';
    const role = detectRole(title, description);
    const { budget, type } = extractBudget(title, description);

    // Dùng salary nếu có
    let finalBudget = budget;
    if (item.salary_min && item.salary_max) {
        // Chuyển salary range thành project budget ước tính (1 tháng lương)
        finalBudget = Math.round((item.salary_min + item.salary_max) / 24);
    }

    return attachMoneyPriority({
        id: `remoteok-${item.id}`,
        source: 'remoteok-api',
        platform: 'RemoteOK',
        title: title.substring(0, 120),
        client: company.substring(0, 40),
        budget: finalBudget,
        type: type,
        role: role,
        desc: description.substring(0, 500),
        proposal: '',
        link: item.url || `https://remoteok.com/remote-jobs/${item.id}`,
        pubDate: item.date || new Date().toISOString(),
        category: (item.tags || []).join(', ') || 'remote'
    });
}

/**
 * Chuẩn hóa job từ Arbeitnow API
 * Arbeitnow API trả về { data: [...] } với mỗi item có: title, company_name, url, description, tags, location, remote
 */
function normalizeArbeitnowItem(item) {
    if (!item || !item.title) return null;

    const title = item.title || 'Remote Job';
    const description = (item.description || '').replace(/<[^>]+>/g, ' ').trim();
    const company = item.company_name || 'Remote Company';
    const role = detectRole(title, description);
    const { budget, type } = extractBudget(title, description);

    return attachMoneyPriority({
        id: `arbeitnow-${item.slug || Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
        source: 'arbeitnow-api',
        platform: 'Arbeitnow',
        title: title.substring(0, 120),
        client: company.substring(0, 40),
        budget: budget,
        type: type,
        role: role,
        desc: description.substring(0, 500),
        proposal: '',
        link: item.url || 'https://www.arbeitnow.com',
        pubDate: item.created_at || new Date().toISOString(),
        category: (item.tags || []).join(', ') || 'remote'
    });
}

// ===================== HÀM CHÍNH =====================

/**
 * Quét một feed RSS cụ thể
 * @param {Object} feedConfig - Cấu hình feed
 * @returns {Promise<Array>} Mảng jobs đã chuẩn hóa
 */
async function scrapeFeed(feedConfig) {
    try {
        console.log(`[RSS-SCRAPER] Đang quét feed: ${feedConfig.platform} - ${feedConfig.category}`);
        
        const rawData = await fetchUrl(feedConfig.url);

        if (feedConfig.isJson) {
            // Parse JSON API (RemoteOK, Arbeitnow, etc.)
            try {
                const jsonData = JSON.parse(rawData);
                let items;
                let normalizer;

                if (feedConfig.source === 'arbeitnow-api') {
                    // Arbeitnow trả về { data: [...] }
                    items = (jsonData && jsonData.data) ? jsonData.data : [];
                    normalizer = normalizeArbeitnowItem;
                } else {
                    // RemoteOK trả về array, item đầu tiên là metadata
                    items = Array.isArray(jsonData) ? jsonData.slice(1) : [];
                    normalizer = normalizeRemoteOkItem;
                }

                const jobs = items.slice(0, 10) // Lấy tối đa 10 jobs
                    .map(item => normalizer(item))
                    .filter(job => job !== null);
                
                console.log(`[RSS-SCRAPER] ✓ ${feedConfig.platform}: Tìm thấy ${jobs.length} việc làm`);
                return jobs;
            } catch (parseErr) {
                console.error(`[RSS-SCRAPER] ✗ Lỗi parse JSON từ ${feedConfig.platform}: ${parseErr.message}`);
                return [];
            }
        } else {
            // Parse RSS XML
            const items = parseRssXml(rawData);
            const jobs = items.map(item => normalizeRssItem(item, feedConfig));
            
            console.log(`[RSS-SCRAPER] ✓ ${feedConfig.platform} (${feedConfig.category}): Tìm thấy ${jobs.length} việc làm`);
            return jobs;
        }
    } catch (err) {
        console.error(`[RSS-SCRAPER] ✗ Lỗi quét ${feedConfig.platform} (${feedConfig.category}): ${err.message}`);
        return []; // Trả về mảng rỗng thay vì throw - graceful degradation
    }
}

/**
 * Quét tất cả các feed RSS đã cấu hình
 * @param {Object} options - Tùy chọn quét
 * @param {string[]} options.categories - Lọc theo danh mục (tùy chọn)
 * @param {string[]} options.platforms - Lọc theo nền tảng (tùy chọn)
 * @param {number} options.maxResults - Giới hạn kết quả (mặc định 50)
 * @returns {Promise<Array>} Tổng hợp tất cả jobs đã chuẩn hóa
 */
async function scrapeAllFeeds(options = {}) {
    const { categories, platforms, maxResults = 50 } = options;
    
    console.log(`[RSS-SCRAPER] ═══════════════════════════════════════`);
    const activeFeeds = getDynamicFeeds();
    console.log(`[RSS-SCRAPER] Bắt đầu quét ${activeFeeds.length} nguồn RSS...`);
    console.log(`[RSS-SCRAPER] Thời gian: ${new Date().toISOString()}`);
    
    // Lọc feeds theo category/platform nếu được chỉ định
    let feedsToScrape = [...activeFeeds];
    
    if (categories && categories.length > 0) {
        feedsToScrape = feedsToScrape.filter(f => categories.includes(f.category));
    }
    if (platforms && platforms.length > 0) {
        feedsToScrape = feedsToScrape.filter(f => 
            platforms.map(p => p.toLowerCase()).includes(f.platform.toLowerCase())
        );
    }

    // Quét song song tất cả feeds với Promise.allSettled (không fail toàn bộ nếu 1 feed lỗi)
    const results = await Promise.allSettled(
        feedsToScrape.map(feed => scrapeFeed(feed))
    );

    // Tổng hợp kết quả
    let allJobs = [];
    let successCount = 0;
    let failCount = 0;

    for (const result of results) {
        if (result.status === 'fulfilled') {
            allJobs = allJobs.concat(result.value);
            successCount++;
        } else {
            failCount++;
            console.error(`[RSS-SCRAPER] Feed thất bại: ${result.reason?.message}`);
        }
    }

    // Loại bỏ trùng lặp dựa trên tiêu đề (case-insensitive)
    const seenTitles = new Set();
    allJobs = allJobs.filter(job => {
        const normalizedTitle = job.title.toLowerCase().trim();
        if (seenTitles.has(normalizedTitle)) {
            return false;
        }
        seenTitles.add(normalizedTitle);
        return true;
    });

    // Ưu tiên các nhóm job có khả năng tạo tiền cao trước khi giới hạn kết quả.
    allJobs = prioritizeJobs(allJobs).slice(0, maxResults);

    console.log(`[RSS-SCRAPER] ═══════════════════════════════════════`);
    console.log(`[RSS-SCRAPER] KẾT QUẢ: ${allJobs.length} việc làm từ ${successCount}/${feedsToScrape.length} nguồn`);
    console.log(`[RSS-SCRAPER] Thất bại: ${failCount} nguồn`);
    console.log(`[RSS-SCRAPER] ═══════════════════════════════════════`);

    return allJobs;
}

// ===================== EXPORTS =====================

module.exports = {
    scrapeAllFeeds,
    scrapeFeed,
    parseRssXml,
    normalizeRssItem,
    normalizeRemoteOkItem,
    normalizeArbeitnowItem,
    detectRole,
    detectMoneyPriority,
    attachMoneyPriority,
    prioritizeJobs,
    extractBudget,
    extractClient,
    generateJobId,
    fetchUrl,
    decodeHtmlEntities,
    RSS_FEEDS,
    MONEY_PRIORITY_RULES
};
