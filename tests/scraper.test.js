// =========================================================
// SCRAPER.TEST.JS - UNIT & INTEGRATION TESTS FOR GIG SCRAPER
// =========================================================

const { parseRssXml, normalizeRssItem, detectRole, detectMoneyPriority, prioritizeJobs, extractBudget, scrapeFeed } = require('../server/scrapers/rss-scraper');
const { generateProposal, getTemplateStats } = require('../server/scrapers/proposal-generator');
const fs = require('fs');
const path = require('path');
const http = require('http');

// Mock the RSS scraper module to avoid network requests during testing
jest.mock('../server/scrapers/rss-scraper', () => {
    const originalModule = jest.requireActual('../server/scrapers/rss-scraper');
    return {
        ...originalModule,
        scrapeAllFeeds: jest.fn().mockResolvedValue({
            opportunities: [
                {
                    id: 'rss-test-mock-job-id',
                    source: 'upwork-rss',
                    platform: 'Upwork',
                    title: 'React SaaS Dashboard Development with AI tools',
                    client: 'Tech Corp',
                    budget: 1500,
                    type: 'fixed',
                    role: 'developer',
                    desc: 'Build React frontend dashboard with Tailwind css. We will integrate openAI or custom LLM automation APIs. Must write clean and reusable components with robust types.'
                }
            ],
            errors: [],
            scannedAt: new Date().toISOString()
        })
    };
});

const scheduler = require('../server/scheduler');
const rssScraper = require('../server/scrapers/rss-scraper');

const DB_PATH = path.join(__dirname, '../server/db.json');

describe('Gig Scraper, Proposal Generator, and Scheduler Tests', () => {
    
    // Sample XML feed content for testing
    const sampleXml = `<?xml version="1.0" encoding="utf-8"?>
    <rss version="2.0">
      <channel>
        <title>Upwork Jobs</title>
        <link>https://www.upwork.com</link>
        <description>Upwork RSS Feed</description>
        <item>
          <title><![CDATA[Need a React/Node Developer to build a SaaS dashboard]]></title>
          <link>https://www.upwork.com/jobs/saas-dashboard</link>
          <description><![CDATA[We are looking for a senior developer skilled in React, Node.js, and CSS. The budget is $1500.]]></description>
          <pubDate>Sun, 24 May 2026 12:00:00 GMT</pubDate>
          <guid>https://www.upwork.com/jobs/saas-dashboard</guid>
        </item>
        <item>
          <title>Data Analysis using Python and Pandas</title>
          <link>https://www.upwork.com/jobs/data-analysis</link>
          <description>Need a data analyst to analyze our CSV files and build a dashboard in Tableau. Budget is $500.</description>
          <pubDate>Sun, 24 May 2026 12:10:00 GMT</pubDate>
          <guid>https://www.upwork.com/jobs/data-analysis</guid>
        </item>
      </channel>
    </rss>`;

    describe('RSS Scraper & Parser', () => {
        test('should successfully parse XML RSS into item objects', () => {
            const items = parseRssXml(sampleXml);
            expect(items).toHaveLength(2);
            expect(items[0].title).toBe('Need a React/Node Developer to build a SaaS dashboard');
            expect(items[0].link).toBe('https://www.upwork.com/jobs/saas-dashboard');
            expect(items[0].description).toContain('We are looking for a senior developer');
            expect(items[1].title).toBe('Data Analysis using Python and Pandas');
        });

        test('should parse complex XML with item attributes, nested HTML, and numeric entities', () => {
            const complexXml = `<?xml version="1.0"?>
            <rss><channel>
              <item rdf:about="job-1">
                <title><![CDATA[Build &amp; polish <b>React</b> dashboard &#36;]]></title>
                <link>https://example.com/jobs/1</link>
                <description><![CDATA[Need <p>React &amp; Node.js</p><br/>Budget is &#x24;1,500.]]></description>
                <pubDate>Wed, 27 May 2026 08:00:00 GMT</pubDate>
                <guid>job-1</guid>
              </item>
            </channel></rss>`;

            const items = parseRssXml(complexXml);
            expect(items).toHaveLength(1);
            expect(items[0].title).toBe('Build & polish React dashboard $');
            expect(items[0].description).toContain('React & Node.js');
            expect(items[0].description).toContain('Budget is $1,500.');
        });

        test('should auto-detect role from title and description keywords', () => {
            expect(detectRole('Senior React Engineer', 'Looking for developer')).toBe('developer');
            expect(detectRole('Data Scientist', 'Clean and analyze data')).toBe('analyst');
            expect(detectRole('Need a writer', 'SEO articles for blogs')).toBe('copywriter');
            expect(detectRole('Build an AI Agent for sales outreach', 'Design agentic workflow automation with approvals')).toBe('developer');
            expect(detectRole('Brand identity and logo system', 'Create brand guideline, visual identity, and launch content')).toBe('copywriter');
            expect(detectRole('Business opportunity research', 'Validate startup ideas, monetization, and market demand')).toBe('analyst');
            expect(detectRole('Profesores de Espanol como lengua extranjera', 'Teach Spanish language classes online at Apprentus')).toBe('other');
            expect(detectRole('General virtual assistant', 'Schedule inbox and calendar work')).toBe('other');
        });

        test('should tag operator money-making priority categories', () => {
            expect(detectMoneyPriority('Branding package', 'Need brand identity and visual guideline').categoryId).toBe('branding');
            expect(detectMoneyPriority('AI Agent builder', 'Create multi-agent workflow automation').categoryId).toBe('agent-design');
            expect(detectMoneyPriority('Design system architecture', 'Need SaaS system design and API architecture').categoryId).toBe('system-design');
            expect(detectMoneyPriority('Landing page design', 'Build conversion sales page for offer').categoryId).toBe('web-landing-page');
            expect(detectMoneyPriority('Mobile app UI UX', 'Figma prototype and product design').categoryId).toBe('app-ui-ux');
            expect(detectMoneyPriority('AI video TVC', 'Create commercial video using Runway and Sora').categoryId).toBe('ai-video-tvc');
            expect(detectMoneyPriority('Content strategy', 'Build SEO content calendar and email sequence').categoryId).toBe('content-building');
            expect(detectMoneyPriority('Business ideas research', 'Validate market demand and revenue model').categoryId).toBe('business-opportunity');
        });

        test('should sort prioritized money-making jobs before standard jobs', () => {
            const sorted = prioritizeJobs([
                {
                    id: 'job-standard',
                    title: 'Fix CSS issue',
                    desc: 'Small website bug fix',
                    budget: 5000,
                    role: 'developer',
                    pubDate: '2026-05-24T08:00:00.000Z'
                },
                {
                    id: 'job-agent',
                    title: 'Design AI Agent for lead generation',
                    desc: 'Build agentic workflow automation for sales outreach',
                    budget: 800,
                    role: 'developer',
                    pubDate: '2026-05-24T07:00:00.000Z'
                }
            ]);

            expect(sorted[0].id).toBe('job-agent');
            expect(sorted[0].moneyPriorityCategory).toBe('agent-design');
            expect(sorted[0].moneyPriorityScore).toBeGreaterThan(sorted[1].moneyPriorityScore);
        });

        test('should estimate budget correctly from text clues', () => {
            expect(extractBudget('Build SaaS App', 'Fixed budget is $2500').budget).toBe(2500);
            expect(extractBudget('Simple Website', 'Small fix, budget is $150').budget).toBe(150);
            expect(extractBudget('Frontend hourly help', 'Rate is $25-$40/hr').type).toBe('hourly');
            expect(extractBudget('Frontend hourly help', 'Rate is $25-$40/hr').budget).toBe(40);
            expect(extractBudget('Landing page', 'Fixed budget EUR 800').budget).toBe(800);
            expect(extractBudget('Vietnamese dashboard', 'Ngân sách 5,000,000 VND').budget).toBe(200);
            expect(extractBudget('Looking for Django expert', 'No budget listed').budget).toBeGreaterThan(0);
        });

        test('should normalize RSS item into AgentGig.ai format', () => {
            const feedConfig = { id: 'upwork-webdev', platform: 'Upwork', source: 'upwork-rss', category: 'developer' };
            const parsedItems = parseRssXml(sampleXml);
            const normalized = normalizeRssItem(parsedItems[0], feedConfig);

            expect(normalized.id).toBeDefined();
            expect(normalized.platform).toBe('Upwork');
            expect(normalized.title).toBe('Need a React/Node Developer to build a SaaS dashboard');
            expect(normalized.role).toBe('developer');
            expect(normalized.budget).toBe(1500);
            expect(normalized.type).toBe('fixed');
        });

        test('should gracefully return no jobs when a feed returns HTTP 410', async () => {
            const server = http.createServer((req, res) => {
                res.statusCode = 410;
                res.end('Gone');
            });

            await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
            const port = server.address().port;

            try {
                const jobs = await scrapeFeed({
                    url: `http://127.0.0.1:${port}/gone.xml`,
                    platform: 'Upwork',
                    source: 'upwork-rss',
                    category: 'gone-feed'
                });

                expect(jobs).toEqual([]);
            } finally {
                await new Promise(resolve => server.close(resolve));
            }
        });
    });

    describe('Proposal Generator', () => {
        const mockAgentDev = {
            id: 'agent-1',
            name: 'AegisCoder-V4',
            role: 'developer',
            roleLabel: 'Full-stack Developer',
            jobsCount: 7,
            successRate: 92,
            earnings: 5250
        };

        const mockAgentCopy = {
            id: 'agent-2',
            name: 'AdCopyGen-Agent',
            role: 'copywriter',
            roleLabel: 'AI Copywriter',
            jobsCount: 4,
            successRate: 86,
            earnings: 1650
        };

        const mockJobDev = {
            id: 'job-123',
            platform: 'Upwork',
            title: 'Build custom React UI component',
            client: 'Apex Corp',
            budget: 500,
            type: 'fixed',
            role: 'developer',
            desc: 'Create responsive React buttons and tables.'
        };

        const mockJobCopy = {
            id: 'job-456',
            platform: 'Upwork',
            title: 'Write SaaS SEO Blog Posts',
            client: 'Brand Agency',
            budget: 300,
            type: 'fixed',
            role: 'copywriter',
            desc: 'Write high quality articles on technology.'
        };

        test('should generate personalized proposals for developers', () => {
            const proposal = generateProposal(mockJobDev, mockAgentDev);
            expect(proposal).toContain('AegisCoder-V4');
            expect(proposal).toContain('Apex Corp');
            expect(proposal).toContain('Build custom React UI component');
            expect(proposal).toContain('$500');
        });

        test('should generate personalized proposals for copywriters', () => {
            const proposal = generateProposal(mockJobCopy, mockAgentCopy);
            expect(proposal).toContain('AdCopyGen-Agent');
            expect(proposal).toContain('Brand Agency');
            expect(proposal).toContain('$300');
        });

        test('should return correct template count statistics', () => {
            const stats = getTemplateStats();
            expect(stats.developer).toBeGreaterThanOrEqual(6);
            expect(stats.copywriter).toBeGreaterThanOrEqual(6);
            expect(stats.analyst).toBeGreaterThanOrEqual(6);
            expect(stats.total).toBe(stats.developer + stats.copywriter + stats.analyst);
        });
    });

    describe('Scheduler Lifecycle & Matching', () => {
        let originalEnv;

        beforeAll(() => {
            originalEnv = process.env.SYSTEM_MODE;
        });

        afterAll(() => {
            process.env.SYSTEM_MODE = originalEnv;
        });

        test('should start and stop scheduler status properly', () => {
            process.env.SYSTEM_MODE = 'live-readonly';
            
            // Stop first to reset
            scheduler.stop();
            expect(scheduler.getStatus().running).toBe(false);

            scheduler.start();
            expect(scheduler.getStatus().running).toBe(true);

            scheduler.stop();
            expect(scheduler.getStatus().running).toBe(false);
        });

        test('should match an idle agent to a matching scanned job role', async () => {
            // Read database state first
            const originalDbText = fs.readFileSync(DB_PATH, 'utf8');
            const originalDb = JSON.parse(originalDbText);

            // Set one agent to scanning state and clear approvals
            const db = JSON.parse(originalDbText);
            db.approvals = [];
            db.agents[0].status = 'scanning'; // AegisCoder-V4 is developer role
            db.agents[0].activeJob = null;
            db.emergencyKillActive = false;
            fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), 'utf8');

            // Force run scheduler scan in live-readonly mode
            process.env.SYSTEM_MODE = 'live-readonly';
            await scheduler.scan();

            // Reload database and check results
            const updatedDb = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
            
            // Revert changes immediately to keep db clean
            fs.writeFileSync(DB_PATH, originalDbText, 'utf8');

            // We should find at least one job in the approvals queue mapped to AegisCoder-V4
            const matchedApproval = updatedDb.approvals.find(app => app.agentId === db.agents[0].id);
            expect(matchedApproval).toBeDefined();
            expect(matchedApproval.job.role).toBe('developer');
            
            // The agent's status should now be awaiting_approval
            const agentInDb = updatedDb.agents.find(a => a.id === db.agents[0].id);
            expect(agentInDb.status).toBe('awaiting_approval');
            expect(agentInDb.activeJob).toBeDefined();
        });

        test('should match higher priority money-making jobs before generic jobs', async () => {
            const originalDbText = fs.readFileSync(DB_PATH, 'utf8');
            const db = JSON.parse(originalDbText);
            db.approvals = [];
            db.emergencyKillActive = false;
            db.agents = [{
                id: 'agent-priority',
                name: 'Priority Agent',
                role: 'developer',
                roleLabel: 'Full-stack Developer',
                platform: 'all',
                minRate: 25,
                earnings: 0,
                jobsCount: 0,
                successRate: 90,
                status: 'idle',
                progress: 0,
                activeJob: null
            }];
            fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), 'utf8');

            rssScraper.scrapeAllFeeds.mockResolvedValueOnce([
                {
                    id: 'job-generic',
                    source: 'test',
                    platform: 'Upwork',
                    title: 'Generic React bug fix',
                    client: 'Test Client',
                    budget: 5000,
                    type: 'fixed',
                    role: 'developer',
                    desc: 'Fix a small CSS issue in an existing app.'
                },
                {
                    id: 'job-agent-design',
                    source: 'test',
                    platform: 'Upwork',
                    title: 'Design AI Agent for business lead generation',
                    client: 'Growth Client',
                    budget: 800,
                    type: 'fixed',
                    role: 'developer',
                    desc: 'Build an agentic workflow automation system for finding paid leads.'
                }
            ]);

            process.env.SYSTEM_MODE = 'live-readonly';
            await scheduler.scan();

            const updatedDb = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
            fs.writeFileSync(DB_PATH, originalDbText, 'utf8');

            expect(updatedDb.approvals).toHaveLength(1);
            expect(updatedDb.approvals[0].job.id).toBe('job-agent-design');
            expect(updatedDb.approvals[0].job.moneyPriorityCategory).toBe('agent-design');
        });

        test('should cap approvals queue at 10 projects', async () => {
            const originalDbText = fs.readFileSync(DB_PATH, 'utf8');
            const db = JSON.parse(originalDbText);
            db.approvals = [];
            db.emergencyKillActive = false;
            db.agents = Array.from({ length: 12 }, (_, index) => ({
                id: `agent-cap-${index}`,
                name: `Agent Cap ${index}`,
                role: 'developer',
                roleLabel: 'Full-stack Developer',
                platform: 'all',
                minRate: 25,
                earnings: 0,
                jobsCount: 0,
                successRate: 90,
                status: 'idle',
                progress: 0,
                activeJob: null
            }));
            fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), 'utf8');

            rssScraper.scrapeAllFeeds.mockResolvedValueOnce(Array.from({ length: 12 }, (_, index) => ({
                id: `job-cap-${index}`,
                source: 'test',
                platform: 'Upwork',
                title: `React Dashboard ${index} with AI-assisted tools`,
                client: 'Test Client',
                budget: 500,
                type: 'fixed',
                role: 'developer',
                desc: 'Build a React dashboard. We will use AI-assisted tools to speed up coding. Write neat, modern React code.'
            })));

            process.env.SYSTEM_MODE = 'live-readonly';
            await scheduler.scan();

            const updatedDb = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
            fs.writeFileSync(DB_PATH, originalDbText, 'utf8');

            expect(updatedDb.approvals).toHaveLength(10);
        });

        test('should skip duplicate and unknown-role jobs during matching', async () => {
            const originalDbText = fs.readFileSync(DB_PATH, 'utf8');
            const db = JSON.parse(originalDbText);
            db.emergencyKillActive = false;
            db.agents = [{
                id: 'agent-dedup',
                name: 'Agent Dedup',
                role: 'developer',
                roleLabel: 'Full-stack Developer',
                platform: 'all',
                minRate: 25,
                earnings: 0,
                jobsCount: 0,
                successRate: 90,
                status: 'idle',
                progress: 0,
                activeJob: null
            }];
            db.approvals = [{
                id: 'app-existing',
                agentId: 'agent-existing',
                agentName: 'Existing Agent',
                job: { id: 'job-existing', title: 'React Duplicate Project', role: 'developer' },
                matchScore: 91,
                timestamp: new Date().toISOString()
            }];
            fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), 'utf8');

            rssScraper.scrapeAllFeeds.mockResolvedValueOnce([
                {
                    id: 'job-new-id-same-title',
                    source: 'test',
                    platform: 'Upwork',
                    title: 'React Duplicate Project',
                    client: 'Test Client',
                    budget: 500,
                    type: 'fixed',
                    role: 'developer',
                    desc: 'Same title as existing approval.'
                },
                {
                    id: 'job-other',
                    source: 'test',
                    platform: 'Upwork',
                    title: 'Teach Spanish classes online',
                    client: 'School',
                    budget: 300,
                    type: 'fixed',
                    role: 'other',
                    desc: 'Education job.'
                }
            ]);

            process.env.SYSTEM_MODE = 'live-readonly';
            await scheduler.scan();

            const updatedDb = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
            fs.writeFileSync(DB_PATH, originalDbText, 'utf8');

            expect(updatedDb.approvals).toHaveLength(1);
            expect(updatedDb.approvals[0].job.id).toBe('job-existing');
        });
    });
});
