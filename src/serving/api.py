"""
FastAPI service for Few-Shot Model Inference.
"""

import logging
import sys
import os
from contextlib import asynccontextmanager
from pathlib import Path
from typing import List, Dict, Any
import json
import subprocess

import httpx
try:
    import torch
except ImportError:
    torch = None

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

# Ensure src/ is importable
PROJECT_ROOT = Path(__file__).resolve().parents[2]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

try:
    from src.models.fewshot.protonet import ProtoNet, SimpleEmbedding
except ImportError:
    ProtoNet = None
    SimpleEmbedding = None

from src.serving.chat_agent import ChatAgent

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("serving")

# Global model variable
model = None
embedding = None
chat_agent = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Load model on startup."""
    global model, embedding
    model_path = PROJECT_ROOT / "artifacts/models/final_model.pt"
    
    # Initialize model structure regardless of file existence (for structure)
    if torch and SimpleEmbedding:
        embedding = SimpleEmbedding(feature_dim=64)
        model = ProtoNet(embedding=embedding)
    
    # Initialize Chat Agent
    global chat_agent
    chat_agent = ChatAgent()

    if model_path.exists() and model:
        logger.info("Loading model from %s...", model_path)
        try:
            state_dict = torch.load(model_path, map_location=torch.device('cpu'))
            model.load_state_dict(state_dict)
            model.eval()
            logger.info("Model loaded successfully.")
        except Exception as e:
            logger.error("Failed to load model: %s", e)
    else:
        logger.warning("Model not found or Torch missing. Running in mock mode.")
    
    yield
    
    # Cleanup
    model = None


# Initialize FastAPI app
app = FastAPI(title="Astronomy Few-Shot API", lifespan=lifespan)

# Add CORS middleware to allow requests from the dashboard
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allow all origins
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount static files
app.mount("/src", StaticFiles(directory=PROJECT_ROOT / "src"), name="src")
app.mount("/solar_sys", StaticFiles(directory=PROJECT_ROOT / "solar_sys"), name="solar_sys")


# Pydantic models
class PredictionRequest(BaseModel):
    features: List[float]


class EmbeddingResponse(BaseModel):
    embedding: List[float]


class ChatRequest(BaseModel):
    message: str


# API Routes
@app.get("/health")
async def health():
    """Health check endpoint."""
    return {"status": "healthy"}


@app.get("/api/datasets/status")
async def get_dataset_status():
    """Check the status of datasets in the data/ directory."""
    data_dir = PROJECT_ROOT / "data"
    
    datasets = {
        "ztf": {"name": "Zwicky Transient Facility", "status": "pending", "size": "0 B"},
        "tess": {"name": "TESS Exoplanet Survey", "status": "pending", "size": "0 B"},
        "mast": {"name": "MAST Archive", "status": "pending", "size": "0 B"},
        "sim": {"name": "Cosmic Simulation", "status": "ready", "size": "1.2 GB"} # Mock simulation data
    }

    def get_dir_size(path: Path) -> str:
        total = 0
        try:
            for entry in path.rglob('*'):
                if entry.is_file():
                    total += entry.stat().st_size
            if total > 1024 * 1024 * 1024:
                return f"{total / (1024 * 1024 * 1024):.2f} GB"
            elif total > 1024 * 1024:
                return f"{total / (1024 * 1024):.2f} MB"
            elif total > 1024:
                return f"{total / 1024:.2f} KB"
            return f"{total} B"
        except Exception:
            return "Unknown"

    # Check Raw Data
    for key in ["ztf", "tess", "mast"]:
        raw_path = data_dir / "raw" / key
        processed_path = data_dir / "processed" / key
        
        if processed_path.exists() and any(processed_path.iterdir()):
            datasets[key]["status"] = "processed"
            datasets[key]["size"] = get_dir_size(processed_path)
        elif raw_path.exists() and any(raw_path.iterdir()):
            datasets[key]["status"] = "downloaded"
            datasets[key]["size"] = get_dir_size(raw_path)
        else:
            datasets[key]["status"] = "pending"

    return datasets


@app.get("/api/solar/flux")
async def get_solar_flux():
    """Proxies NOAA SWPC 6-hour X-ray flux data."""
    try:
        url = "https://services.swpc.noaa.gov/json/goes/primary/xrays-6-hour.json"
        # Add headers to mimic a browser/script to avoid potential blocks
        headers = {
            "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
            "Accept": "application/json"
        }
        async with httpx.AsyncClient() as client:
            # Increased timeout to 15s for stability
            logger.info("Fetching NOAA data from %s...", url)
            resp = await client.get(url, timeout=15.0, headers=headers)
            
            if resp.status_code == 200:
                data = resp.json()
                logger.info("NOAA fetch success: %d records", len(data))
                return data
            
            logger.error(f"NOAA fetch failed with status: {resp.status_code}")
            return [{"error": f"HTTP Error {resp.status_code}"}]
            
    except Exception as e:
        logger.error(f"Error fetching solar data: {e}")
        # Return the error so frontend can see it
        return [{"error": str(e)}]

@app.get("/api/pipeline/status")
async def get_pipeline_status():
    """Return pipeline status based on DVC and model artifacts."""
    
    # Check for real-time status file first
    status_file = PROJECT_ROOT / "artifacts/pipeline_status.json"
    if status_file.exists():
        try:
            with status_file.open() as f:
                return json.load(f)
        except Exception as e:
            logger.error(f"Failed to read status file: {e}")

    # Fallback to logic based on artifacts
    model_path = PROJECT_ROOT / "artifacts/models/final_model.pt"
    dvc_lock = PROJECT_ROOT / "dvc.lock"
    
    steps = [
        {"name": "Data Ingestion", "status": "pending"},
        {"name": "Preprocessing", "status": "pending"},
        {"name": "Model Training", "status": "pending", "progress": 0},
        {"name": "Evaluation", "status": "pending"},
        {"name": "Deployment", "status": "pending"}
    ]
    
    # Logic to determine status
    data_dir = PROJECT_ROOT / "data"
    has_raw = (data_dir / "raw").exists() and any((data_dir / "raw").iterdir())
    has_processed = (data_dir / "processed").exists() and any((data_dir / "processed").iterdir())
    
    if has_raw:
        steps[0]["status"] = "completed"
        steps[1]["status"] = "running"
    
    if has_processed:
        steps[0]["status"] = "completed"
        steps[1]["status"] = "completed"
        steps[2]["status"] = "running"
        steps[2]["progress"] = 10
        
    if model_path.exists():
        steps[0]["status"] = "completed"
        steps[1]["status"] = "completed"
        steps[2]["status"] = "completed"
        steps[2]["progress"] = 100
        steps[3]["status"] = "completed" # Assume eval runs after training
        steps[4]["status"] = "ready"

    # Mock metrics for now, or read from mlflow if available
    metrics = {
        "training_accuracy": 0.92 if model_path.exists() else 0.0,
        "system_load": 35
    }

    return {
        "steps": steps,
        "metrics": metrics
    }


@app.post("/api/pipeline/run")
async def run_pipeline():
    """Trigger the training pipeline."""
    try:
        # Run training in a separate process
        subprocess.Popen([sys.executable, "-m", "src.training.main"])
        return {"status": "started", "message": "Pipeline triggered successfully"}
    except Exception as e:
        logger.error(f"Failed to start pipeline: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/stars")
async def get_stars():
    """Return a sample of bright stars with positions for 3D visualization."""
    stars = [
        {"name": "Sirius", "ra": 101.29, "dec": -16.72, "magnitude": -1.46, "distance": 8.6, "color": "#A0C8FF"},
        {"name": "Canopus", "ra": 95.99, "dec": -52.70, "magnitude": -0.72, "distance": 310, "color": "#F0F0F0"},
        {"name": "Arcturus", "ra": 213.92, "dec": 19.18, "magnitude": -0.05, "distance": 37, "color": "#FFD2A1"},
        {"name": "Vega", "ra": 279.23, "dec": 38.78, "magnitude": 0.03, "distance": 25, "color": "#A0C8FF"},
        {"name": "Capella", "ra": 79.17, "dec": 45.99, "magnitude": 0.08, "distance": 43, "color": "#FFEBA1"},
        {"name": "Rigel", "ra": 78.63, "dec": -8.20, "magnitude": 0.12, "distance": 860, "color": "#9DB4FF"},
        {"name": "Procyon", "ra": 114.83, "dec": 5.23, "magnitude": 0.34, "distance": 11.5, "color": "#FFF5C3"},
        {"name": "Betelgeuse", "ra": 88.79, "dec": 7.41, "magnitude": 0.50, "distance": 640, "color": "#FF9D6F"},
        {"name": "Altair", "ra": 297.70, "dec": 8.87, "magnitude": 0.77, "distance": 17, "color": "#FFFFFF"},
        {"name": "Aldebaran", "ra": 68.98, "dec": 16.51, "magnitude": 0.85, "distance": 65, "color": "#FFC587"}
    ]
    return {"stars": stars}


@app.get("/api/predictions/upcoming")
async def get_upcoming_predictions():
    """Return real upcoming predictions from ZTF stream."""
    try:
        # Try to fetch real ZTF alerts
        ztf_dir = PROJECT_ROOT / "data/raw/ztf"
        if ztf_dir.exists():
            alerts = []
            # Gather all json records
            for f in sorted(ztf_dir.glob("record_*.json"), reverse=True)[:10]:
                try:
                    data = json.loads(f.read_text())
                    # Calculate simplified "probability" based on magnitude (mock logic for now)
                    # Lower mag = brighter = higher "probability" or interest
                    mag = data.get("mag_psf", 20)
                    prob = max(0, min(100, int((25 - mag) * 10))) 
                    
                    alerts.append({
                        "event": f"ZTF Object {data.get('object_id', 'Unknown')}",
                        "countdown": f"MJD {data.get('mjd', 0):.2f}", # Display MJD as countdown placeholder
                        "probability": prob / 100.0,
                        "type": "critical" if prob > 80 else "info",
                        "details": f"Mag: {mag:.2f} | Filter: {data.get('filter')}"
                    })
                except Exception:
                    continue
            
            if alerts:
                return alerts

    except Exception as e:
        logger.error(f"Failed to read real data: {e}")

    # Fallback to mock if no data found
    return [
        {
            "event": "Supernova SN2024",
            "countdown": "01:33:33",
            "probability": 0.98,
            "type": "critical"
        },
        {
             "event": "Solar Flare X1",
             "probability": 0.75,
             "details": "Active Region 1234",
             "type": "warning"
        }
    ]


@app.get("/api/user/stats")
async def get_user_stats():
    """Return mock user statistics."""
    return {
        "name": "Alex Johnson",
        "rank": "Data Analyst",
        "clearance": "Standard User",
        "joined": "2023-11-15",
        "tasks_completed": 85,
        "projects_contributed": 14,
        "recent_activity": [
            {"action": "Logged in", "time": "09:45 UTC"},
            {"action": "Submitted new query", "time": "10:12 UTC"},
            {"action": "Updated profile", "time": "11:30 UTC"}
        ]
    }

        ]
    }


@app.post("/api/chat")
async def chat_with_avatar(request: ChatRequest):
    """Chat with the AI Commander."""
    if not chat_agent:
        return {"response": "AI Agent initializing... please wait."}
    
    response = await chat_agent.get_response(request.message)
    return {"response": response}
@app.post("/predict", response_model=EmbeddingResponse)
async def predict(request: PredictionRequest):
    """Model prediction endpoint."""
    if model is None or torch is None:
        raise HTTPException(status_code=503, detail="Model not loaded or torch missing")
    
    try:
        input_tensor = torch.tensor(request.features, dtype=torch.float32).unsqueeze(0)  # [1, dim]
        with torch.no_grad():
            embedding_vector = model.embedding(input_tensor)
        return EmbeddingResponse(embedding=embedding_vector.squeeze(0).tolist())
    except Exception as e:
        logger.error("Prediction failed: %s", e)
        raise HTTPException(status_code=500, detail=str(e))


# Serve the dashboard.html as the homepage
@app.get("/")
async def read_root():
    """Serve the 3D space explorer dashboard as homepage."""
    dashboard_path = PROJECT_ROOT / "dashboard.html"
    if not dashboard_path.exists():
        raise HTTPException(status_code=404, detail="Dashboard not found")
    return FileResponse(dashboard_path)


@app.get("/pipeline.html")
async def read_pipeline():
    """Serve the MLOps pipeline dashboard."""
    pipeline_path = PROJECT_ROOT / "pipeline.html"
    if not pipeline_path.exists():
        raise HTTPException(status_code=404, detail="Pipeline page not found")
    return FileResponse(pipeline_path)


@app.get("/explore.html")
async def read_explore():
    """Serve the Solar System exploration page."""
    explore_path = PROJECT_ROOT / "explore.html"
    if not explore_path.exists():
        raise HTTPException(status_code=404, detail="Explore page not found")
    return FileResponse(explore_path)


@app.get("/login.html")
async def read_login():
    """Serve the login page."""
    login_path = PROJECT_ROOT / "login.html"
    if not login_path.exists():
        raise HTTPException(status_code=404, detail="Login page not found")
    return FileResponse(login_path)


@app.get("/dashboard.html")
async def read_dashboard():
    """Serve the dashboard page."""
    dashboard_path = PROJECT_ROOT / "dashboard.html"
    if not dashboard_path.exists():
        raise HTTPException(status_code=404, detail="Dashboard not found")
    return FileResponse(dashboard_path)


@app.get("/datastreams.html")
async def read_datastreams():
    """Serve the data streams page."""
    datastreams_path = PROJECT_ROOT / "datastreams.html"
    if not datastreams_path.exists():
        raise HTTPException(status_code=404, detail="Data streams page not found")
    return FileResponse(datastreams_path)
