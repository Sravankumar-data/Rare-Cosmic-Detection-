#!/bin/bash

# run_local.sh - Premium Local Launcher for Cosmic Oracle

# --- Aesthetics ---
BLUE='\033[0;34m'
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
BOLD='\033[1m'
NC='\033[0m'

echo -e "${BLUE}${BOLD}>>> INITIALIZING LOCAL ENVIRONMENT...${NC}"

# 1. Setup Virtual Environment
if [ ! -d "venv" ]; then
    echo -e "${YELLOW}[INFO] Creating virtual environment...${NC}"
    python3 -m venv venv || { echo -e "${RED}[ERROR] Failed to create venv${NC}"; exit 1; }
fi

# 2. Activate Virtual Environment
echo -e "${BLUE}[INFO] Activating environment...${NC}"
source venv/bin/activate || { echo -e "${RED}[ERROR] Failed to activate venv${NC}"; exit 1; }

# 3. Install/Update Dependencies
echo -e "${BLUE}[INFO] Checking dependencies... (this may take a moment)${NC}"
python3 -m pip install --upgrade pip &> /dev/null
python3 -m pip install -r requirements.txt | grep -v 'already satisfied'

# 3.5 Validate Environment
echo -e "${BLUE}[INFO] Validating environment...${NC}"
if ! python3 -c "import uvicorn" &> /dev/null; then
    echo -e "${RED}[ERROR] Virtual environment appears corrupted (Uvicorn import failed).${NC}"
    read -p "Would you like to WIPEOUT the venv and start fresh? (y/n): " wipe_confirm
    if [[ $wipe_confirm == "y"* ]]; then
        echo -e "${YELLOW}[INFO] Nuking venv...${NC}"
        deactivate &> /dev/null
        rm -rf venv
        echo -e "${GREEN}[OK] Venv deleted. Please run ./start.sh again to recreate it.${NC}"
        exit 0
    else
        echo -e "${RED}[ERROR] Cannot continue with a broken environment.${NC}"
        exit 1
    fi
fi

# 4. Port Conflict Management
API_PORT=${API_PORT:-8000}
PID=$(lsof -ti :$API_PORT)
if [ ! -z "$PID" ]; then
    echo -e "${YELLOW}[WARN] Port $API_PORT is occupied by PID $PID.${NC}"
    read -p "Kill process $PID and continue? (y/n): " kill_confirm
    if [[ $kill_confirm == "y"* ]]; then
        kill -9 $PID
        echo -e "${GREEN}[OK] Port cleared.${NC}"
        sleep 1
    else
        echo -e "${RED}[ERROR] Cannot start server on occupied port.${NC}"
        exit 1
    fi
fi

echo -e "\n${GREEN}${BOLD}✅ LOCAL SERVER READY${NC}"
echo -e "👉 Access App: ${BOLD}http://localhost:$API_PORT/login.html${NC}"
echo -e "👉 API Docs:   http://localhost:$API_PORT/docs\n"

# Auto-open browser on macOS
if [[ "$OSTYPE" == "darwin"* ]]; then
    (sleep 2 && open "http://localhost:$API_PORT/login.html") &
fi

# 5. Start API
# We use python3 -m uvicorn for path reliability
python3 -m uvicorn src.serving.api:app --host 0.0.0.0 --port $API_PORT --reload
