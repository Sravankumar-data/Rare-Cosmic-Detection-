#!/bin/bash

# train.sh - Transient Training Workflow

echo "🧠 Starting Transient Training Workflow..."
echo "   (Download -> Train -> Delete)"

# 1. Check for Docker
if ! command -v docker &> /dev/null; then
    echo "❌ Docker is not installed. Please install Docker Desktop first."
    exit 1
fi

# 2. Run Training Pipeline inside Docker
echo "🐳 Running DVC Pipeline inside Docker..."
# Clean up any stale DVC locks
rm -f .dvc/tmp/lock
# We use 'dvc repro --force' to ensure a fresh run and avoid lock issues
docker-compose run --rm trainer dvc repro --force

# 3. Check Success
if [ $? -eq 0 ]; then
    echo "✅ Training Successful!"
    echo "💾 Model saved to: artifacts/models/final_model.pt"
    
    # 4. Cleanup Data
    echo "🧹 Cleaning up raw and processed data..."
    rm -rf data/raw/*
    rm -rf data/processed/*
    # Keep the directories, just remove files
    touch data/raw/.gitkeep
    touch data/processed/.gitkeep
    
    echo "✨ Cleanup Complete. Data deleted."
else
    echo "❌ Training Failed. Data preserved for debugging."
    exit 1
fi
