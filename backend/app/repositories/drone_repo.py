from sqlalchemy.orm import Session
from typing import List
from app.repositories.base import BaseRepository
from app.models.drone import Drone

class DroneRepository(BaseRepository[Drone]):
    def get_by_city(self, db: Session, tenant_id: int, city_id: int) -> List[Drone]:
        return db.query(self.model).filter(
            self.model.tenant_id == tenant_id,
            self.model.city_id == city_id
        ).all()

    def get_available_by_city(self, db: Session, tenant_id: int, city_id: int) -> List[Drone]:
        return db.query(self.model).filter(
            self.model.tenant_id == tenant_id,
            self.model.city_id == city_id,
            self.model.status == "idle",
            self.model.battery_pct > 20.0
        ).all()

drone_repo = DroneRepository(Drone)
