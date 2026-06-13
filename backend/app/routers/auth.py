import uuid
from fastapi import APIRouter, Depends, HTTPException, Header, Request, status
from sqlalchemy.orm import Session
from typing import Dict, Any, List
from app.database import get_db
from app.schemas import UserLogin, UserRegister, TokenResponse, MFAToggle
from app.models.user import User, UserSession
from app.models.tenant import Tenant
from app.services.auth_service import auth_service
from app.repositories.user_repo import user_repo
from app.repositories.tenant_repo import tenant_repo

router = APIRouter(prefix="/auth", tags=["Authentication"])

def get_device_class(user_agent: str) -> str:
    ua = user_agent.lower() if user_agent else ""
    if "mobi" in ua or "android" in ua or "iphone" in ua:
        return "mobile"
    elif "tablet" in ua or "ipad" in ua:
        return "tablet"
    return "desktop"


@router.post("/register", response_model=TokenResponse)
def register(user_in: UserRegister, request: Request, db: Session = Depends(get_db)):
    # Check if user already exists
    existing = user_repo.get_by_email(db, user_in.email)
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered.")

    # Onboard Organization or join existing
    if user_in.invitation_code:
        tenant = tenant_repo.get_by_invitation_code(db, user_in.invitation_code)
        if not tenant:
            raise HTTPException(status_code=400, detail="Invalid invitation code.")
        role = user_in.role
    else:
        # Create new tenant
        org_name = user_in.organization_name or "New Smart City Hub"
        slug = org_name.lower().replace(" ", "-").replace("_", "-")
        # Ensure slug uniqueness
        existing_t = tenant_repo.get_by_slug(db, slug)
        if existing_t:
            slug = f"{slug}-{uuid.uuid4().hex[:4]}"
            
        tenant = tenant_repo.create(db, {
            "name": org_name,
            "slug": slug,
            "subscription_tier": "basic",
            "primary_color": "#0f172a",
            "secondary_color": "#06b6d4",
            "invitation_code": f"invite_{uuid.uuid4().hex[:6]}"
        })
        # Creator becomes Org Admin
        role = "orgadmin"

    # Create User
    hashed_pwd = auth_service.get_password_hash(user_in.password)
    user = user_repo.create(db, {
        "email": user_in.email,
        "hashed_password": hashed_pwd,
        "role": role,
        "tenant_id": tenant.id
    })

    # Log session
    user_agent = request.headers.get("User-Agent", "")
    ip = request.client.host if request.client else "127.0.0.1"
    session_token = f"sess_{uuid.uuid4().hex}"
    user_repo.create_session(db, {
        "session_token": session_token,
        "ip_address": ip,
        "user_agent": user_agent,
        "device_class": get_device_class(user_agent),
        "user_id": user.id
    })

    # Issue JWT
    token = auth_service.create_access_token({
        "sub": user.email,
        "role": user.role,
        "tenant_id": tenant.id,
        "tenant_slug": tenant.slug,
        "session_token": session_token
    })

    return {
        "access_token": token,
        "role": user.role,
        "tenant_slug": tenant.slug,
        "requires_mfa": False
    }


@router.post("/login", response_model=TokenResponse)
def login(login_in: UserLogin, request: Request, db: Session = Depends(get_db)):
    user = user_repo.get_by_email(db, login_in.email)
    if not user or not auth_service.verify_password(login_in.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Incorrect email or password.")

    # MFA Challenge checks
    if user.mfa_enabled:
        if not login_in.mfa_code:
            return {
                "access_token": "",
                "role": user.role,
                "tenant_slug": user.tenant.slug,
                "requires_mfa": True
            }
        if not auth_service.verify_mfa_code(user.mfa_secret, login_in.mfa_code):
            raise HTTPException(status_code=401, detail="Invalid verification code.")

    # Log device details session
    user_agent = request.headers.get("User-Agent", "")
    ip = request.client.host if request.client else "127.0.0.1"
    session_token = f"sess_{uuid.uuid4().hex}"
    user_repo.create_session(db, {
        "session_token": session_token,
        "ip_address": ip,
        "user_agent": user_agent,
        "device_class": get_device_class(user_agent),
        "user_id": user.id
    })

    token = auth_service.create_access_token({
        "sub": user.email,
        "role": user.role,
        "tenant_id": user.tenant_id,
        "tenant_slug": user.tenant.slug,
        "session_token": session_token
    })

    return {
        "access_token": token,
        "role": user.role,
        "tenant_slug": user.tenant.slug,
        "requires_mfa": False
    }


@router.post("/sso", response_model=TokenResponse)
def sso_login(provider: str, sso_token: str, request: Request, db: Session = Depends(get_db)):
    """Logs in using third-party single sign on."""
    try:
        profile = auth_service.authenticate_sso_provider(provider, sso_token)
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

    # Match or Auto-register
    user = user_repo.get_by_email(db, profile["email"])
    if not user:
        # Create a default guest tenant for SSO users
        tenant = db.query(Tenant).filter(Tenant.slug == "sso-guest-city").first()
        if not tenant:
            tenant = tenant_repo.create(db, {
                "name": "SSO Guest City",
                "slug": "sso-guest-city",
                "subscription_tier": "basic",
                "primary_color": "#0f172a",
                "secondary_color": "#06b6d4"
            })
        
        # Auto-create user
        user = user_repo.create(db, {
            "email": profile["email"],
            "hashed_password": auth_service.get_password_hash(uuid.uuid4().hex),
            "role": profile["role"],
            "tenant_id": tenant.id
        })

    # Log session
    user_agent = request.headers.get("User-Agent", "")
    ip = request.client.host if request.client else "127.0.0.1"
    session_token = f"sess_{uuid.uuid4().hex}"
    user_repo.create_session(db, {
        "session_token": session_token,
        "ip_address": ip,
        "user_agent": user_agent,
        "device_class": get_device_class(user_agent),
        "user_id": user.id
    })

    token = auth_service.create_access_token({
        "sub": user.email,
        "role": user.role,
        "tenant_id": user.tenant_id,
        "tenant_slug": user.tenant.slug,
        "session_token": session_token
    })

    return {
        "access_token": token,
        "role": user.role,
        "tenant_slug": user.tenant.slug,
        "requires_mfa": False
    }


# Dependency to extract active user from JWT claims
def get_current_user(authorization: Optional[str] = Header(None), db: Session = Depends(get_db)) -> User:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Authentication credentials missing.")
    
    token = authorization.split(" ")[1]
    payload = auth_service.decode_token(token)
    if not payload:
        raise HTTPException(status_code=401, detail="Session expired or invalid.")

    # Check session is not blacklisted
    session = user_repo.get_session(db, payload.get("session_token", ""))
    if not session:
        raise HTTPException(status_code=401, detail="User session revoked.")

    user = db.query(User).filter(User.email == payload.get("sub")).first()
    if not user:
        raise HTTPException(status_code=401, detail="User account not found.")
    return user


@router.post("/mfa/setup")
def setup_mfa(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Starts TOTP configuration returning secret seed."""
    secret = auth_service.generate_mfa_secret()
    current_user.mfa_secret = secret
    db.add(current_user)
    db.commit()
    return {
        "secret": secret,
        "qr_code_uri_mock": f"otpauth://totp/SERO:{current_user.email}?secret={secret}&issuer=SERO"
    }


@router.post("/mfa/toggle")
def toggle_mfa(toggle: MFAToggle, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Enables or disables MFA using seed validation."""
    if toggle.enable:
        if not current_user.mfa_secret:
            raise HTTPException(status_code=400, detail="MFA setup has not been initiated.")
        if not toggle.code or not auth_service.verify_mfa_code(current_user.mfa_secret, toggle.code):
            raise HTTPException(status_code=400, detail="Invalid verification code.")
        current_user.mfa_enabled = True
    else:
        current_user.mfa_enabled = False
        current_user.mfa_secret = None
        
    db.add(current_user)
    db.commit()
    return {"mfa_enabled": current_user.mfa_enabled}


@router.get("/sessions", response_model=List[Dict[str, Any]])
def get_sessions(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Lists active login device sessions."""
    sessions = user_repo.get_active_user_sessions(db, current_user.id)
    return [
        {
            "session_token": s.session_token,
            "ip_address": s.ip_address,
            "user_agent": s.user_agent,
            "device_class": s.device_class,
            "last_activity": s.last_activity.isoformat()
        } for s in sessions
    ]


@router.post("/sessions/revoke")
def revoke_session(session_token: str, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Revokes active token and logs user out from that device."""
    # Ensure session token belongs to user
    sess = db.query(UserSession).filter(UserSession.session_token == session_token, UserSession.user_id == current_user.id).first()
    if not sess:
        raise HTTPException(status_code=404, detail="Session token not found.")
        
    user_repo.revoke_session(db, session_token)
    return {"success": True, "message": "Session revoked successfully."}
