#!/bin/bash

# start.sh - Start the Adaptive MLOps Project

echo "🚀 Initializing Adaptive MLOps Framework..."

# 1. Check for Docker
DOCKER_RUNNING=false
if command -v docker &> /dev/null; then
    if docker info &> /dev/null; then
        DOCKER_RUNNING=true
        echo "✅ Docker is running."
    else
        echo "⚠️  Docker is installed but not running."
    fi
else
    echo "⚠️  Docker is not installed."
fi

if [ "$DOCKER_RUNNING" = false ]; then
    echo "⚠️  Cannot use Docker. Falling back to local run..."
    ./run_local.sh
    exit $?
fi

# 2. Find Available Port
API_PORT=8000
while lsof -i:$API_PORT >/dev/null; do
    echo "⚠️  Port $API_PORT is busy, trying next..."
    ((API_PORT++))
done
export API_PORT
echo "✅ Using Port: $API_PORT"

# 3. Build and Start Services
echo "🐳 Building and starting services..."
docker-compose up -d api

# 4. Start Local Dashboard Server (Legacy/Optional - now we use API)
# (Kept for compatibility, but API now serves files)

echo ""
echo "🎉 System is Live!"
echo "---------------------------------------------------"
echo "👉 API Docs:      http://localhost:$API_PORT/docs"
echo "👉 Access App:    http://localhost:$API_PORT/login.html"
echo "---------------------------------------------------"
echo "To stop the system, run: docker-compose down"
