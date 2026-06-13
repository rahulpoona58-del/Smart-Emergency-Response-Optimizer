from sqlalchemy import Column, Integer, String, Float, ForeignKey, DateTime
from sqlalchemy.orm import relationship
from datetime import datetime
from app.database import Base

class Ambulance(Base):
    __tablename__ = "ambulances"

    id = Column(Integer, primary_key=True, index=True)
    plate_number = Column(String, unique=True, index=True, nullable=False)
    vehicle_type = Column(String, default="BLS", nullable=False)  # ALS (Advanced Life Support), BLS (Basic Life Support)
    status = Column(String, default="available", nullable=False)   # available, dispatching, in_transit, on_scene, transporting, maintenance
    
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    crew_skill_level = Column(String, default="emt", nullable=False)  # paramedic, emt, basic
    
    # IoT Telemetry Fields
    battery_level = Column(Float, default=100.0, nullable=False)       # percentage
    fuel_level = Column(Float, default=100.0, nullable=False)          # percentage
    oxygen_pressure_psi = Column(Float, default=2000.0, nullable=False)# PSI (e.g. 2000 full)
    engine_temperature = Column(Float, default=90.0, nullable=False)   # Celsius
    speed_kmh = Column(Float, default=0.0, nullable=False)
    last_telemetry_update = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Scoping
    tenant_id = Column(Integer, ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False)
    city_id = Column(Integer, ForeignKey("cities.id", ondelete="CASCADE"), nullable=False)

    # Relationships
    tenant = relationship("Tenant", back_populates="ambulances")
    city = relationship("City", back_populates="ambulances")
