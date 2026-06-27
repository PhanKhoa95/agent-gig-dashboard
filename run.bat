@echo off
setlocal
cd /d "%~dp0"

set "PORT=8015"
set "URL=http://127.0.0.1:%PORT%"

echo Starting AgentGig.ai dashboard at %URL%
echo Press Ctrl+C in this window to stop the local server.
echo.

where py >nul 2>nul
if %ERRORLEVEL%==0 (
    start "" "%URL%"
    py -3 -m http.server %PORT%
    goto :eof
)

where python >nul 2>nul
if %ERRORLEVEL%==0 (
    start "" "%URL%"
    python -m http.server %PORT%
    goto :eof
)

echo Python was not found on PATH.
echo You can still open index.html directly in a browser.
pause

