// =========================================================
// UI-CONTRACT.TEST.JS - STATIC CONTRACT CHECKS FOR LOCAL UX GATES
// =========================================================

const fs = require('fs');
const path = require('path');

const read = relativePath => fs.readFileSync(path.join(__dirname, '..', relativePath), 'utf8');

describe('Frontend local UX and fallback contracts', () => {
    const appSource = read('js/app.js');
    const apiClientSource = read('js/api-client.js');
    const htmlSource = read('index.html');
    const cssSource = read('css/style.css');

    test('should poll backend state every 3 seconds when online', () => {
        expect(appSource).toContain('statePollInterval = setInterval(pollState, 3000)');
        expect(appSource).toContain('const state = await api.getState()');
    });

    test('should sync server logs into the terminal and keep it scrolled to the latest entry', () => {
        expect(appSource).toContain('const serverLogs = state.logs || []');
        expect(appSource).toContain('logTerminalFeed.scrollTop = logTerminalFeed.scrollHeight');
    });

    test('should keep fleet filters client-side without touching background processing', () => {
        expect(appSource).toContain('filterRole.addEventListener("change", renderAgentCards)');
        expect(appSource).toContain('filterStatus.addEventListener("change", renderAgentCards)');
        expect(appSource).toContain('const filteredAgents = agents.filter(agent =>');
    });

    test('should enforce visible role lockouts in the operator UI', () => {
        expect(appSource).toContain('const isReadonly = userRole === "readonly"');
        expect(appSource).toContain('const isReviewer = userRole === "reviewer"');
        expect(appSource).toContain('autopilotCheckbox.disabled = isReadonly');
        expect(appSource).toContain('btnResetDemo.disabled = isReadonly || isReviewer');
        expect(appSource).toContain('btnKillSwitch.disabled = isReadonly');
    });

    test('should default to the documented backend port and keep localStorage fallback paths', () => {
        expect(apiClientSource).toContain('new URLSearchParams(window.location.search).get("api")');
        expect(apiClientSource).toContain('"http://localhost:8012"');
        expect(apiClientSource).toContain('this.mode = "offline"');
        expect(apiClientSource).toContain('localStorage.setItem("emergencyKillActive"');
        expect(apiClientSource).toContain('localStorage.setItem("scanner_status"');
    });

    test('should expose the manual first-dollar pilot board controls', () => {
        expect(htmlSource).toContain('id="manual-pilot-board"');
        expect(htmlSource).toContain('id="pilot-submissions-container"');
        expect(htmlSource).toContain('id="btn-export-pilot-pack"');
        expect(appSource).toContain('function renderManualPilotBoard()');
        expect(appSource).toContain('btn-pilot-copy');
        expect(appSource).toContain('btn-pilot-open');
        expect(appSource).toContain('manual-pilot-readiness');
        expect(apiClientSource).toContain('async getPilotSubmissions()');
        expect(apiClientSource).toContain('async updatePilotSubmissionStatus');
        expect(apiClientSource).toContain('getPilotSubmissionExportUrl');
        expect(apiClientSource).toContain('async updatePilotSubmissionProposal');
    });

    test('should avoid live-submit wording in live-readonly approval flow', () => {
        expect(appSource).not.toContain('Kích hoạt chào thầu live!');
        expect(appSource).toContain('Đã chuẩn bị gói nộp thủ công');
        expect(appSource).toContain('KHÔNG gửi proposal tự động trong live-readonly');
    });

    test('should include responsive layout guards for mobile and desktop viewports', () => {
        expect(cssSource).toContain('@media (max-width: 1024px)');
        expect(cssSource).toContain('@media (max-width: 640px)');
        expect(cssSource).toContain('overflow-x: hidden');
    });
});
