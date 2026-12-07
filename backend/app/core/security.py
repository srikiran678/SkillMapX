"""Server-side Supabase JWT verification and RBAC principal extraction."""

from dataclasses import dataclass

import jwt
from fastapi import HTTPException, status

from app.core.config import get_settings

_jwks_client_cache: dict[str, jwt.PyJWKClient] = {}


@dataclass(frozen=True)
class TokenPrincipal:
    user_id: str
    email: str
    jwt_role: str
    full_name: str = ""


def _get_jwks_client(supabase_url: str) -> jwt.PyJWKClient:
    url = f"{supabase_url.rstrip('/')}/auth/v1/.well-known/jwks.json"
    if url not in _jwks_client_cache:
        _jwks_client_cache[url] = jwt.PyJWKClient(url, cache_keys=True)
    return _jwks_client_cache[url]


def decode_supabase_jwt(token: str) -> TokenPrincipal:
    """Verifies a Supabase-issued JWT using JWKS (ES256/RS256) or HS256 secret."""
    settings = get_settings()
    try:
        header = jwt.get_unverified_header(token)
    except jwt.PyJWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid bearer token header",
        ) from exc

    alg = header.get("alg", "")
    if alg not in {"HS256", "RS256", "ES256"}:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Unsupported JWT signing algorithm",
        )

    payload: dict | None = None
    try:
        if alg == "HS256":
            if not settings.SUPABASE_JWT_SECRET:
                raise HTTPException(
                    status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                    detail="SUPABASE_JWT_SECRET is not configured on server",
                )
            payload = jwt.decode(
                token,
                settings.SUPABASE_JWT_SECRET,
                algorithms=["HS256"],
                options={"verify_aud": False},
            )
        else:
            if not settings.SUPABASE_URL:
                raise HTTPException(
                    status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                    detail="SUPABASE_URL is not configured for JWKS verification",
                )
            jwk_client = _get_jwks_client(settings.SUPABASE_URL)
            signing_key = jwk_client.get_signing_key_from_jwt(token)
            payload = jwt.decode(
                token,
                signing_key.key,
                algorithms=[alg],
                options={"verify_aud": False},
            )
    except jwt.ExpiredSignatureError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication token has expired",
        ) from exc
    except HTTPException:
        raise
    except jwt.PyJWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate authentication credentials",
        ) from exc

    user_id = payload.get("sub")
    email = payload.get("email") or ""
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token missing subject claim",
        )
    user_meta = payload.get("user_metadata")
    raw_name = ""
    if isinstance(user_meta, dict):
        raw_name = str(user_meta.get("full_name") or user_meta.get("name") or "").strip()
    return TokenPrincipal(
        user_id=str(user_id),
        email=str(email),
        jwt_role=str(payload.get("role", "authenticated")),
        full_name=raw_name,
    )
