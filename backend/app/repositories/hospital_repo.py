from sqlalchemy.orm import Session
from typing import List
from app.repositories.base import BaseRepository
from app.models.hospital import Hospital

class HospitalRepository(BaseRepository[Hospital]):
    def get_by_city(self, db: Session, tenant_id: int, city_id: int) -> List[Hospital]:
        return db.query(self.model).filter(
            self.model.tenant_id == tenant_id,
            self.model.city_id == city_id
        ).all()

    def get_hospitals_at_capacity(self, db: Session, tenant_id: int) -> List[Hospital]:
        # Defined as less than 10% ICU beds free
        hospitals = db.query(self.model).filter(self.model.tenant_id == tenant_id).all()
        at_capacity = []
        for h in hospitals:
            if h.icu_beds_total > 0 and (h.icu_beds_free / h.icu_beds_total) < 0.10:
                at_capacity.append(h)
        return at_capacity

    def get_hospitals_at_capacity_count(self, db: Session, tenant_id: int) -> int:
        return len(self.get_hospitals_at_capacity(db, tenant_id))

hospital_repo = HospitalRepository(Hospital)
