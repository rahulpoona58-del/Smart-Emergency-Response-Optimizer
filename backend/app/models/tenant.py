from sqlalchemy import Column, Integer, String
from sqlalchemy.orm import relationship
from app.database import Base

class Tenant(Base):
    __tablename__ = "tenants"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    slug = Column(String, unique=True, index=True, nullable=False)  # Subdomain / Identifier
    subscription_tier = Column(String, default="basic", nullable=False)  # basic, premium, enterprise
    primary_color = Column(String, default="#0f172a", nullable=False)    # White-labeling CSS primary
    secondary_color = Column(String, default="#06b6d4", nullable=False)  # White-labeling CSS secondary
    logo_url = Column(String, nullable=True)
    invitation_code = Column(String, unique=True, nullable=True)

    # Relationships
    users = relationship("User", back_populates="tenant", cascade="all, delete-orphan")
    cities = relationship("City", back_populates="tenant", cascade="all, delete-orphan")
    incidents = relationship("Incident", back_populates="tenant", cascade="all, delete-orphan")
    ambulances = relationship("Ambulance", back_populates="tenant", cascade="all, delete-orphan")
    hospitals = relationship("Hospital", back_populates="tenant", cascade="all, delete-orphan")
    drones = relationship("Drone", back_populates="tenant", cascade="all, delete-orphan")
