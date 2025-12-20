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

echo [INFO] Docker detected. Starting services...
echo.

:: Build and Start
docker-compose up --build

pause
