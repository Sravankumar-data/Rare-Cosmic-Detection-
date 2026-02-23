#!/bin/bash

# start.sh - Premium Launcher for Cosmic Oracle
# Optimized for macOS/Linux

# --- Aesthetics ---
RED='\033[0;31m'
GREEN='\033[0;32m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
YELLOW='\033[1;33m'
BOLD='\033[1m'
NC='\033[0m' # No Color

echo -e "${CYAN}${BOLD}"
echo "   ______ ____   _____ __  ___ ____ ______   ____   ____   ___   ______ __     ______"
echo "  / ____// __ \ / ___//  |/  //  _// ____/  / __ \ / __ \ /   | / ____// /    / ____/"
echo " / /    / / / / \__ \/ /|_/ / / / / /      / / / // /_/ // /| |/ /    / /    / __/   "
echo "/ /___ / /_/ / ___/ / /  / /_/ / / /___   / /_/ // _, _// ___ / /___ / /___ / /____ "
echo "\____/ \____/ /____/_/  /_//___/\____/   \____//_/ |_|/_/  |_\____//_____//______/ "
echo -e "${NC}"
echo -e "${BLUE}${BOLD}>>> COSMIC ORACLE MISSION CONTROL INITIALIZING...${NC}\n"

# --- 1. Environment Validation ---

# Check for .env file
if [ ! -f ".env" ]; then
    echo -e "${YELLOW}[WARN] .env file not found. Creating from template...${NC}"
    if [ -f ".env.example" ]; then
        cp .env.example .env
        echo -e "${GREEN}[OK] .env created. Please add your GROQ_API_KEY if needed.${NC}"
    else
        touch .env
        echo -e "${YELLOW}[WARN] No .env.example found. Created empty .env file.${NC}"
    fi
fi

# Check for Python
if ! command -v python3 &> /dev/null; then
    echo -e "${RED}[ERROR] Python 3 is required but not installed.${NC}"
    exit 1
fi

# Check for Docker
DOCKER_AVAILABLE=false
if command -v docker &> /dev/null && docker info &> /dev/null; then
    DOCKER_AVAILABLE=true
fi

# --- 2. Mode Selection ---

echo -e "${BOLD}Select Operation Mode:${NC}"
echo -e "  ${CYAN}1)${NC} LOCAL (Fast, auto-manages venv)"
if [ "$DOCKER_AVAILABLE" = true ]; then
    echo -e "  ${CYAN}2)${NC} DOCKER (Clean, isolated, uses docker-compose)"
else
    echo -e "  ${RED}2) DOCKER (Unavailable - Docker not running)${NC}"
fi
echo -e "  ${CYAN}3)${NC} CANCEL"

read -p "Selection [1-3]: " mode_choice

case $mode_choice in
    1)
        echo -e "\n${BLUE}[INFO] Launching LOCAL mode...${NC}"
        chmod +x run_local.sh
        ./run_local.sh
        ;;
    2)
        if [ "$DOCKER_AVAILABLE" = false ]; then
            echo -e "${RED}[ERROR] Docker is not available.${NC}"
            exit 1
        fi
        echo -e "\n${BLUE}[INFO] Launching DOCKER mode...${NC}"
        
        # Find Available Port
        API_PORT=${API_PORT:-8000}
        while lsof -i:$API_PORT >/dev/null; do
            echo -e "${YELLOW}[WARN] Port $API_PORT is busy, trying $((API_PORT+1))...${NC}"
            ((API_PORT++))
        done
        export API_PORT
        
        docker-compose up -d --build api
        
        echo -e "\n${GREEN}✅ System is Live via Docker!${NC}"
        echo -e "👉 Access App: ${BOLD}http://localhost:$API_PORT/login.html${NC}"
        
        # Auto-open browser on macOS
        if [[ "$OSTYPE" == "darwin"* ]]; then
            sleep 2
            open "http://localhost:$API_PORT/login.html"
        fi
        ;;
    *)
        echo -e "${YELLOW}Mission Aborted.${NC}"
        exit 0
        ;;
esac
