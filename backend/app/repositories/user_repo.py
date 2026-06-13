from sqlalchemy.orm import Session
from typing import Optional, List
from app.repositories.base import BaseRepository
from app.models.user import User, UserSession

class UserRepository(BaseRepository[User]):
    def get_by_email(self, db: Session, email: str) -> Optional[User]:
        return db.query(self.model).filter(self.model.email == email).first()

    def create_session(self, db: Session, session_data: dict) -> UserSession:
        db_session = UserSession(**session_data)
        db.add(db_session)
        db.commit()
        db.refresh(db_session)
        return db_session

    def get_session(self, db: Session, token: str) -> Optional[UserSession]:
        return db.query(UserSession).filter(UserSession.session_token == token, UserSession.is_active == True).first()

    def revoke_session(self, db: Session, token: str) -> bool:
        session = self.get_session(db, token)
        if session:
            session.is_active = False
            db.add(session)
            db.commit()
            return True
        return False

    def get_active_user_sessions(self, db: Session, user_id: int) -> List[UserSession]:
        return db.query(UserSession).filter(UserSession.user_id == user_id, UserSession.is_active == True).all()

user_repo = UserRepository(User)
