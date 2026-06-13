import os
from pydantic_settings import BaseSettings
from typing import Optional

class Settings(BaseSettings):
    APP_NAME: str = "Smart Emergency Response Optimizer (SERO)"
    API_V1_STR: str = "/api"
    SECRET_KEY: str = "sero-super-secret-key-change-in-production"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440  # 24 hours
    
    # Databases
    DATABASE_URL: Optional[str] = None  # PostgreSQL URL. If None, falls back to SQLite
    MONGODB_URI: Optional[str] = None   # MongoDB URI. If None, falls back to Local JSON DB
    MONGODB_DB_NAME: str = "sero_logs"
    REDIS_URL: Optional[str] = None     # Redis URL. If None, falls back to In-memory caching
    
    # Data paths for fallbacks
    SQLITE_DB_PATH: str = "sero.db"
    JSON_DB_PATH: str = "logs_db.json"
    DATA_RAW_DIR: str = "data/raw"
    DATA_CLEANED_DIR: str = "data/cleaned"
    DATA_ENGINEERED_DIR: str = "data/engineered"
    
    # Rate Limiting
    RATE_LIMIT_REQUESTS: int = 100
    RATE_LIMIT_WINDOW_SECONDS: int = 60
    
    # AI/ML Model Directories
    ML_MODEL_DIR: str = "app/ml/models"
    
    class Config:
        env_file = ".env"
        case_sensitive = True

settings = Settings()

# Create data directories if they don't exist
for path in [settings.DATA_RAW_DIR, settings.DATA_CLEANED_DIR, settings.DATA_ENGINEERED_DIR, settings.ML_MODEL_DIR]:
    os.makedirs(path, exist_ok=True)
