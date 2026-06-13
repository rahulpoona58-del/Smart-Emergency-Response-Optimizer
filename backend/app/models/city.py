from sqlalchemy import Column, Integer, String, Float, ForeignKey, DateTime
from sqlalchemy.orm import relationship
from datetime import datetime
from app.database import Base

class City(Base):
    __tablename__ = "cities"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False, index=True)
    country = Column(String, nullable=False)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    
    # Live External intelligence parameters
    weather_status = Column(String, default="Clear", nullable=False)  # Clear, Rain, Snow, Fog
    aqi = Column(Integer, default=50, nullable=False)                 # Air Quality Index (0-500)
    traffic_congestion_factor = Column(Float, default=1.0, nullable=False)  # 1.0 (free) to 3.0 (jammed)
    
    tenant_id = Column(Integer, ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False)

    # Relationships
    tenant = relationship("Tenant", back_populates="cities")
    road_closures = relationship("RoadClosure", back_populates="city", cascade="all, delete-orphan")
    traffic_sensors = relationship("TrafficSensor", back_populates="city", cascade="all, delete-orphan")
    incidents = relationship("Incident", back_populates="city", cascade="all, delete-orphan")
    ambulances = relationship("Ambulance", back_populates="city", cascade="all, delete-orphan")
    hospitals = relationship("Hospital", back_populates="city", cascade="all, delete-orphan")
    drones = relationship("Drone", back_populates="city", cascade="all, delete-orphan")


class RoadClosure(Base):
    __tablename__ = "road_closures"

    id = Column(Integer, primary_key=True, index=True)
    description = Column(String, nullable=True)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    radius_meters = Column(Float, default=50.0, nullable=False)  # area block size
    created_at = Column(DateTime, default=datetime.utcnow)
    
    city_id = Column(Integer, ForeignKey("cities.id", ondelete="CASCADE"), nullable=False)
    city = relationship("City", back_populates="road_closures")


class TrafficSensor(Base):
    __tablename__ = "traffic_sensors"

    id = Column(Integer, primary_key=True, index=True)
    sensor_code = Column(String, unique=True, index=True, nullable=False)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    congestion_index = Column(Float, default=1.0, nullable=False)  # 1.0 (smooth) to 3.0 (blocked)
    last_updated = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    city_id = Column(Integer, ForeignKey("cities.id", ondelete="CASCADE"), nullable=False)
    city = relationship("City", back_populates="traffic_sensors")
