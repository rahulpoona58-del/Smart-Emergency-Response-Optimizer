from sqlalchemy import Column, Integer, String, Float, ForeignKey, DateTime
from sqlalchemy.orm import relationship
from datetime import datetime
from app.database import Base

class Incident(Base):
    __tablename__ = "incidents"

    id = Column(Integer, primary_key=True, index=True)
    category = Column(String, nullable=False)  # Road Accident, Cardiac Emergency, Fire, Natural Disaster, Crime Incident, Medical Emergency
    severity = Column(Integer, default=5, nullable=False)  # 1 (low) to 10 (extreme)
    status = Column(String, default="reported", nullable=False)  # reported, dispatching, responder_dispatched, on_scene, patient_transferred, resolved
    
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    address = Column(String, nullable=True)
    description = Column(String, nullable=True)
    
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    resolved_at = Column(DateTime, nullable=True)

    # Multi-tenant and Multi-city scoping
    tenant_id = Column(Integer, ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False)
    city_id = Column(Integer, ForeignKey("cities.id", ondelete="CASCADE"), nullable=False)
    
    # Assignments (Nullable initially)
    assigned_ambulance_id = Column(Integer, ForeignKey("ambulances.id", ondelete="SET NULL"), nullable=True)
    assigned_hospital_id = Column(Integer, ForeignKey("hospitals.id", ondelete="SET NULL"), nullable=True)

    # Relationships
    tenant = relationship("Tenant", back_populates="incidents")
    city = relationship("City", back_populates="incidents")
    
    # Using string names for forward references
    assigned_ambulance = relationship("Ambulance", foreign_keys=[assigned_ambulance_id])
    assigned_hospital = relationship("Hospital", foreign_keys=[assigned_hospital_id])
    assignments = relationship("Assignment", back_populates="incident", cascade="all, delete-orphan")
