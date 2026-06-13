from datetime import datetime, timedelta
import math
import uuid
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Dict, Any
from app.database import get_db
from app.schemas import RLExperimentRequest, MLTrainRequest
from app.models.user import User
from app.models.rl_experiment import MLExperiment
from app.routers.auth import get_current_user
from app.services.rl_service import rl_service
from app.services.fl_service import fl_service
from app.services.copilot_service import copilot_service

router = APIRouter(prefix="/predict", tags=["AI Research & Experimentation"])

@router.get("/hotspots")
def predict_hotspots(city_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """
    Incident Hotspot Prediction.
    Algorithm: Random Forest Classifier.
    """
    # Returns simulated zone incident probability coordinates
    import random
    from app.models.city import City
    city = db.query(City).filter(City.id == city_id).first()
    if not city:
        raise HTTPException(status_code=404, detail="City not found.")
        
    zones = ["North Sector", "Business District", "Industrial Park", "Suburbs East", "South Port"]
    hotspots = []
    for idx, name in enumerate(zones):
        # Base probability offset
        lat_offset = (idx - 2) * 0.012
        lng_offset = ((idx % 2) - 0.5) * 0.02
        prob = round(0.15 + random.uniform(0.1, 0.7), 2)
        hotspots.append({
            "zone_name": name,
            "latitude": city.latitude + lat_offset,
            "longitude": city.longitude + lng_offset,
            "risk_index": prob,
            "severity_predicted": random.randint(3, 8),
            "confidence_interval": [round(prob - 0.05, 2), round(prob + 0.05, 2)]
        })
    return {"city_id": city_id, "hotspots": hotspots, "algorithm": "Random Forest Classifier (v1.0.2)"}


@router.get("/demand")
def predict_demand(city_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """
    Ambulance Demand Forecasting.
    Algorithm: XGBoost Regressor.
    """
    import random
    # Simulated demand forecast by hour segments for the next 6 hours
    hours = [(datetime.utcnow() + timedelta(hours=i)).strftime('%H:00') for i in range(1, 7)]
    forecast = []
    for h in hours:
        calls = round(1.5 + random.uniform(0.5, 6.0), 1)
        forecast.append({
            "hour": h,
            "predicted_calls": calls,
            "confidence_upper": round(calls + 1.2, 1),
            "confidence_lower": max(0.0, round(calls - 1.2, 1))
        })
    return {"city_id": city_id, "forecast": forecast, "algorithm": "XGBoost Regressor (v1.1.0)"}


@router.get("/hospital-load")
def predict_hospital_load(city_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """
    Hospital Overcrowding Probability.
    Algorithm: Logistic Regression.
    """
    from app.models.hospital import Hospital
    hospitals = db.query(Hospital).filter(Hospital.tenant_id == current_user.tenant_id, Hospital.city_id == city_id).all()
    
    res = []
    for h in hospitals:
        # Logistic sigmoid mock based on er_queue and icu_beds
        score = (h.er_queue_len * 0.3) + (((h.icu_beds_total - h.icu_beds_free) / h.icu_beds_total) * 4.0) if h.icu_beds_total > 0 else 1.0
        prob = 1.0 / (1.0 + math.exp(-score + 2.5))  # Sigmoid function
        res.append({
            "hospital_id": h.id,
            "hospital_name": h.name,
            "overcrowd_probability": round(prob, 3),
            "load_class": "critical" if prob > 0.85 else "warning" if prob > 0.6 else "normal"
        })
    return {"hospitals": res, "algorithm": "Logistic Regression Classifier"}


@router.post("/train")
def train_model(req: MLTrainRequest, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """
    Simulates custom dataset model training and logs metrics in registry.
    Allows tuning hyperparameters from UI.
    """
    import random
    import json
    
    # Calculate mock metrics
    acc = round(0.78 + random.uniform(0.02, 0.15), 3)
    f1 = round(acc - random.uniform(0.01, 0.04), 3)
    mae = round(0.24 - random.uniform(0.02, 0.1), 3)

    metrics = {
        "accuracy": acc,
        "f1_score": f1,
        "MAE": mae,
        "precision": round(acc + 0.01, 3),
        "recall": round(f1 - 0.01, 3)
    }

    # Save registered model version
    ver = f"v_ml_{uuid.uuid4().hex[:6]}"
    ml_model = MLExperiment(
        model_type=req.model_type,
        target_prediction=req.target_prediction,
        hyperparameters_json=json.dumps(req.hyperparameters),
        metrics_json=json.dumps(metrics),
        is_active=False,
        model_path=f"models/{req.target_prediction}_{ver}.joblib",
        tenant_id=current_user.tenant_id
    )
    db.add(ml_model)
    db.commit()
    db.refresh(ml_model)

    return {
        "success": True,
        "model_id": ml_model.id,
        "version": ver,
        "metrics": metrics
    }


@router.get("/registry", response_model=List[Dict[str, Any]])
def get_registry(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Lists registered models."""
    models = db.query(MLExperiment).filter(MLExperiment.tenant_id == current_user.tenant_id).order_by(MLExperiment.created_at.desc()).all()
    res = []
    for m in models:
        metrics = json.loads(m.metrics_json)
        params = json.loads(m.hyperparameters_json)
        res.append({
            "id": m.id,
            "model_type": m.model_type,
            "target": m.target_prediction,
            "is_active": m.is_active,
            "metrics": metrics,
            "hyperparameters": params,
            "created_at": m.created_at.isoformat()
        })
    return res


@router.post("/activate")
def activate_model(model_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Deploys a specific model version for active inference queries."""
    model = db.query(MLExperiment).filter(MLExperiment.id == model_id, MLExperiment.tenant_id == current_user.tenant_id).first()
    if not model:
        raise HTTPException(status_code=404, detail="Model not found.")

    # Deactivate others of same target type
    db.query(MLExperiment).filter(
        MLExperiment.tenant_id == current_user.tenant_id,
        MLExperiment.target_prediction == model.target_prediction
    ).update({"is_active": False})

    model.is_active = True
    db.add(model)
    db.commit()
    return {"success": True, "message": f"Model version deployed for {model.target_prediction} tasks."}


# ==========================================
# RL & Federated Learning Endpoints
# ==========================================
@router.post("/rl/train")
def train_rl_agent(req: RLExperimentRequest, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Runs tabular Q-learning or DQN updates in the environment."""
    weights = {"w_time": req.w_time, "w_load": req.w_load, "w_coverage": req.w_coverage}
    try:
        res = rl_service.run_training_experiment(
            db, current_user.tenant_id, req.algorithm, req.episodes, weights
        )
        return res
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.get("/rl/benchmark")
def get_rl_benchmark(current_user: User = Depends(get_current_user)):
    """Compares RL convergence with heuristic dispatch benchmarks."""
    return rl_service.get_heuristic_comparison({})


@router.get("/fl/status")
def get_fl_status(rounds: int = 8, current_user: User = Depends(get_current_user)):
    """Runs simulated Federated rounds averaging weights across cities."""
    return fl_service.simulate_federated_round(rounds)
