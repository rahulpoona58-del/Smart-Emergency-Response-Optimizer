import os
import joblib
import logging
import pandas as pd
import numpy as np
from typing import Dict, Any, Tuple, Optional
from app.config import settings

logger = logging.getLogger(__name__)

# Cache instances in memory to bypass file reload latency
_models = {
    "hotspot": None,
    "demand": None,
    "hospital_load": None
}

def load_ml_model(model_name: str):
    """Loads model from disk, training if missing."""
    global _models
    if _models[model_name] is not None:
        return _models[model_name]

    model_path = os.path.join(settings.ML_MODEL_DIR, f"{model_name}_model.joblib")
    if not os.path.exists(model_path):
        logger.info(f"ML binary {model_name} not found. Triggering training auto-sync...")
        from app.ml.train import train_and_persist_all_models
        try:
            train_and_persist_all_models()
        except Exception as e:
            logger.error(f"Error training models on the fly: {e}")
            return None

    try:
        _models[model_name] = joblib.load(model_path)
        logger.info(f"Loaded ML model: {model_name}")
        return _models[model_name]
    except Exception as e:
        logger.error(f"Error loading model {model_name} from {model_path}: {e}")
        return None

def get_hotspot_prediction(hour: int, day_of_week: int, traffic_index: float, weather_code: int) -> float:
    """Predicts risk index probability (0.0 to 1.0)."""
    model = load_ml_model("hotspot")
    if not model:
        return 0.25 # Fallback baseline
        
    df = pd.DataFrame([{
        "hour": hour,
        "day_of_week": day_of_week,
        "traffic_index": traffic_index,
        "weather_code": weather_code
    }])
    try:
        # Predict class probabilities
        probs = model.predict_proba(df)
        return float(probs[0][1])
    except Exception as e:
        logger.error(f"Hotspot inference error: {e}")
        return 0.3

def get_demand_prediction(hour: int, day_of_week: int, traffic_index: float, weather_code: int) -> float:
    """Predicts continuous call demand volume."""
    model = load_ml_model("demand")
    if not model:
        return 2.5 # Fallback
        
    df = pd.DataFrame([{
        "hour": hour,
        "day_of_week": day_of_week,
        "traffic_index": traffic_index,
        "weather_code": weather_code
    }])
    try:
        pred = model.predict(df)
        return float(max(0.0, pred[0]))
    except Exception as e:
        logger.error(f"Demand inference error: {e}")
        return 2.0
