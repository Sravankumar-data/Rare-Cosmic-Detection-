#!/bin/bash

# run_local.sh - Run the project locally without Docker

echo "🚀 Starting Local Dev Environment..."

# 1. Check for Python
if ! command -v python3 &> /dev/null; then
    echo "❌ Python3 is not installed."
    exit 1
fi

# 2. Setup Virtual Environment
if [ ! -d "venv" ]; then
    echo "📦 Creating virtual environment..."
    python3 -m venv venv
fi

# 3. Activate Virtual Environment
source venv/bin/activate

# 4. Install Dependencies
echo "⬇️  Installing dependencies..."
pip install -r requirements.txt

# 5. Start API
echo "✅ Starting API Server..."
API_PORT=${API_PORT:-8000}

# 4.5 Check for Port Conflicts & Auto-Fix
echo "🔍 Checking port $API_PORT..."
PID=$(lsof -ti :$API_PORT)
if [ ! -z "$PID" ]; then
    echo "⚠️  Port $API_PORT is in use by PID $PID. Killing it..."
    kill -9 $PID
    sleep 1
    echo "✅ Port cleared."
fi

echo "👉 API Docs: http://localhost:$API_PORT/docs"
echo "👉 Access App: http://localhost:$API_PORT/login.html"

# Run with uvicorn directly
# We use proper python module syntax to avoid path issues
python3 -m uvicorn src.serving.api:app --host 0.0.0.0 --port $API_PORT --reload
