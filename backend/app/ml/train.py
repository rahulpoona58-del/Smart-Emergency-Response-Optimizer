import os
import joblib
import pandas as pd
import numpy as np
import logging
from sklearn.ensemble import RandomForestClassifier, GradientBoostingRegressor
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split
from app.config import settings

logger = logging.getLogger(__name__)

def generate_synthetic_ml_data(num_samples: int = 1000):
    """Generates synthetic feature sets for training validation."""
    np.random.seed(42)
    
    # Features common: [hour (0-23), day_of_week (0-6), traffic_sensor_index (1.0-3.0), weather_status_encoded (0-3)]
    hour = np.random.randint(0, 24, num_samples)
    day = np.random.randint(0, 7, num_samples)
    traffic = np.random.uniform(1.0, 3.0, num_samples)
    weather = np.random.randint(0, 4, num_samples) # 0: Clear, 1: Rain, 2: Snow, 3: Fog
    
    X = pd.DataFrame({
        "hour": hour,
        "day_of_week": day,
        "traffic_index": traffic,
        "weather_code": weather
    })

    # Target 1: Hotspot class (0: Low risk, 1: High risk zone)
    # Risk increases during rush hour (8-10, 17-19) and heavy traffic
    hotspot_prob = 0.1 + 0.3 * ((hour >= 8) & (hour <= 10) | (hour >= 17) & (hour <= 19)) + 0.2 * (traffic > 2.0)
    y_hotspot = (np.random.random(num_samples) < hotspot_prob).astype(int)

    # Target 2: Demand count (continuous calls volume)
    y_demand = 1.0 + 3.5 * ((hour >= 8) & (hour <= 10) | (hour >= 17) & (hour <= 19)) + 1.2 * traffic + np.random.normal(0, 0.5, num_samples)
    y_demand = np.clip(y_demand, 0, None)

    # Target 3: Overcrowding class (0: normal ER, 1: overloaded ER)
    # Overload increases during weekend nights and high general calls
    overload_prob = 0.05 + 0.4 * ((hour >= 20) | (hour <= 3)) * (day >= 5) + 0.1 * y_demand
    y_overload = (np.random.random(num_samples) < overload_prob).astype(int)

    return X, y_hotspot, y_demand, y_overload

def train_and_persist_all_models():
    """Trains estimators and serializes binaries using joblib."""
    logger.info("Initializing ML model fitting...")
    X, y_hotspot, y_demand, y_overload = generate_synthetic_ml_data()

    # Create directory
    os.makedirs(settings.ML_MODEL_DIR, exist_ok=True)

    # Model 1: Hotspot Classifier
    X_train, X_test, y_train, y_test = train_test_split(X, y_hotspot, test_size=0.2, random_state=42)
    hotspot_model = RandomForestClassifier(n_estimators=50, max_depth=6, random_state=42)
    hotspot_model.fit(X_train, y_train)
    acc = hotspot_model.score(X_test, y_test)
    joblib.dump(hotspot_model, os.path.join(settings.ML_MODEL_DIR, "hotspot_model.joblib"))
    logger.info(f"Random Forest Hotspot model compiled. Test Accuracy: {acc:.3f}")

    # Model 2: Demand Forecaster
    X_train, X_test, y_train, y_test = train_test_split(X, y_demand, test_size=0.2, random_state=42)
    demand_model = GradientBoostingRegressor(n_estimators=40, max_depth=4, random_state=42)
    demand_model.fit(X_train, y_train)
    r2 = demand_model.score(X_test, y_test)
    joblib.dump(demand_model, os.path.join(settings.ML_MODEL_DIR, "demand_model.joblib"))
    logger.info(f"Gradient Boosting Demand model compiled. Test R2: {r2:.3f}")

    # Model 3: Hospital Overcrowding Predictor
    X_train, X_test, y_train, y_test = train_test_split(X, y_overload, test_size=0.2, random_state=42)
    overload_model = LogisticRegression(max_iter=200, random_state=42)
    overload_model.fit(X_train, y_train)
    acc_ol = overload_model.score(X_test, y_test)
    joblib.dump(overload_model, os.path.join(settings.ML_MODEL_DIR, "hospital_load_model.joblib"))
    logger.info(f"Logistic Regression Overload model compiled. Test Accuracy: {acc_ol:.3f}")

if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    train_and_persist_all_models()
