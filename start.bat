@echo off
title KEEP THIS WINDOW OPEN - Strategic Learning Platform Server

cd /d "%~dp0"

echo.
echo #################################################################
echo #                                                               #
echo #   !!!  DO NOT CLOSE THIS WINDOW WHILE USING THE APP  !!!      #
echo #                                                               #
echo #   This black window IS the server. If you close it, the       #
echo #   website stops working and you will get a "connection        #
echo #   reset" error in your browser.                               #
echo #                                                               #
echo #   When you are done using the app, click this window and      #
echo #   press Ctrl+C, or just close it then.                        #
echo #                                                               #
echo #################################################################
echo.
echo Strategic Learning Platform - http://localhost:3016
echo.

REM Run the bootstrap setup first. It is idempotent: fast on subsequent
REM launches, and does the heavy lifting (Node check, npm install, .env,
REM Prisma client, database schema) on a fresh machine. A copy of its
REM output is written to setup-log.txt so it can be inspected after the fact.
call "%~dp0setup.bat" nopause > "%~dp0setup-log.txt" 2>&1
set "SETUP_RC=%ERRORLEVEL%"
type "%~dp0setup-log.txt"
if not "%SETUP_RC%"=="0" goto :setup_failed

REM Free port 3016 if a previous server is still running. Implemented via
REM PowerShell to avoid cmd's brittle parsing of nested parentheses inside
REM "for /f ... do ( ... )" blocks.
echo Checking for stale servers on port 3016...
powershell -NoProfile -ExecutionPolicy Bypass -Command "Get-NetTCPConnection -LocalPort 3016 -State Listen -ErrorAction SilentlyContinue | ForEach-Object { Write-Host ('Stopping stale server PID ' + $_.OwningProcess); Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }"

REM Launch a background watcher that polls the port and opens the browser
REM as soon as the dev server starts accepting connections. The logic lives
REM in a dedicated .ps1 file so we don't have to fight cmd/PowerShell
REM quoting in this batch script.
start "" /B powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "%~dp0scripts\open-browser-when-ready.ps1"

echo.
echo Launching the website server...
echo First-time compilation can take up to a minute. Please be patient.
echo The browser will open automatically once the server is ready.
echo.
echo ^>^>^> Remember: leave THIS window open while you use the app. ^<^<^<
echo.

REM Run the dev server in the foreground so logs are visible.
call npm run dev -- -p 3016

echo.
echo =================================================================
echo  Dev server stopped.
echo  Press any key to close this window.
echo =================================================================
REM Read from CON directly so an inherited closed stdin from npm/node
REM can't make pause exit immediately. If pause still fails for any reason,
REM the long timeout below holds the window open so the user can read it.
pause < CON 2>nul
if errorlevel 1 timeout /t 600 >nul
exit /b 0

:setup_failed
echo.
echo =================================================================
echo  [ERROR] Setup failed with exit code %SETUP_RC%.
echo  See the output above, or open setup-log.txt for the full log.
echo =================================================================
echo.
pause < CON 2>nul
if errorlevel 1 timeout /t 600
exit /b 1
