from sqlalchemy.orm import Session
from typing import Optional
from app.repositories.base import BaseRepository
from app.models.tenant import Tenant

class TenantRepository(BaseRepository[Tenant]):
    def get_by_slug(self, db: Session, slug: str) -> Optional[Tenant]:
        return db.query(self.model).filter(self.model.slug == slug).first()

    def get_by_invitation_code(self, db: Session, code: str) -> Optional[Tenant]:
        return db.query(self.model).filter(self.model.invitation_code == code).first()

tenant_repo = TenantRepository(Tenant)
