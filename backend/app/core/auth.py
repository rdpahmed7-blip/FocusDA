import re
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Any, Protocol
from uuid import UUID

import httpx
import jwt
from fastapi import Request
from jwt import PyJWKClient, PyJWTError

from app.core.errors import AppError

PHONE_PATTERN = re.compile(r"^[0-9+\-\s()]{7,20}$")


def _parse_dt(value: Any) -> datetime | None:
    if value is None or isinstance(value, datetime):
        return value
    return datetime.fromisoformat(str(value).replace("Z", "+00:00"))


@dataclass(frozen=True)
class ProfileRecord:
    id: UUID
    name: str
    phone: str
    organization: str
    job_role: str
    role: str
    plan: str
    premium_until: datetime | None
    status: str
    must_change_password: bool
    password_changed_at: datetime | None
    created_at: datetime | None

    @classmethod
    def from_row(cls, row: dict[str, Any]) -> "ProfileRecord":
        return cls(
            id=UUID(str(row["id"])),
            name=str(row.get("name") or ""),
            phone=str(row.get("phone") or ""),
            organization=str(row.get("organization") or ""),
            job_role=str(row.get("job_role") or ""),
            role=str(row.get("role") or "user"),
            plan=str(row.get("plan") or "free"),
            premium_until=_parse_dt(row.get("premium_until")),
            status=str(row.get("status") or "active"),
            must_change_password=bool(row.get("must_change_password", False)),
            password_changed_at=_parse_dt(row.get("password_changed_at")),
            created_at=_parse_dt(row.get("created_at")),
        )


@dataclass(frozen=True)
class AuthenticatedUser:
    id: UUID
    email: str
    email_verified: bool
    aal: str | None
    claims: dict[str, Any]
    profile: ProfileRecord


class TokenVerifier(Protocol):
    def verify(self, token: str) -> dict[str, Any]: ...


def _invalid_session_error() -> AppError:
    return AppError(
        401,
        "INVALID_TOKEN",
        "Your session is invalid or expired.",
        "Log in again to continue.",
    )


class JwksTokenVerifier:
    def __init__(self, jwks_url: str, issuer: str, audience: str = "authenticated") -> None:
        self._jwk_client = PyJWKClient(jwks_url)
        self._issuer = issuer
        self._audience = audience

    def verify(self, token: str) -> dict[str, Any]:
        try:
            signing_key = self._jwk_client.get_signing_key_from_jwt(token)
            return jwt.decode(
                token,
                signing_key.key,
                algorithms=["RS256", "ES256"],
                issuer=self._issuer,
                audience=self._audience,
                options={"require": ["exp", "sub", "iss"]},
            )
        except PyJWTError as exc:
            raise _invalid_session_error() from exc


class AuthRepository(Protocol):
    def get_profile(self, user_id: UUID) -> dict[str, Any] | None: ...

    def update_profile(self, user_id: UUID, fields: dict[str, Any]) -> dict[str, Any]: ...

    def is_email_confirmed(self, user_id: UUID) -> bool: ...

    def verify_password(self, email: str, password: str) -> bool: ...

    def set_password(self, user_id: UUID, new_password: str) -> None: ...

    def mark_password_changed(self, user_id: UUID) -> None: ...

    def write_audit_log(
        self,
        admin_id: UUID,
        action: str,
        target_user: UUID | None,
        details: dict[str, Any],
    ) -> None: ...


class SupabaseAuthRepository:
    def __init__(
        self,
        supabase_url: str,
        publishable_key: str,
        secret_key: str,
        timeout_seconds: float = 10.0,
        client: httpx.Client | None = None,
    ) -> None:
        self._base_url = supabase_url.rstrip("/")
        self._publishable_key = publishable_key
        self._admin_headers = {
            "apikey": secret_key,
            "Authorization": f"Bearer {secret_key}",
            "Content-Type": "application/json",
        }
        self._timeout = timeout_seconds
        self._client = client
        self._confirmed_users: set[UUID] = set()

    def _request(
        self,
        method: str,
        path: str,
        headers: dict[str, str],
        json_body: dict[str, Any] | None = None,
        params: dict[str, str] | None = None,
    ) -> httpx.Response:
        url = f"{self._base_url}{path}"
        if self._client is not None:
            return self._client.request(
                method,
                url,
                headers=headers,
                json=json_body,
                params=params,
            )
        with httpx.Client(timeout=self._timeout) as client:
            return client.request(
                method,
                url,
                headers=headers,
                json=json_body,
                params=params,
            )

    def get_profile(self, user_id: UUID) -> dict[str, Any] | None:
        response = self._request(
            "GET",
            "/rest/v1/profiles",
            self._admin_headers,
            params={"id": f"eq.{user_id}", "select": "*", "limit": "1"},
        )
        response.raise_for_status()
        rows = response.json()
        return rows[0] if rows else None

    def update_profile(self, user_id: UUID, fields: dict[str, Any]) -> dict[str, Any]:
        headers = {**self._admin_headers, "Prefer": "return=representation"}
        response = self._request(
            "PATCH",
            "/rest/v1/profiles",
            headers,
            json_body=fields,
            params={"id": f"eq.{user_id}"},
        )
        response.raise_for_status()
        rows = response.json()
        if not rows:
            raise AppError(404, "USER_NOT_FOUND", "Account not found.", "Sign in again and retry.")
        return rows[0]

    def is_email_confirmed(self, user_id: UUID) -> bool:
        """Ask the login service: users can edit the flag inside their own token."""
        # A confirmed address stays confirmed, so one question per user is enough.
        if user_id not in self._confirmed_users:
            response = self._request("GET", f"/auth/v1/admin/users/{user_id}", self._admin_headers)
            response.raise_for_status()
            if not response.json().get("email_confirmed_at"):
                return False
            self._confirmed_users.add(user_id)
        return True

    def verify_password(self, email: str, password: str) -> bool:
        headers = {
            "apikey": self._publishable_key,
            "Content-Type": "application/json",
        }
        response = self._request(
            "POST",
            "/auth/v1/token",
            headers,
            json_body={"email": email, "password": password},
            params={"grant_type": "password"},
        )
        return response.status_code == 200

    def set_password(self, user_id: UUID, new_password: str) -> None:
        response = self._request(
            "PUT",
            f"/auth/v1/admin/users/{user_id}",
            self._admin_headers,
            json_body={"password": new_password},
        )
        response.raise_for_status()

    def mark_password_changed(self, user_id: UUID) -> None:
        self.update_profile(
            user_id,
            {
                "must_change_password": False,
                "password_changed_at": datetime.now(UTC).isoformat(),
            },
        )

    def write_audit_log(
        self,
        admin_id: UUID,
        action: str,
        target_user: UUID | None,
        details: dict[str, Any],
    ) -> None:
        response = self._request(
            "POST",
            "/rest/v1/admin_audit_log",
            self._admin_headers,
            json_body={
                "admin_id": str(admin_id),
                "action": action,
                "target_user": str(target_user) if target_user is not None else None,
                "details": details,
            },
        )
        response.raise_for_status()


def _extract_bearer_token(request: Request) -> str:
    header = request.headers.get("Authorization", "")
    parts = header.split(" ", 1)
    if len(parts) != 2 or parts[0].lower() != "bearer" or not parts[1].strip():
        raise _invalid_session_error()
    return parts[1].strip()


def get_current_user(request: Request) -> AuthenticatedUser:
    token = _extract_bearer_token(request)
    verifier: TokenVerifier = request.app.state.token_verifier
    auth_repo: AuthRepository = request.app.state.auth_repo

    claims = verifier.verify(token)
    try:
        user_id = UUID(str(claims["sub"]))
    except (KeyError, ValueError) as exc:
        raise _invalid_session_error() from exc

    row = auth_repo.get_profile(user_id)
    if row is None:
        raise AppError(
            401,
            "PROFILE_NOT_FOUND",
            "Account profile was not found.",
            "Sign in again or contact support.",
        )

    profile = ProfileRecord.from_row(row)
    changed_at = profile.password_changed_at
    # Tokens carry whole seconds, so the log in right after a change must not look older than it.
    if changed_at is not None and claims.get("iat", 0) < int(changed_at.timestamp()):
        raise _invalid_session_error()
    return AuthenticatedUser(
        id=user_id,
        email=str(claims.get("email") or ""),
        email_verified=auth_repo.is_email_confirmed(user_id),
        aal=claims.get("aal"),
        claims=claims,
        profile=profile,
    )
