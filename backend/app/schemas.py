from pydantic import BaseModel, EmailStr, Field
from typing import Optional, List, Tuple, Dict, Any
from datetime import datetime

# ==========================================
# Authentication & User schemas
# ==========================================
class UserLogin(BaseModel):
    email: EmailStr
    password: str
    mfa_code: Optional[str] = None

class UserRegister(BaseModel):
    email: EmailStr
    password: str
    role: str = "analyst"  # orgadmin, dispatcher, hospital_manager, responder, analyst
    invitation_code: Optional[str] = None
    organization_name: Optional[str] = None  # Needed if creating a new tenant

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str
    tenant_slug: str
    requires_mfa: bool = False

class MFAToggle(BaseModel):
    enable: bool
    code: Optional[str] = None


# ==========================================
# Incidents schemas
# ==========================================
class IncidentCreate(BaseModel):
    category: str
    severity: int = Field(..., ge=1, le=10)
    latitude: float
    longitude: float
    address: Optional[str] = None
    description: Optional[str] = None
    city_id: int

class IncidentUpdate(BaseModel):
    status: str
    severity: Optional[int] = Field(None, ge=1, le=10)
    assigned_ambulance_id: Optional[int] = None
    assigned_hospital_id: Optional[int] = None

class IncidentResponse(BaseModel):
    id: int
    category: str
    severity: int
    status: str
    latitude: float
    longitude: float
    address: Optional[str]
    description: Optional[str]
    created_at: datetime
    resolved_at: Optional[datetime]
    city_id: int
    assigned_ambulance_id: Optional[int]
    assigned_hospital_id: Optional[int]

    class Config:
        from_attributes = True


# ==========================================
# Dispatch & Vehicle schemas
# ==========================================
class DispatchAssignRequest(BaseModel):
    incident_id: int
    ambulance_id: int
    drone_id: Optional[int] = None
    travel_path: List[Tuple[float, float]]
    eta_minutes: float
    reason: str

class QRVerifyRequest(BaseModel):
    assignment_id: int
    scanned_hash: str


# ==========================================
# AI Coordinator & Chat schemas
# ==========================================
class ChatRequest(BaseModel):
    message: str

class FeedbackRequest(BaseModel):
    recommendation_type: str
    recommendation_details: str  # JSON string
    decision_accepted: bool
    rejection_reason: Optional[str] = None


# ==========================================
# Reinforcement Learning & ML Experiment schemas
# ==========================================
class RLExperimentRequest(BaseModel):
    algorithm: str  # Q-Learning, DQN, PPO
    episodes: int = Field(50, ge=10, le=1000)
    w_time: float = Field(0.5, ge=0.0, le=1.0)
    w_load: float = Field(0.3, ge=0.0, le=1.0)
    w_coverage: float = Field(0.2, ge=0.0, le=1.0)

class MLTrainRequest(BaseModel):
    model_type: str  # random_forest, gradient_boosting, logistic_regression
    target_prediction: str  # hotspot, demand, hospital_load
    hyperparameters: Dict[str, Any]  # e.g. {"n_estimators": 50, "max_depth": 5}


# ==========================================
# Reports & BI schemas
# ==========================================
class CustomReportRequest(BaseModel):
    dimensions: List[str]  # e.g., ["city", "category"]
    metrics: List[str]     # e.g., ["avg_response_time", "incident_count"]
    start_date: Optional[str] = None
    end_date: Optional[str] = None
