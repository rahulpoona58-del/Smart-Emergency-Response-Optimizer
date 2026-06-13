from sqlalchemy.orm import Session
from typing import List
from app.repositories.base import BaseRepository
from app.models.ambulance import Ambulance

class AmbulanceRepository(BaseRepository[Ambulance]):
    def get_by_city(self, db: Session, tenant_id: int, city_id: int) -> List[Ambulance]:
        return db.query(self.model).filter(
            self.model.tenant_id == tenant_id,
            self.model.city_id == city_id
        ).all()

    def get_available_by_city(self, db: Session, tenant_id: int, city_id: int) -> List[Ambulance]:
        return db.query(self.model).filter(
            self.model.tenant_id == tenant_id,
            self.model.city_id == city_id,
            self.model.status == "available"
        ).all()

    def get_active_count(self, db: Session, tenant_id: int) -> int:
        # Count non-maintenance ambulances
        return db.query(self.model).filter(
            self.model.tenant_id == tenant_id,
            self.model.status != "maintenance"
        ).count()

    def get_available_count(self, db: Session, tenant_id: int) -> int:
        return db.query(self.model).filter(
            self.model.tenant_id == tenant_id,
            self.model.status == "available"
        ).count()

ambulance_repo = AmbulanceRepository(Ambulance)
