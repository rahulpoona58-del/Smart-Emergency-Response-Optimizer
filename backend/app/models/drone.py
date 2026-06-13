from sqlalchemy import Column, Integer, String, Float, ForeignKey, DateTime
from sqlalchemy.orm import relationship
from datetime import datetime
from app.database import Base

class Drone(Base):
    __tablename__ = "drones"

    id = Column(Integer, primary_key=True, index=True)
    drone_code = Column(String, unique=True, index=True, nullable=False)
    status = Column(String, default="idle", nullable=False)  # idle, dispatching, in_transit, returning, charging, maintenance
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    battery_pct = Column(Float, default=100.0, nullable=False)
    payload_type = Column(String, default="AED", nullable=False)  # AED, First-Aid Kit
    maintenance_cycles = Column(Integer, default=0, nullable=False)
    last_update = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Scoping
    tenant_id = Column(Integer, ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False)
    city_id = Column(Integer, ForeignKey("cities.id", ondelete="CASCADE"), nullable=False)

    # Relationships
    tenant = relationship("Tenant", back_populates="drones")
    city = relationship("City", back_populates="drones")
