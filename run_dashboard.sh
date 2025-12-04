#!/bin/bash
echo "🚀 Starting Astronomy MLOps Dashboard..."
PORT=8081
echo "🌍 Serving at http://localhost:$PORT/dashboard.html"
echo "⚠️  Press Ctrl+C to stop the server"

# Check if python3 is available
if command -v python3 &>/dev/null; then
    python3 -m http.server $PORT
else
    echo "❌ Python 3 is not installed. Please install Python 3 to run the local server."
    exit 1
fi
