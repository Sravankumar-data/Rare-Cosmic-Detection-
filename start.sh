#!/bin/bash

# start.sh - Start the Adaptive MLOps Project

echo "🚀 Initializing Adaptive MLOps Framework..."

# 1. Check for Docker
if ! command -v docker &> /dev/null; then
    echo "❌ Docker is not installed. Please install Docker Desktop first."
    exit 1
fi

echo "✅ Docker found."

# 2. Build and Start Services
echo "🐳 Building and starting services..."
docker-compose up -d api

# 3. Start Local Dashboard Server (if python is available)
if command -v python3 &> /dev/null; then
    echo "🌍 Starting Dashboard Server..."
    # Kill any existing server on 8081 to avoid conflicts
    lsof -ti:8081 | xargs kill -9 2>/dev/null
    nohup python3 -m http.server 8081 > dashboard.log 2>&1 &
    echo "✅ Dashboard running in background."
else
    echo "⚠️  Python 3 not found. Dashboard might not load locally."
fi

echo ""
echo "🎉 System is Live!"
echo "---------------------------------------------------"
echo "👉 API Docs:      http://localhost:8000/docs"
echo "👉 Dashboard:     http://localhost:8081/dashboard.html"
echo "👉 Login Page:    http://localhost:8081/login.html"
echo "---------------------------------------------------"
echo "To stop the system, run: docker-compose down"
