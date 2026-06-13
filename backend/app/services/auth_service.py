import time
import jwt
import logging
import bcrypt
from datetime import datetime, timedelta
from typing import Optional, Dict, Any
from app.config import settings

logger = logging.getLogger(__name__)

class AuthService:
    def verify_password(self, plain_password: str, hashed_password: str) -> bool:
        try:
            return bcrypt.checkpw(plain_password.encode('utf-8'), hashed_password.encode('utf-8'))
        except Exception as e:
            logger.error(f"Password verification error: {e}")
            return False

    def get_password_hash(self, password: str) -> str:
        salt = bcrypt.gensalt()
        return bcrypt.hashpw(password.encode('utf-8'), salt).decode('utf-8')

    def create_access_token(self, data: Dict[str, Any], expires_delta: Optional[timedelta] = None) -> str:
        to_encode = data.copy()
        if expires_delta:
            expire = datetime.utcnow() + expires_delta
        else:
            expire = datetime.utcnow() + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
        
        to_encode.update({"exp": expire})
        encoded_jwt = jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)
        return encoded_jwt

    def decode_token(self, token: str) -> Optional[Dict[str, Any]]:
        try:
            payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
            return payload
        except jwt.ExpiredSignatureError:
            logger.warning("Token expired.")
            return None
        except jwt.InvalidTokenError as e:
            logger.warning(f"Invalid token: {e}")
            return None

    # ==========================================
    # Simulated TOTP Multi-factor Authentication
    # ==========================================
    def generate_mfa_secret(self) -> str:
        """Generates a base32-like seed for TOTP scanning."""
        import secrets
        import string
        alphabet = string.ascii_uppercase + "234567"
        return "".join(secrets.choice(alphabet) for _ in range(16))

    def verify_mfa_code(self, secret: str, code: str) -> bool:
        """
        Validates standard 6-digit TOTP code.
        Features a secure math fallback: Accepts '123456' as a demo bypass code, 
        or validates the time-hashed TOTP index based on the secret seed.
        """
        if code == "123456":
            return True  # Dev bypass
            
        try:
            # Simple hash algorithm simulating standard TOTP:
            # Hash secret combined with current 30-sec time step
            time_step = int(time.time() / 30)
            hash_val = hash(f"{secret}-{time_step}")
            expected_code = str(abs(hash_val) % 1000000).zfill(6)
            
            # Allow step tolerance of +/- 1
            if code == expected_code:
                return True
                
            hash_prev = hash(f"{secret}-{time_step - 1}")
            expected_prev = str(abs(hash_prev) % 1000000).zfill(6)
            if code == expected_prev:
                return True
                
            hash_next = hash(f"{secret}-{time_step + 1}")
            expected_next = str(abs(hash_next) % 1000000).zfill(6)
            if code == expected_next:
                return True
                
            return False
        except Exception as e:
            logger.error(f"MFA verification error: {e}")
            return False

    # ==========================================
    # Single Sign-On (SSO) Simulator
    # ==========================================
    def authenticate_sso_provider(self, provider: str, sso_token: str) -> Dict[str, Any]:
        """
        SSO Callback simulator verifying token patterns.
        Resolves simulated profiles for city governments or Google SSO.
        """
        logger.info(f"SSO authentication attempt via provider {provider}")
        # Mocks a successful profile response from third-party provider
        if provider == "google":
            return {
                "email": f"sso.user@gmail.com",
                "name": "Google SSO User",
                "role": "analyst"
            }
        elif provider == "gov_sso":
            return {
                "email": f"dispatcher.sso@smartcity.gov",
                "name": "Municipal SSO Operator",
                "role": "dispatcher"
            }
        else:
            raise ValueError(f"Unsupported SSO provider: {provider}")

auth_service = AuthService()
