import json
from uuid import uuid4

import httpx
import pytest

from app.core.errors import AppError
from app.services.admin import SupabaseAdminRepository
from tests.test_phase8_api import _build_client

HEADERS = {"Authorization": "Bearer t"}
PATH = "/api/v1/admin/admins"
PASSWORD = "a-long-first-password"
BODY = {"name": " Sara ", "email": " Sara@Example.com ", "initial_password": PASSWORD}


def test_admin_creates_another_admin() -> None:
    client, admin_id, deps = _build_client(role="admin", aal="aal2")
    response = client.post(PATH, headers=HEADERS, json=BODY)
    assert response.status_code == 201
    created = response.json()
    assert (created["name"], created["role"]) == ("Sara", "admin")
    assert created["must_change_password"] is True
    assert PASSWORD not in response.text

    entry = deps["admin_repo"].audit_log[-1]
    assert (entry["action"], entry["admin_id"]) == ("admin_created", str(admin_id))
    assert (entry["target_user"], entry["details"]) == (created["id"], {})
    email = next(iter(deps["outbox_repo"].rows.values()))
    assert (email["template"], email["recipient"]) == ("admin_welcome", "sara@example.com")


@pytest.mark.parametrize(("role", "aal", "status"), [("user", "aal2", 404), ("admin", "aal1", 403)])
def test_only_a_verified_admin_can_create_admins(role: str, aal: str, status: int) -> None:
    client, _, deps = _build_client(role=role, aal=aal)
    assert client.post(PATH, headers=HEADERS, json=BODY).status_code == status
    assert deps["admin_repo"].audit_log == []


@pytest.mark.parametrize(
    "change",
    [{"name": " "}, {"email": "sara"}, {"initial_password": "short"}, {"role": "admin"}],
)
def test_bad_admin_details_are_refused(change: dict[str, str]) -> None:
    client, _, deps = _build_client(role="admin", aal="aal2")
    response = client.post(PATH, headers=HEADERS, json={**BODY, **change})
    assert response.status_code == 422
    assert deps["admin_repo"].audit_log == []


def test_admin_cannot_suspend_their_own_account() -> None:
    client, admin_id, deps = _build_client(role="admin", aal="aal2")
    own = client.post(f"/api/v1/admin/users/{admin_id}/suspend", headers=HEADERS)
    assert (own.status_code, own.json()["code"]) == (400, "CANNOT_SUSPEND_SELF")
    assert deps["admin_repo"].profiles[str(admin_id)]["status"] == "active"
    other = client.post(f"/api/v1/admin/users/{uuid4()}/suspend", headers=HEADERS)
    assert other.json()["status"] == "suspended"


def _repository(replies: dict[tuple[str, str], httpx.Response]):
    calls: list[tuple[str, str, dict]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content) if request.content else {}
        calls.append((request.method, request.url.path, body))
        return replies[(request.method, request.url.path)]

    client = httpx.Client(transport=httpx.MockTransport(handler))
    return SupabaseAdminRepository("https://db.example", "secret", client=client), calls


def _create(repo: SupabaseAdminRepository) -> dict:
    return repo.create_admin(email="sara@example.com", name="Sara", password=PASSWORD)


def test_repository_creates_login_and_admin_profile() -> None:
    user_id = str(uuid4())
    repo, calls = _repository(
        {
            ("POST", "/auth/v1/admin/users"): httpx.Response(200, json={"id": user_id}),
            ("POST", "/rest/v1/profiles"): httpx.Response(201, json=[{"id": user_id}]),
        }
    )
    assert _create(repo) == {"id": user_id}
    assert calls[1][2] == {
        "id": user_id,
        "name": "Sara",
        "role": "admin",
        "status": "active",
        "must_change_password": True,
    }


@pytest.mark.parametrize(
    ("reason", "code"), [("email_exists", "EMAIL_IN_USE"), ("weak_password", "ADMIN_NOT_CREATED")]
)
def test_repository_explains_a_refused_account(reason: str, code: str) -> None:
    refused = httpx.Response(422, json={"error_code": reason})
    repo, calls = _repository({("POST", "/auth/v1/admin/users"): refused})
    with pytest.raises(AppError) as caught:
        _create(repo)
    assert caught.value.code == code
    assert len(calls) == 1


def test_repository_removes_the_login_when_the_profile_fails() -> None:
    user_id = str(uuid4())
    repo, calls = _repository(
        {
            ("POST", "/auth/v1/admin/users"): httpx.Response(200, json={"id": user_id}),
            ("POST", "/rest/v1/profiles"): httpx.Response(500),
            ("DELETE", f"/auth/v1/admin/users/{user_id}"): httpx.Response(200),
        }
    )
    with pytest.raises(httpx.HTTPStatusError):
        _create(repo)
    assert calls[-1][:2] == ("DELETE", f"/auth/v1/admin/users/{user_id}")
