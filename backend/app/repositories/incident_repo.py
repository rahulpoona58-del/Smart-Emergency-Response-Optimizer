from sqlalchemy.orm import Session
from typing import List
from app.repositories.base import BaseRepository
from app.models.incident import Incident

class IncidentRepository(BaseRepository[Incident]):
    def get_active_by_tenant(self, db: Session, tenant_id: int) -> List[Incident]:
        # Active are those that are not resolved
        return db.query(self.model).filter(
            self.model.tenant_id == tenant_id,
            self.model.status != "resolved"
        ).all()

    def get_active_by_city(self, db: Session, tenant_id: int, city_id: int) -> List[Incident]:
        return db.query(self.model).filter(
            self.model.tenant_id == tenant_id,
            self.model.city_id == city_id,
            self.model.status != "resolved"
        ).all()

    def get_resolved_count(self, db: Session, tenant_id: int) -> int:
        return db.query(self.model).filter(
            self.model.tenant_id == tenant_id,
            self.model.status == "resolved"
        ).count()

    def get_active_count(self, db: Session, tenant_id: int) -> int:
        return db.query(self.model).filter(
            self.model.tenant_id == tenant_id,
            self.model.status != "resolved"
        ).count()

incident_repo = IncidentRepository(Incident)
