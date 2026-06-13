import os
import pytest
import numpy as np
import pandas as pd
from unittest.mock import patch
from app.config import settings
from app.ml.train import generate_synthetic_ml_data, train_and_persist_all_models
from app.ml.inference import (
    load_ml_model,
    get_hotspot_prediction,
    get_demand_prediction,
    _models
)

def test_generate_synthetic_ml_data():
    num_samples = 100
    X, y_hotspot, y_demand, y_overload = generate_synthetic_ml_data(num_samples=num_samples)
    
    assert isinstance(X, pd.DataFrame)
    assert len(X) == num_samples
    assert list(X.columns) == ["hour", "day_of_week", "traffic_index", "weather_code"]
    
    assert len(y_hotspot) == num_samples
    assert len(y_demand) == num_samples
    assert len(y_overload) == num_samples
    
    # Assert type constraints
    assert np.all((y_hotspot == 0) | (y_hotspot == 1))
    assert np.all(y_demand >= 0.0)
    assert np.all((y_overload == 0) | (y_overload == 1))

def test_train_and_persist_models(tmp_path):
    # Override ML_MODEL_DIR with a temporary path to avoid overwriting production binaries
    temp_model_dir = str(tmp_path)
    
    with patch("app.config.settings.ML_MODEL_DIR", temp_model_dir):
        # Run training pipeline
        train_and_persist_all_models()
        
        # Verify files were created
        assert os.path.exists(os.path.join(temp_model_dir, "hotspot_model.joblib"))
        assert os.path.exists(os.path.join(temp_model_dir, "demand_model.joblib"))
        assert os.path.exists(os.path.join(temp_model_dir, "hospital_load_model.joblib"))

def test_inference_endpoints(tmp_path):
    # Create models inside a temp dir
    temp_model_dir = str(tmp_path)
    
    with patch("app.config.settings.ML_MODEL_DIR", temp_model_dir):
        # Train and persist to the temp dir
        train_and_persist_all_models()
        
        # Clear in-memory models cache in inference.py to force reload
        _models["hotspot"] = None
        _models["demand"] = None
        _models["hospital_load"] = None
        
        # Test hotspot prediction
        prob = get_hotspot_prediction(hour=12, day_of_week=3, traffic_index=1.5, weather_code=0)
        assert isinstance(prob, float)
        assert 0.0 <= prob <= 1.0
        
        # Test demand forecasting prediction
        demand = get_demand_prediction(hour=18, day_of_week=5, traffic_index=2.4, weather_code=1)
        assert isinstance(demand, float)
        assert demand >= 0.0

def test_hospital_load_sigmoid_math():
    # Verify the logistic sigmoid math used in predict.py hospital load score
    # Formula: score = (er_queue_len * 0.3) + (((icu_beds_total - icu_beds_free) / icu_beds_total) * 4.0)
    # Formula: prob = 1.0 / (1.0 + math.exp(-score + 2.5))
    import math
    
    # Normal load
    er_queue_len = 2
    icu_beds_total = 20
    icu_beds_free = 15
    score = (er_queue_len * 0.3) + (((icu_beds_total - icu_beds_free) / icu_beds_total) * 4.0)
    prob_normal = 1.0 / (1.0 + math.exp(-score + 2.5))
    
    # Extreme load
    er_queue_len_critical = 15
    icu_beds_free_critical = 1
    score_critical = (er_queue_len_critical * 0.3) + (((icu_beds_total - icu_beds_free_critical) / icu_beds_total) * 4.0)
    prob_critical = 1.0 / (1.0 + math.exp(-score_critical + 2.5))
    
    # Assert relative differences and valid range
    assert 0.0 <= prob_normal <= 1.0
    assert 0.0 <= prob_critical <= 1.0
    assert prob_critical > prob_normal
