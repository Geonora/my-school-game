@echo off
setlocal
title Strategic Learning Platform - Setup

cd /d "%~dp0"

REM Detect "nopause" flag so start.bat can call this without an extra prompt.
set "NOPAUSE=0"
if /i "%~1"=="nopause" set "NOPAUSE=1"

echo.
echo === Strategic Learning Platform - Setup =========================
echo  Getting your computer ready to run the app.
echo  Safe to re-run any time; nothing will be overwritten.
echo =================================================================
echo.

REM ---- 1. Node.js -------------------------------------------------------
where node >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Node.js was not found on this machine.
    echo Install the LTS release from https://nodejs.org and run setup.bat again.
    echo.
    goto :fail
)

REM ---- 2. npm -----------------------------------------------------------
where npm >nul 2>&1
if errorlevel 1 (
    echo [ERROR] npm was not found on this machine.
    echo Reinstall Node.js from https://nodejs.org and run setup.bat again.
    echo.
    goto :fail
)

REM ---- 3. .env file -----------------------------------------------------
if not exist ".env" (
    echo Creating .env from .env.example with a freshly generated AUTH_SECRET...
    call node scripts\bootstrap-env.mjs
    if errorlevel 1 (
        echo [ERROR] Failed to create .env file.
        echo.
        goto :fail
    )
) else (
    echo .env already exists — keeping your existing configuration.
)

REM ---- 4. Dependencies --------------------------------------------------
if not exist "node_modules" (
    echo.
    echo Installing dependencies for the first time. This can take a few minutes...
    call npm install
    if errorlevel 1 (
        echo.
        echo [ERROR] npm install failed.
        echo Check your internet connection and try running setup.bat again.
        echo.
        goto :fail
    )
) else (
    echo Dependencies already installed — skipping npm install.
)

REM ---- 5. Prisma client -------------------------------------------------
echo.
echo Generating database client...
call npx --no-install prisma generate
if errorlevel 1 (
    echo.
    echo [ERROR] Failed to generate the Prisma client.
    echo Try deleting the node_modules folder and running setup.bat again.
    echo.
    goto :fail
)

REM ---- 6. Database schema ----------------------------------------------
echo.
echo Applying database schema (creating the SQLite database if needed)...
call npx --no-install prisma db push --skip-generate
if errorlevel 1 (
    echo.
    echo [ERROR] Failed to apply the database schema.
    echo If Prisma Studio or another tool has the database file open, close it and try again.
    echo.
    goto :fail
)

echo.
echo =================================================================
echo  Setup complete. Run start.bat to launch the app.
echo =================================================================
echo.

if "%NOPAUSE%"=="0" pause
endlocal
exit /b 0

:fail
if "%NOPAUSE%"=="0" pause
endlocal
exit /b 1
