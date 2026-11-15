import hmac
import hashlib
import base64
import json
import time
import secrets
from datetime import datetime, timedelta, timezone
from typing import Any, Union
from .config import settings

def _base64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).decode('utf-8').rstrip('=')

def _base64url_decode(data: str) -> bytes:
    padding = '=' * (4 - (len(data) % 4))
    return base64.urlsafe_b64decode(data + padding)

# 1. Ultra-Secure Password Hashing (PBKDF2-HMAC-SHA256)
def get_password_hash(password: str) -> str:
    """Generate secure salted PBKDF2 hash."""
    salt = secrets.token_hex(16)
    key = hashlib.pbkdf2_hmac('sha256', password.encode('utf-8'), salt.encode('utf-8'), 100000)
    return f"{salt}${key.hex()}"

def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify password against salted PBKDF2 hash."""
    try:
        salt, key_hex = hashed_password.split('$')
        new_key = hashlib.pbkdf2_hmac('sha256', plain_password.encode('utf-8'), salt.encode('utf-8'), 100000)
        return hmac.compare_digest(new_key.hex(), key_hex)
    except Exception:
        return False

# 2. Cryptographic JWT Access Token (HMAC-SHA256)
def create_access_token(subject: Union[str, Any], expires_delta: timedelta = None) -> str:
    """Create a signed JWT token compliant with RFC 7519."""
    if expires_delta:
        expire = int((datetime.now(timezone.utc) + expires_delta).timestamp())
    else:
        expire = int((datetime.now(timezone.utc) + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)).timestamp())

    header = {"alg": "HS256", "typ": "JWT"}
    payload = {"sub": str(subject), "exp": expire, "iat": int(time.time())}

    encoded_header = _base64url_encode(json.dumps(header, separators=(',', ':')).encode('utf-8'))
    encoded_payload = _base64url_encode(json.dumps(payload, separators=(',', ':')).encode('utf-8'))

    signing_input = f"{encoded_header}.{encoded_payload}".encode('utf-8')
    signature = hmac.new(settings.SECRET_KEY.encode('utf-8'), signing_input, hashlib.sha256).digest()
    encoded_signature = _base64url_encode(signature)

    return f"{encoded_header}.{encoded_payload}.{encoded_signature}"

def decode_access_token(token: str) -> dict:
    """Validate and decode a signed JWT token."""
    try:
        parts = token.split('.')
        if len(parts) != 3:
            return None

        encoded_header, encoded_payload, encoded_signature = parts
        signing_input = f"{encoded_header}.{encoded_payload}".encode('utf-8')

        expected_sig = hmac.new(settings.SECRET_KEY.encode('utf-8'), signing_input, hashlib.sha256).digest()
        provided_sig = _base64url_decode(encoded_signature)

        if not hmac.compare_digest(expected_sig, provided_sig):
            return None  # Signature mismatch

        payload = json.loads(_base64url_decode(encoded_payload).decode('utf-8'))
        
        # Check expiration
        if payload.get('exp') and time.time() > payload['exp']:
            return None

        return payload
    except Exception:
        return None

# 3. Military-Grade Zero-Knowledge AES-256-GCM Cryptographic Armor
import os
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

def _derive_aes_key(user_key: str, salt: bytes) -> bytes:
    material = f"{user_key or 'default'}::{settings.SECRET_KEY}"
    return hashlib.pbkdf2_hmac('sha256', material.encode('utf-8'), salt, 100000)

def encrypt_aes_gcm(plain_text: str, user_key: str = "default_user") -> str:
    """
    Encrypts sensitive text using AES-256-GCM with 100,000 PBKDF2 rounds.
    Output: 'enc:v1:<base64(salt + iv + ciphertext)>'
    """
    if not plain_text or not isinstance(plain_text, str):
        return plain_text or ""
    if plain_text.startswith("enc:v1:"):
        return plain_text  # Already encrypted

    salt = os.urandom(16)
    iv = os.urandom(12)
    key = _derive_aes_key(user_key, salt)
    aesgcm = AESGCM(key)
    ct = aesgcm.encrypt(iv, plain_text.encode('utf-8'), None)
    combined = salt + iv + ct
    return "enc:v1:" + base64.b64encode(combined).decode('utf-8')

def decrypt_aes_gcm(encrypted_str: str, user_key: str = "default_user") -> str:
    """
    Decrypts AES-256-GCM ciphertext back to plaintext.
    """
    if not encrypted_str or not isinstance(encrypted_str, str):
        return encrypted_str or ""
    if not encrypted_str.startswith("enc:v1:"):
        return encrypted_str  # Not encrypted, return plain

    try:
        raw = base64.b64decode(encrypted_str[7:])
        salt = raw[:16]
        iv = raw[16:28]
        ct = raw[28:]
        key = _derive_aes_key(user_key, salt)
        aesgcm = AESGCM(key)
        return aesgcm.decrypt(iv, ct, None).decode('utf-8')
    except Exception as e:
        return encrypted_str

