@echo off
title Strategic Learning Platform - Stop Server

echo Stopping any dev server running on port 3016...

set FOUND=0
for /f "tokens=5" %%P in ('netstat -ano ^| findstr ":3016 " ^| findstr "LISTENING"') do (
    echo Killing PID %%P
    taskkill /PID %%P /F >nul 2>&1
    set FOUND=1
)

if "%FOUND%"=="0" (
    echo No server was running on port 3016.
) else (
    echo Server stopped.
)

timeout /t 2 /nobreak >nul
