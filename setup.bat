@echo off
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
if exist ".env" goto :env_ok
echo Creating .env from .env.example with a freshly generated AUTH_SECRET...
call node scripts\bootstrap-env.mjs
if errorlevel 1 (
    echo [ERROR] Failed to create .env file.
    echo.
    goto :fail
)
goto :env_done
:env_ok
echo .env already exists. Keeping your existing configuration.
:env_done

REM ---- 4. Dependencies --------------------------------------------------
if not exist "node_modules" goto :install_deps
if not exist "node_modules\.bin\prisma.cmd" goto :repair_deps
goto :deps_ok
:install_deps
echo.
echo Installing dependencies for the first time. This can take a few minutes...
call npm install --include=dev
if errorlevel 1 (
    echo.
    echo [ERROR] npm install failed.
    echo Check your internet connection and try running setup.bat again.
    echo.
    goto :fail
)
goto :deps_done
:repair_deps
echo.
echo Dependencies are incomplete. Reinstalling missing packages...
call npm install --include=dev
if errorlevel 1 (
    echo.
    echo [ERROR] npm install failed.
    echo Check your internet connection and try running setup.bat again.
    echo.
    goto :fail
)
if not exist "node_modules\.bin\prisma.cmd" (
    echo.
    echo [ERROR] Prisma was still not installed after npm install.
    echo Try deleting node_modules and package-lock.json, then run setup.bat again.
    echo.
    goto :fail
)
goto :deps_done
:deps_ok
echo Dependencies already installed. Skipping npm install.
:deps_done

REM ---- 5. Prisma client -------------------------------------------------
echo.
echo Generating database client...
call "node_modules\.bin\prisma.cmd" generate
if errorlevel 1 (
    echo.
    echo [ERROR] Failed to generate the Prisma client.
    echo Try deleting the node_modules folder and running setup.bat again.
    echo.
    goto :fail
)

REM ---- 6. Database schema -----------------------------------------------
echo.
echo Applying database schema (creating the SQLite database if needed)...
call "node_modules\.bin\prisma.cmd" db push --skip-generate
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
exit /b 0

:fail
if "%NOPAUSE%"=="0" pause
exit /b 1
