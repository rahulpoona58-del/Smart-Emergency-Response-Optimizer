from sqlalchemy import Column, Integer, String, Float, ForeignKey, DateTime
from sqlalchemy.orm import relationship
from datetime import datetime
from app.database import Base

class Hospital(Base):
    __tablename__ = "hospitals"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False, index=True)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    specialties = Column(String, default="general", nullable=False)  # comma separated: cardiology, trauma, burns, pediatrics, general
    
    # Capacity & Sensor Telemetry
    icu_beds_total = Column(Integer, default=20, nullable=False)
    icu_beds_free = Column(Integer, default=10, nullable=False)
    er_queue_len = Column(Integer, default=5, nullable=False)
    ventilators_total = Column(Integer, default=15, nullable=False)
    ventilators_free = Column(Integer, default=8, nullable=False)
    average_waiting_time_mins = Column(Integer, default=15, nullable=False)
    last_sensor_update = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Scoping
    tenant_id = Column(Integer, ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False)
    city_id = Column(Integer, ForeignKey("cities.id", ondelete="CASCADE"), nullable=False)

    # Relationships
    tenant = relationship("Tenant", back_populates="hospitals")
    city = relationship("City", back_populates="hospitals")
