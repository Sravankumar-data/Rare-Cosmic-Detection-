@echo off
echo ===================================================
echo   Adaptive MLOps Framework - Windows Launcher
echo ===================================================

:: Check for Docker
docker --version >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Docker is not installed or not in PATH.
    echo Please install Docker Desktop for Windows.
    pause
    exit /b 1
)

echo [INFO] Docker detected. Checking for available port...

:: Python/Powershell script to find free port
set "API_PORT=8000"
powershell -Command "$p=8000; while ((Get-NetTCPConnection -LocalPort $p -ErrorAction SilentlyContinue)) { $p++ }; [Environment]::SetEnvironmentVariable('API_PORT', $p, 'User')"

:: Read the variable back
for /f "tokens=*" %%i in ('powershell -Command "[Environment]::GetEnvironmentVariable('API_PORT', 'User')"') do set API_PORT=%%i

echo [INFO] Selected Port: %API_PORT%
set API_PORT=%API_PORT%

:: Build and Start
docker-compose up -d --build

echo.
echo ===================================================
echo   System Launches at: http://localhost:%API_PORT%/login.html
echo ===================================================
echo.
start http://localhost:%API_PORT%/login.html
pause
