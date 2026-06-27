@echo off
setlocal
cd /d "%~dp0"

echo =========================================================
echo   AGENTGIG.AI - KICH HOAT HE THONG TOAN DIEN
echo   Phien ban: v1.0.0-pilot-ready
echo =========================================================
echo.

:: Check if node_modules exists
if not exist "node_modules" (
    echo [!] Chua cai dat dependencies. Dang chay pnpm install...
    call pnpm install
    echo.
)

set "PORT=8012"
set "SYSTEM_MODE=live-readonly"

echo [1/3] Dang khoi dong Backend REST API Server (Port %PORT%, %SYSTEM_MODE%)...
start "AgentGig Backend Server - LIVE READONLY" /min cmd /c "set PORT=%PORT%&& set SYSTEM_MODE=%SYSTEM_MODE%&& node server/server.js"

echo [2/3] Cho Backend san sang trong 3 giay...
timeout /t 3 /nobreak >nul

echo [3/3] Dang khoi dong Frontend Dashboard (Port 8000)...
start "AgentGig Frontend Dashboard" /min npx.cmd serve -l 8000 .

timeout /t 2 /nobreak >nul

echo [*] Dang mo giao dien Dashboard trong trinh duyet...
start "" "http://localhost:8000/?api=http://localhost:%PORT%"

echo.
echo =========================================================
echo   HE THONG DA KICH HOAT THANH CONG!
echo.
echo   Backend API Server:   http://localhost:8012
echo   Dashboard UI:         http://localhost:8000/?api=http://localhost:%PORT%
echo   Health Check:         http://localhost:%PORT%/api/health
echo   Scanner Status:       http://localhost:%PORT%/api/scanner/status
echo.
echo   System Mode:          %SYSTEM_MODE% (an toan)
echo   Scanner:              Tu dong quet viec that moi 5 phut
echo.
echo   HUONG DAN KIEM TIEN THAT:
echo   1. Mo Dashboard tai http://localhost:8000
echo   2. Bat Autopilot de cac Agent tu dong quet viec
echo   3. Xem danh sach viec that trong Approval Queue
echo   4. Nhan Phe Duyet de tao goi nop thu cong trong Manual Pilot Board
echo   5. Doc, sua, va nop proposal ben ngoai repo bang tai khoan duoc phep
echo   6. Khi nhan tien, vao Revenue Proof Ledger de ghi nhan proof that
echo.
echo   De dung he thong, dong tat ca cua so lenh con lai.
echo =========================================================
echo.
pause
