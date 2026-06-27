@echo off
setlocal
cd /d "%~dp0"

echo AgentGig.ai - MATRIX Codex/Antigravity sync check
echo.

powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0.matrix\agent-sync\check-codex-antigravity-sync.ps1"
set "STATUS=%ERRORLEVEL%"

echo.
if "%STATUS%"=="0" (
    echo Sync check completed successfully.
) else (
    echo Sync check found missing required files. Review .matrix\agent-sync\LAST_SYNC_CHECK.md.
)

echo.
pause
exit /b %STATUS%

