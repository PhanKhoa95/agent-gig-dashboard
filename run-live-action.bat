@echo off
setlocal
cd /d "%~dp0"

echo =========================================================
echo   AGENTGIG.AI - LIVE-ACTION RUNNER
echo =========================================================
echo.
echo WARNING:
echo - This mode can trigger real proposal automation through VN-Auto/Apec.
echo - VN-Auto/Apec is the automation workstation: browser session, agent runner, and work execution surface.
echo - Use only with accounts you own/control and platform-permitted workflows.
echo - Every proposal must still be reviewed in the Approval Queue first.
echo - Do not store passwords, cookies, tokens, or payment data in this repo.
echo - Close existing run-all backend/frontend windows before running this mode.
echo.
set "CONFIRM="
set /p CONFIRM=Type LIVE-ACTION to confirm owner approval and continue: 
if /I not "%CONFIRM%"=="LIVE-ACTION" (
    echo.
    echo Live-action startup cancelled. No server was started.
    pause
    exit /b 1
)

:: Optional: if VN_AUTO_PATH points to the workstation executable, start it before the backend.
if defined VN_AUTO_PATH (
    if exist "%VN_AUTO_PATH%" (
        echo [0/4] Starting VN-Auto/Apec Automation Workstation from VN_AUTO_PATH...
        start "VN-Auto / Apec Automation Workstation" "%VN_AUTO_PATH%"
        timeout /t 5 /nobreak >nul
    ) else (
        echo [!] VN_AUTO_PATH is set but the file does not exist:
        echo     %VN_AUTO_PATH%
    )
) else (
    echo [0/4] VN_AUTO_PATH not set. Start VN-Auto/Apec Automation Workstation manually on port 20129 if needed.
)

if not exist "node_modules" (
    echo [!] Dependencies missing. Running pnpm install...
    call pnpm install
    echo.
)

set "PORT=8012"
if not defined FRONTEND_PORT set "FRONTEND_PORT=8002"
set "SYSTEM_MODE=live-action"
set "LIVE_ACTION_OWNER_CONFIRM=APPROVED_LIVE_ACTION_2026"
set "LIVE_ACTION_REQUIRE_BRIDGE=true"
if not defined APEC_BROWSER_API_URL set "APEC_BROWSER_API_URL=http://127.0.0.1:20129"

echo [1/4] Starting Backend REST API Server in LIVE-ACTION mode on port %PORT%...
start "AgentGig Backend Server - LIVE ACTION" /min cmd /c "set PORT=%PORT%&& set SYSTEM_MODE=%SYSTEM_MODE%&& set LIVE_ACTION_OWNER_CONFIRM=%LIVE_ACTION_OWNER_CONFIRM%&& set LIVE_ACTION_REQUIRE_BRIDGE=%LIVE_ACTION_REQUIRE_BRIDGE%&& set APEC_BROWSER_API_URL=%APEC_BROWSER_API_URL%&& node server/server.js"

echo [2/4] Waiting for backend...
timeout /t 3 /nobreak >nul

echo [3/4] Starting Frontend Dashboard on port %FRONTEND_PORT%...
start "AgentGig Frontend Dashboard - LIVE ACTION" /min npx.cmd serve -l %FRONTEND_PORT% .

timeout /t 2 /nobreak >nul

echo [4/4] Opening Dashboard...
start "" "http://localhost:%FRONTEND_PORT%/?api=http://localhost:%PORT%"

echo.
echo =========================================================
echo   LIVE-ACTION STARTED WITH OWNER CONFIRMATION
echo.
echo   Backend API:       http://localhost:%PORT%
echo   Dashboard UI:      http://localhost:%FRONTEND_PORT%/?api=http://localhost:%PORT%
echo   Apec Workstation:  %APEC_BROWSER_API_URL%
echo.
echo   If VN-Auto/Apec Workstation is not reachable, connector execution returns
echo   Apec Bridge Unavailable instead of pretending success.
echo.
echo   Stop: close the backend/frontend command windows.
echo =========================================================
echo.
pause
