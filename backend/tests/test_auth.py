from datetime import UTC, datetime
from typing import Any
from uuid import UUID, uuid4

import pytest
from fastapi import Depends
from fastapi.testclient import TestClient

from app.config import Settings
from app.core.auth import AuthenticatedUser
from app.core.errors import AppError
from app.core.roles import require_admin, require_verified_user
from app.main import create_app
from app.services.tokens import AnalysisQuota, TokenBalance
from tests.conftest import TEST_ENV


class _FakeVerifier:
    def __init__(self, claims: dict[str, Any] | None = None, fail: bool = False) -> None:
        self._claims = claims or {}
        self._fail = fail

    def verify(self, token: str) -> dict[str, Any]:
        if self._fail:
            raise AppError(
                401,
                "INVALID_TOKEN",
                "Your session is invalid or expired.",
                "Log in again to continue.",
            )
        return self._claims


class _FakeAuthRepo:
    def __init__(self, profile: dict[str, Any] | None, password_ok: bool = True) -> None:
        self.profile = profile
        self.password_ok = password_ok
        self.email_confirmed = True
        self.updated_password: str | None = None
        self.password_changed_marked = False
        self.audit_entries: list[dict[str, Any]] = []

    def is_email_confirmed(self, user_id: UUID) -> bool:
        return self.email_confirmed

    def get_profile(self, user_id: UUID) -> dict[str, Any] | None:
        return self.profile

    def update_profile(self, user_id: UUID, fields: dict[str, Any]) -> dict[str, Any]:
        assert self.profile is not None
        self.profile = {**self.profile, **fields}
        return self.profile

    def verify_password(self, email: str, password: str) -> bool:
        return self.password_ok

    def set_password(self, user_id: UUID, new_password: str) -> None:
        self.updated_password = new_password

    def mark_password_changed(self, user_id: UUID) -> None:
        assert self.profile is not None
        self.profile = {**self.profile, "must_change_password": False}
        self.password_changed_marked = True

    def write_audit_log(
        self,
        admin_id: UUID,
        action: str,
        target_user: UUID | None,
        details: dict[str, Any],
    ) -> None:
        self.audit_entries.append(
            {
                "admin_id": admin_id,
                "action": action,
                "target_user": target_user,
                "details": details,
            }
        )


class _FakeTokenService:
    def get_balance(self, user_id: UUID) -> TokenBalance:
        return TokenBalance(
            plan="free", allowance=40, tokens_left=40, resets_at=None, warning=False
        )

    def check_analysis_limit(
        self, user_id: UUID, plan: str, premium_until: datetime | None
    ) -> AnalysisQuota:
        return AnalysisQuota(plan="free", limit=1, used=0, available=True, next_available_at=None)


def _profile_row(user_id: UUID, **overrides: Any) -> dict[str, Any]:
    row: dict[str, Any] = {
        "id": str(user_id),
        "name": "Ayesha Khan",
        "phone": "+92 300 0000000",
        "organization": "Lahore Traders",
        "job_role": "Sales Manager",
        "role": "user",
        "plan": "free",
        "premium_until": None,
        "status": "active",
        "must_change_password": False,
        "password_changed_at": None,
        "created_at": datetime.now(UTC).isoformat(),
    }
    row.update(overrides)
    return row


def _build_client(
    claims: dict[str, Any] | None,
    profile: dict[str, Any] | None,
    *,
    bad_token: bool = False,
    password_ok: bool = True,
) -> tuple[TestClient, _FakeAuthRepo]:
    settings = Settings(_env_file=None, **TEST_ENV)
    app = create_app(settings)
    repo = _FakeAuthRepo(profile, password_ok=password_ok)
    app.state.token_verifier = _FakeVerifier(claims=claims, fail=bad_token)
    app.state.auth_repo = repo
    app.state.token_service = _FakeTokenService()

    @app.get("/api/v1/test-verified")
    def test_verified(
        user: AuthenticatedUser = Depends(require_verified_user),  # noqa: B008
    ) -> dict[str, str]:
        return {"user_id": str(user.id)}

    @app.get("/api/v1/admin/test-only")
    def test_admin(
        user: AuthenticatedUser = Depends(require_admin),  # noqa: B008
    ) -> dict[str, str]:
        return {"admin_id": str(user.id)}

    return TestClient(app), repo


def _claims(user_id: UUID, *, aal: str = "aal1") -> dict[str, Any]:
    return {
        "sub": str(user_id),
        "email": "user@example.com",
        "aal": aal,
        "iat": int(datetime.now(UTC).timestamp()),
        "amr": [{"method": "totp", "timestamp": int(datetime.now(UTC).timestamp())}],
    }


def test_missing_and_bad_token_rejected() -> None:
    user_id = uuid4()
    client, _ = _build_client(_claims(user_id), _profile_row(user_id), bad_token=True)

    missing = client.get("/api/v1/me")
    assert missing.status_code == 401
    assert missing.json()["code"] == "INVALID_TOKEN"

    bad = client.get("/api/v1/me", headers={"Authorization": "Bearer bad-token"})
    assert bad.status_code == 401
    assert bad.json()["code"] == "INVALID_TOKEN"


def test_unverified_email_blocked() -> None:
    user_id = uuid4()
    # Users can write this flag themselves, so it must not count.
    claims = {**_claims(user_id), "user_metadata": {"email_verified": True}}
    client, repo = _build_client(claims, _profile_row(user_id))
    repo.email_confirmed = False
    response = client.get("/api/v1/test-verified", headers={"Authorization": "Bearer ok"})
    assert response.status_code == 403
    assert response.json()["code"] == "EMAIL_NOT_VERIFIED"


def test_sessions_from_before_a_password_change_are_refused() -> None:
    user_id = uuid4()
    changed_at = datetime.now(UTC).replace(microsecond=900_000)
    profile = _profile_row(user_id, password_changed_at=changed_at.isoformat())
    same_second = int(changed_at.timestamp())

    def status(issued_at: int) -> int:
        client, _ = _build_client({**_claims(user_id), "iat": issued_at}, profile)
        return client.get("/api/v1/me", headers={"Authorization": "Bearer ok"}).status_code

    assert status(same_second - 1) == 401
    assert status(same_second) == 200


@pytest.mark.parametrize("field", ["name", "organization", "job_role"])
def test_profile_fields_have_a_length_limit(field: str) -> None:
    user_id = uuid4()
    client, repo = _build_client(_claims(user_id), _profile_row(user_id))
    headers = {"Authorization": "Bearer ok"}
    too_long = client.patch("/api/v1/me", json={field: "x" * 101}, headers=headers)
    assert too_long.status_code == 422
    allowed = client.patch("/api/v1/me", json={field: "x" * 100}, headers=headers)
    assert allowed.status_code == 200
    assert repo.profile[field] == "x" * 100


def test_suspended_user_blocked() -> None:
    user_id = uuid4()
    client, _ = _build_client(_claims(user_id), _profile_row(user_id, status="suspended"))
    response = client.get("/api/v1/test-verified", headers={"Authorization": "Bearer ok"})
    assert response.status_code == 403
    assert response.json()["code"] == "SUSPENDED_ACCOUNT"


def test_non_admin_blocked_on_admin_route() -> None:
    user_id = uuid4()
    client, _ = _build_client(_claims(user_id, aal="aal2"), _profile_row(user_id, role="user"))
    response = client.get("/api/v1/admin/test-only", headers={"Authorization": "Bearer ok"})
    assert response.status_code == 404
    assert response.json()["code"] == "NOT_FOUND"


def test_admin_password_change_guard_returns_403() -> None:
    admin_id = uuid4()
    client, _ = _build_client(
        _claims(admin_id, aal="aal2"),
        _profile_row(admin_id, role="admin", must_change_password=True),
    )
    headers = {"Authorization": "Bearer ok"}

    # GET /me stays accessible so the frontend can redirect to /account/change-password.
    me_resp = client.get("/api/v1/me", headers=headers)
    assert me_resp.status_code == 200
    assert me_resp.json()["profile"]["must_change_password"] is True

    patch_resp = client.patch("/api/v1/me", json={"name": "New Name"}, headers=headers)
    assert patch_resp.status_code == 403
    assert patch_resp.json()["code"] == "PASSWORD_CHANGE_REQUIRED"

    admin_resp = client.get("/api/v1/admin/test-only", headers=headers)
    assert admin_resp.status_code == 403
    assert admin_resp.json()["code"] == "PASSWORD_CHANGE_REQUIRED"


def test_admin_password_changed_clears_guard_and_audits() -> None:
    admin_id = uuid4()
    client, repo = _build_client(
        _claims(admin_id, aal="aal2"),
        _profile_row(admin_id, role="admin", must_change_password=True),
    )
    headers = {"Authorization": "Bearer ok"}

    short = client.post(
        "/api/v1/me/password-changed",
        json={"current_password": "old-password-1", "new_password": "short"},
        headers=headers,
    )
    assert short.status_code == 400
    assert short.json()["code"] == "PASSWORD_TOO_SHORT"

    same = client.post(
        "/api/v1/me/password-changed",
        json={"current_password": "same-password-1", "new_password": "same-password-1"},
        headers=headers,
    )
    assert same.status_code == 400
    assert same.json()["code"] == "PASSWORD_UNCHANGED"

    ok = client.post(
        "/api/v1/me/password-changed",
        json={"current_password": "old-password-1", "new_password": "new-strong-password-1"},
        headers=headers,
    )
    assert ok.status_code == 200
    assert ok.json() == {"ok": True}
    assert repo.password_changed_marked is True
    assert repo.updated_password == "new-strong-password-1"
    assert len(repo.audit_entries) == 1
    assert repo.audit_entries[0]["action"] == "password_changed"


def test_admin_requires_totp_aal2_and_patch_me_updates_allowed_fields() -> None:
    admin_id = uuid4()
    client, _ = _build_client(
        _claims(admin_id, aal="aal1"),
        _profile_row(admin_id, role="admin", must_change_password=False),
    )
    headers = {"Authorization": "Bearer ok"}

    no_mfa = client.get("/api/v1/admin/test-only", headers=headers)
    assert no_mfa.status_code == 403
    assert no_mfa.json()["code"] == "MFA_REQUIRED"

    updated = client.patch(
        "/api/v1/me",
        json={"name": "Updated Name", "phone": "+92 300 1234567"},
        headers=headers,
    )
    assert updated.status_code == 200
    assert updated.json()["profile"]["name"] == "Updated Name"

    forbidden_field = client.patch(
        "/api/v1/me",
        json={"role": "admin"},
        headers=headers,
    )
    assert forbidden_field.status_code == 422
