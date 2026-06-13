import os
import uuid
import pandas as pd
from datetime import datetime
from typing import Dict, Any, List
from sqlalchemy.orm import Session
from app.config import settings
from app.models.etl import ETLJob, DatasetVersion, DataAnomaly
from app.models.city import City

class DataPipelineService:
    def ingest_raw_csv(self, db: Session, tenant_id: int, file_content: bytes, filename: str) -> DatasetVersion:
        """Saves raw upload file to data/raw warehouse folder."""
        # Generate version hash
        version_str = f"v_{datetime.utcnow().strftime('%Y%m%d_%H%M%S')}"
        raw_filename = f"{tenant_id}_{version_str}_{filename}"
        raw_path = os.path.join(settings.DATA_RAW_DIR, raw_filename)

        # Write file
        with open(raw_path, "wb") as f:
            f.write(file_content)

        # Log version metadata
        db_version = DatasetVersion(
            version_string=version_str,
            file_path=raw_path,
            stage="raw",
            tenant_id=tenant_id
        )
        db.add(db_version)
        db.commit()
        db.refresh(db_version)
        return db_version

    def run_etl_pipeline(self, db: Session, tenant_id: int, raw_version_id: int) -> Dict[str, Any]:
        """
        Runs validation and cleans raw datasets.
        Saves outputs to cleaned/ and engineered/ feature stores.
        Logs anomalies and registers job status.
        """
        raw_version = db.query(DatasetVersion).filter(DatasetVersion.id == raw_version_id).first()
        if not raw_version or raw_version.stage != "raw":
            raise ValueError("Invalid raw dataset version ID.")

        # Read CSV
        try:
            df = pd.read_csv(raw_version.file_path)
        except Exception as e:
            # Log failed job
            job = ETLJob(
                job_type="batch_ingestion",
                status="failed",
                error_message=str(e),
                tenant_id=tenant_id
            )
            db.add(job)
            db.commit()
            return {"success": False, "error": str(e)}

        records_processed = len(df)
        anomalies_found = 0
        cleaned_rows = []

        # Validate rows and detect anomalies
        for idx, row in df.iterrows():
            is_anomaly = False
            anomaly_desc = []

            # 1. Severity Validation (1 - 10)
            severity = row.get("severity", 5)
            if not (1 <= severity <= 10):
                is_anomaly = True
                anomaly_desc.append(f"Severity ({severity}) out of range [1-10].")

            # 2. Coordinate boundary outlier check
            lat = row.get("latitude", 0.0)
            lng = row.get("longitude", 0.0)
            if lat == 0.0 or lng == 0.0 or abs(lat) > 90.0 or abs(lng) > 180.0:
                is_anomaly = True
                anomaly_desc.append(f"Invalid geographical coordinates ({lat}, {lng}).")

            if is_anomaly:
                anomalies_found += 1
                # Log anomaly in DB
                anomaly_log = DataAnomaly(
                    entity_type="incident",
                    anomaly_type="validation_failure",
                    description=f"Row {idx} anomaly: " + " & ".join(anomaly_desc),
                    severity="warning",
                    tenant_id=tenant_id
                )
                db.add(anomaly_log)
            else:
                cleaned_rows.append(row)

        # Write Cleaned dataset
        cleaned_df = pd.DataFrame(cleaned_rows)
        cleaned_filename = os.path.basename(raw_version.file_path).replace("_raw_", "_cleaned_")
        cleaned_path = os.path.join(settings.DATA_CLEANED_DIR, cleaned_filename)
        cleaned_df.to_csv(cleaned_path, index=False)

        # Register Cleaned Dataset Version
        db_clean_version = DatasetVersion(
            version_string=raw_version.version_string,
            file_path=cleaned_path,
            stage="cleaned",
            tenant_id=tenant_id
        )
        db.add(db_clean_version)

        # ==========================================
        # Feature Store Engine (Engineered Stage)
        # ==========================================
        # Compile ML features (aggregate average severity and counts by category)
        feature_rows = []
        if not cleaned_df.empty:
            agg = cleaned_df.groupby("category").agg(
                avg_severity=("severity", "mean"),
                incident_count=("severity", "count")
            ).reset_index()
            for _, r in agg.iterrows():
                feature_rows.append({
                    "category": r["category"],
                    "avg_severity": r["avg_severity"],
                    "incident_count": r["incident_count"],
                    "engineered_at": datetime.utcnow().isoformat()
                })
        
        feature_df = pd.DataFrame(feature_rows)
        engineered_filename = os.path.basename(raw_version.file_path).replace("_raw_", "_engineered_")
        engineered_path = os.path.join(settings.DATA_ENGINEERED_DIR, engineered_filename)
        feature_df.to_csv(engineered_path, index=False)

        # Register Engineered Dataset Version (Feature Store)
        db_eng_version = DatasetVersion(
            version_string=raw_version.version_string,
            file_path=engineered_path,
            stage="engineered",
            tenant_id=tenant_id
        )
        db.add(db_eng_version)

        # Save ETL Job status
        job = ETLJob(
            job_type="batch_ingestion",
            status="success",
            records_processed=records_processed,
            anomalies_detected=anomalies_found,
            tenant_id=tenant_id
        )
        db.add(job)
        db.commit()

        # Log audit log to NoSQL
        mongo_db.etl_logs.insert_one({
            "job_id": str(job.id),
            "status": "success",
            "records": records_processed,
            "anomalies": anomalies_found,
            "timestamp": datetime.utcnow().isoformat(),
            "tenant_id": tenant_id
        })

        return {
            "success": True,
            "records_processed": records_processed,
            "anomalies_detected": anomalies_found,
            "cleaned_dataset_id": db_clean_version.id,
            "engineered_dataset_id": db_eng_version.id
        }

    def get_etl_history(self, db: Session, tenant_id: int) -> List[Dict[str, Any]]:
        """Returns past ETL executions records."""
        jobs = db.query(ETLJob).filter(ETLJob.tenant_id == tenant_id).order_by(ETLJob.created_at.desc()).all()
        return [
            {
                "id": j.id,
                "job_type": j.job_type,
                "status": j.status,
                "records_processed": j.records_processed,
                "anomalies_detected": j.anomalies_detected,
                "created_at": j.created_at.isoformat()
            } for j in jobs
        ]

    def get_data_lineage(self) -> Dict[str, Any]:
        """Returns data lineage node graph specification for visual chart."""
        return {
            "nodes": [
                {"id": "source", "label": "Ingested CSV Uploads", "type": "raw"},
                {"id": "validate", "label": "Schema & Bound Validator", "type": "process"},
                {"id": "anomalies", "label": "Outlier Anomaly Log", "type": "anomaly"},
                {"id": "cleaned", "label": "Cleaned Data Warehouse", "type": "cleaned"},
                {"id": "feature_store", "label": "ML Feature Store (Engineered)", "type": "engineered"},
                {"id": "ml_models", "label": "Inference Predictor Models", "type": "model"}
            ],
            "edges": [
                {"from": "source", "to": "validate"},
                {"from": "validate", "to": "anomalies"},
                {"from": "validate", "to": "cleaned"},
                {"from": "cleaned", "to": "feature_store"},
                {"from": "feature_store", "to": "ml_models"}
            ]
        }

data_pipeline_service = DataPipelineService()
