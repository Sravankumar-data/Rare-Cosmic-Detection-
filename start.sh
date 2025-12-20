#!/bin/bash

# start.sh - Start the Adaptive MLOps Project

echo "🚀 Initializing Adaptive MLOps Framework..."

# 1. Check for Docker
if ! command -v docker &> /dev/null; then
    echo "❌ Docker is not installed. Please install Docker Desktop first."
    exit 1
fi

echo "✅ Docker found."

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
