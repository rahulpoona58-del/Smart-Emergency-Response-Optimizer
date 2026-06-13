from sqlalchemy import Column, Integer, String, Float, ForeignKey, DateTime, Boolean, Text
from sqlalchemy.orm import relationship
from datetime import datetime
from app.database import Base

class Assignment(Base):
    __tablename__ = "assignments"

    id = Column(Integer, primary_key=True, index=True)
    travel_path_json = Column(Text, nullable=True)  # JSON representation of coordinates list
    estimated_travel_time = Column(Float, nullable=False)  # in minutes
    actual_travel_time = Column(Float, nullable=True)
    confidence_score = Column(Float, default=1.0, nullable=False)
    dispatch_reason = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    # Scoping & Links
    incident_id = Column(Integer, ForeignKey("incidents.id", ondelete="CASCADE"), nullable=False)
    ambulance_id = Column(Integer, ForeignKey("ambulances.id", ondelete="SET NULL"), nullable=True)
    drone_id = Column(Integer, ForeignKey("drones.id", ondelete="SET NULL"), nullable=True)

    # Relationships
    incident = relationship("Incident", back_populates="assignments")
    ambulance = relationship("Ambulance")
    drone = relationship("Drone")


class AICoordinatorFeedback(Base):
    __tablename__ = "ai_coordinator_feedbacks"

    id = Column(Integer, primary_key=True, index=True)
    recommendation_type = Column(String, nullable=False)  # dispatch, relocation, hospital_allocation
    recommendation_details = Column(Text, nullable=False)
    decision_accepted = Column(Boolean, nullable=False)  # True = Accept, False = Reject
    rejection_reason = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    tenant_id = Column(Integer, ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False)
