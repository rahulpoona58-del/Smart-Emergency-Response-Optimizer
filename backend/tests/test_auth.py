import pytest
from app.services.auth_service import auth_service

def test_password_hashing():
    password = "MySecurePassword123!"
    hashed = auth_service.get_password_hash(password)
    
    assert hashed != password
    assert auth_service.verify_password(password, hashed) is True
    assert auth_service.verify_password("wrong_password", hashed) is False

def test_jwt_generation_and_decoding():
    payload = {"sub": "test@user.com", "role": "dispatcher", "tenant_id": 1}
    token = auth_service.create_access_token(payload)
    
    assert token is not None
    decoded = auth_service.decode_token(token)
    assert decoded is not None
    assert decoded["sub"] == "test@user.com"
    assert decoded["role"] == "dispatcher"
    assert decoded["tenant_id"] == 1

def test_totp_mfa_verification():
    secret = auth_service.generate_mfa_secret()
    
    assert len(secret) == 16
    # Verify standard bypass code
    assert auth_service.verify_mfa_code(secret, "123456") is True
    # Verify invalid code fails
    assert auth_service.verify_mfa_code(secret, "999999") is False
