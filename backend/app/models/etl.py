from sqlalchemy import Column, Integer, String, Boolean, ForeignKey, DateTime, Text
from sqlalchemy.orm import relationship
from datetime import datetime
from app.database import Base

class ETLJob(Base):
    __tablename__ = "etl_jobs"

    id = Column(Integer, primary_key=True, index=True)
    job_type = Column(String, nullable=False)  # batch_ingestion, nightly_sync, incremental_load
    status = Column(String, default="success", nullable=False)  # success, failed
    records_processed = Column(Integer, default=0, nullable=False)
    anomalies_detected = Column(Integer, default=0, nullable=False)
    error_message = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    tenant_id = Column(Integer, ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False)


class DatasetVersion(Base):
    __tablename__ = "dataset_versions"

    id = Column(Integer, primary_key=True, index=True)
    version_string = Column(String, nullable=False)  # e.g., "v1.0.0"
    file_path = Column(String, nullable=False)
    stage = Column(String, nullable=False)  # raw, cleaned, engineered
    created_at = Column(DateTime, default=datetime.utcnow)

    tenant_id = Column(Integer, ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False)


class DataAnomaly(Base):
    __tablename__ = "data_anomalies"

    id = Column(Integer, primary_key=True, index=True)
    entity_type = Column(String, nullable=False)  # incident, telemetry, capacity
    anomaly_type = Column(String, nullable=False)  # coordinate_outlier, extreme_waiting_time, invalid_severity
    description = Column(Text, nullable=False)
    severity = Column(String, default="warning", nullable=False)  # warning, critical
    resolved = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    tenant_id = Column(Integer, ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False)
