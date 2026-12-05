import base64
import hashlib
import hmac
import json
import os
import secrets
import time
from typing import Any, Dict

import bcrypt

SECRET_KEY = os.getenv("QLTBGD_SECRET_KEY", "qltbgd-h3-secret-key-2026-change-in-prod")
ACCESS_TOKEN_EXPIRE_SECONDS = 60 * 60 * 12  # 12 hours

_revoked_tokens: set[str] = set()


def hash_password(plain_password: str) -> str:
    pwd_bytes = plain_password.encode("utf-8")[:72]
    return bcrypt.hashpw(pwd_bytes, bcrypt.gensalt()).decode("utf-8")


get_password_hash = hash_password


def is_password_hashed(stored_password: str) -> bool:
    return bool(stored_password) and stored_password.startswith(("$2a$", "$2b$", "$2y$"))


def verify_password(plain_password: str, stored_password: str) -> bool:
    if not plain_password or not stored_password:
        return False
    if is_password_hashed(stored_password):
        try:
            return bcrypt.checkpw(
                plain_password.encode("utf-8")[:72],
                stored_password.encode("utf-8"),
            )
        except ValueError:
            return False
    # Fallback for an initial account inserted via plain SQL in SSMS; upgraded on login
    return secrets.compare_digest(plain_password, stored_password)


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(segment: str) -> bytes:
    padding = "=" * (-len(segment) % 4)
    return base64.urlsafe_b64decode(segment + padding)


def create_access_token(payload: Dict[str, Any], expires_in: int = ACCESS_TOKEN_EXPIRE_SECONDS) -> str:
    now = int(time.time())
    header = {"alg": "HS256", "typ": "JWT"}
    body = {
        **payload,
        "iat": now,
        "exp": now + expires_in,
        "jti": secrets.token_hex(8),
    }
    header_b64 = _b64url_encode(json.dumps(header, separators=(",", ":")).encode("utf-8"))
    body_b64 = _b64url_encode(json.dumps(body, separators=(",", ":")).encode("utf-8"))
    signing_input = f"{header_b64}.{body_b64}".encode("ascii")
    sig = hmac.new(SECRET_KEY.encode("utf-8"), signing_input, hashlib.sha256).digest()
    return f"{header_b64}.{body_b64}.{_b64url_encode(sig)}"


def decode_access_token(token: str) -> Dict[str, Any]:
    if not token or token in _revoked_tokens:
        raise ValueError("Token không hợp lệ hoặc đã đăng xuất.")
    parts = token.split(".")
    if len(parts) != 3:
        raise ValueError("Định dạng token không hợp lệ.")
    header_b64, body_b64, sig_b64 = parts
    signing_input = f"{header_b64}.{body_b64}".encode("ascii")
    expected_sig = hmac.new(SECRET_KEY.encode("utf-8"), signing_input, hashlib.sha256).digest()
    try:
        actual_sig = _b64url_decode(sig_b64)
    except Exception as exc:
        raise ValueError("Chữ ký token không hợp lệ.") from exc
    if not hmac.compare_digest(actual_sig, expected_sig):
        raise ValueError("Chữ ký token không hợp lệ.")
    try:
        payload = json.loads(_b64url_decode(body_b64).decode("utf-8"))
    except Exception as exc:
        raise ValueError("Nội dung token không hợp lệ.") from exc
    if int(payload.get("exp", 0)) < int(time.time()):
        raise ValueError("Phiên đăng nhập đã hết hạn.")
    return payload


def revoke_token(token: str) -> None:
    if token:
        _revoked_tokens.add(token)
