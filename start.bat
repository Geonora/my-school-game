@echo off
title Strategic Learning Platform - Dev Server

cd /d "%~dp0"

echo.
echo === Strategic Learning Platform =================================
echo  Starting dev server on http://localhost:3016
echo  Leave this window open while you use the app.
echo  Press Ctrl+C (or close this window) to stop the server.
echo =================================================================
echo.

REM Run the bootstrap setup first. It is idempotent — fast on subsequent
REM launches, and does the heavy lifting (Node check, npm install, .env,
REM Prisma client, database schema) on a fresh machine.
call "%~dp0setup.bat" nopause
if errorlevel 1 (
    echo.
    echo [ERROR] Setup failed. See the messages above for details.
    echo.
    pause
    exit /b 1
)

REM Free port 3016 if a previous server is still running.
for /f "tokens=5" %%P in ('netstat -ano ^| findstr ":3016 " ^| findstr "LISTENING"') do (
    echo Stopping stale server on port 3016 (PID %%P)...
    taskkill /PID %%P /F >nul 2>&1
)

REM Open the browser after a short delay (in parallel with the server).
start "" /B powershell -NoProfile -WindowStyle Hidden -Command "Start-Sleep -Seconds 10; Start-Process 'http://localhost:3016'"

echo.
echo Launching Next.js dev server...
echo.

REM Run the dev server in the foreground so logs are visible.
call npm run dev -- -p 3016

echo.
echo =================================================================
echo  Dev server stopped.
echo  Press any key to close this window.
echo =================================================================
pause
