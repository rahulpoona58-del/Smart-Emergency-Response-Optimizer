from sqlalchemy import Column, Integer, String, Float, ForeignKey, DateTime, Boolean, Text
from datetime import datetime
from app.database import Base

class RLExperiment(Base):
    __tablename__ = "rl_experiments"

    id = Column(Integer, primary_key=True, index=True)
    algorithm = Column(String, nullable=False)  # Q-Learning, DQN, PPO
    episodes = Column(Integer, default=100, nullable=False)
    reward_weights_json = Column(Text, nullable=False)      # JSON storage for custom weights
    convergence_history_json = Column(Text, nullable=False)  # JSON storage of episode reward arrays
    avg_response_time = Column(Float, nullable=False)
    hospital_overload_rate = Column(Float, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    tenant_id = Column(Integer, ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False)


class MLExperiment(Base):
    __tablename__ = "ml_experiments"

    id = Column(Integer, primary_key=True, index=True)
    model_type = Column(String, nullable=False)  # random_forest, gradient_boosting, logistic_regression, etc.
    target_prediction = Column(String, nullable=False) # hotspot, demand, hospital_load
    hyperparameters_json = Column(Text, nullable=False)
    metrics_json = Column(Text, nullable=False)  # MAE, R2, accuracy, precision, recall, f1
    is_active = Column(Boolean, default=False, nullable=False)
    model_path = Column(String, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    tenant_id = Column(Integer, ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False)
