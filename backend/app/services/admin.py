import contextlib
from datetime import UTC, datetime
from typing import Any, Protocol
from uuid import UUID, uuid4

import httpx

from app.core.errors import AppError

AUTH_USERS_PER_PAGE = 1000
ANALYTICS_RANGE_DAYS = {"7d": 7, "30d": 30, "12m": 365}


class AdminRepository(Protocol):
    def log_action(
        self,
        *,
        admin_id: UUID,
        action: str,
        target_user: UUID | None,
        details: dict[str, Any],
    ) -> dict[str, Any]: ...

    def list_audit_log(self) -> list[dict[str, Any]]: ...

    def list_users(self) -> list[dict[str, Any]]: ...

    def update_user_profile(self, user_id: UUID, fields: dict[str, Any]) -> dict[str, Any]: ...

    def create_admin(self, *, email: str, name: str, password: str) -> dict[str, Any]: ...

    def get_user_email(self, user_id: UUID) -> str | None: ...

    def list_user_emails(self) -> dict[str, str]: ...

    def count_analyses(self, user_id: UUID) -> int: ...

    def get_analytics_summary(self, timezone: str, days: int) -> dict[str, Any]: ...


class SavedReportRepository(Protocol):
    def create_report(
        self,
        *,
        user_id: UUID,
        label: str,
        task: str,
        headline_metric: dict[str, Any],
        report_text: str,
    ) -> dict[str, Any]: ...

    def list_reports(self, user_id: UUID) -> list[dict[str, Any]]: ...


def _refused_account_error(reply: dict[str, Any]) -> AppError:
    if reply.get("error_code") == "email_exists":
        return AppError(
            409,
            "EMAIL_IN_USE",
            "This email already has an account.",
            "Use another email address for the admin.",
        )
    return AppError(
        400,
        "ADMIN_NOT_CREATED",
        "The account could not be created.",
        "Check the email address and choose a stronger password.",
    )


class SupabaseAdminRepository:
    def __init__(
        self,
        supabase_url: str,
        secret_key: str,
        timeout_seconds: float = 10.0,
        client: httpx.Client | None = None,
    ) -> None:
        self._base_url = supabase_url.rstrip("/")
        self._headers = {
            "apikey": secret_key,
            "Authorization": f"Bearer {secret_key}",
            "Content-Type": "application/json",
        }
        self._timeout = timeout_seconds
        self._client = client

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
            return self._client.request(method, url, headers=headers, json=json_body, params=params)
        with httpx.Client(timeout=self._timeout) as client:
            return client.request(method, url, headers=headers, json=json_body, params=params)

    def log_action(
        self,
        *,
        admin_id: UUID,
        action: str,
        target_user: UUID | None,
        details: dict[str, Any],
    ) -> dict[str, Any]:
        headers = {**self._headers, "Prefer": "return=representation"}
        resp = self._request(
            "POST",
            "/rest/v1/admin_audit_log",
            headers=headers,
            json_body={
                "id": str(uuid4()),
                "admin_id": str(admin_id),
                "action": action,
                "target_user": str(target_user) if target_user is not None else None,
                "details": details,
                "created_at": datetime.now(UTC).isoformat(),
            },
        )
        resp.raise_for_status()
        rows = resp.json()
        return rows[0] if rows else {}

    def list_audit_log(self) -> list[dict[str, Any]]:
        resp = self._request(
            "GET",
            "/rest/v1/admin_audit_log",
            headers=self._headers,
            params={"select": "*", "order": "created_at.desc"},
        )
        resp.raise_for_status()
        return list(resp.json())

    def list_users(self) -> list[dict[str, Any]]:
        resp = self._request(
            "GET",
            "/rest/v1/profiles",
            headers=self._headers,
            params={"select": "*", "order": "created_at.desc"},
        )
        resp.raise_for_status()
        return list(resp.json())

    def update_user_profile(self, user_id: UUID, fields: dict[str, Any]) -> dict[str, Any]:
        headers = {**self._headers, "Prefer": "return=representation"}
        resp = self._request(
            "PATCH",
            "/rest/v1/profiles",
            headers=headers,
            params={"id": f"eq.{user_id}"},
            json_body=fields,
        )
        resp.raise_for_status()
        rows = resp.json()
        return rows[0] if rows else fields

    def create_admin(self, *, email: str, name: str, password: str) -> dict[str, Any]:
        resp = self._request(
            "POST",
            "/auth/v1/admin/users",
            headers=self._headers,
            json_body={
                "email": email,
                "password": password,
                "email_confirm": True,
                "user_metadata": {"name": name},
            },
        )
        if resp.status_code in (400, 422):
            raise _refused_account_error(resp.json())
        resp.raise_for_status()
        user_id = str(resp.json()["id"])
        try:
            profile = self._request(
                "POST",
                "/rest/v1/profiles",
                headers={
                    **self._headers,
                    "Prefer": "resolution=merge-duplicates,return=representation",
                },
                json_body={
                    "id": user_id,
                    "name": name,
                    "role": "admin",
                    "status": "active",
                    "must_change_password": True,
                },
            )
            profile.raise_for_status()
        except httpx.HTTPError:
            # Left behind, the login would be an ordinary user and block a second try.
            with contextlib.suppress(httpx.HTTPError):
                self._request("DELETE", f"/auth/v1/admin/users/{user_id}", headers=self._headers)
            raise
        return profile.json()[0]

    def get_user_email(self, user_id: UUID) -> str | None:
        resp = self._request(
            "GET",
            f"/auth/v1/admin/users/{user_id}",
            headers=self._headers,
        )
        if resp.status_code == 404:
            return None
        resp.raise_for_status()
        data = resp.json()
        return str(data["email"]) if data.get("email") else None

    def list_user_emails(self) -> dict[str, str]:
        emails: dict[str, str] = {}
        page = 1
        while True:
            resp = self._request(
                "GET",
                "/auth/v1/admin/users",
                headers=self._headers,
                params={"page": str(page), "per_page": str(AUTH_USERS_PER_PAGE)},
            )
            resp.raise_for_status()
            users = resp.json().get("users", [])
            emails.update({str(u["id"]): str(u["email"]) for u in users if u.get("email")})
            if len(users) < AUTH_USERS_PER_PAGE:
                return emails
            page += 1

    def count_analyses(self, user_id: UUID) -> int:
        resp = self._request(
            "GET",
            "/rest/v1/analyses",
            headers={**self._headers, "Prefer": "count=exact"},
            params={"user_id": f"eq.{user_id}", "select": "id", "limit": "1"},
        )
        resp.raise_for_status()
        # The total follows the slash, as in "0-0/12".
        return int(resp.headers["Content-Range"].rpartition("/")[2])

    def get_analytics_summary(self, timezone: str, days: int) -> dict[str, Any]:
        resp = self._request(
            "POST",
            "/rest/v1/rpc/admin_analytics",
            headers=self._headers,
            json_body={"p_timezone": timezone, "p_days": days},
        )
        resp.raise_for_status()
        return resp.json()


class SupabaseSavedReportRepository:
    def __init__(
        self,
        supabase_url: str,
        secret_key: str,
        timeout_seconds: float = 10.0,
        client: httpx.Client | None = None,
    ) -> None:
        self._base_url = supabase_url.rstrip("/")
        self._headers = {
            "apikey": secret_key,
            "Authorization": f"Bearer {secret_key}",
            "Content-Type": "application/json",
        }
        self._timeout = timeout_seconds
        self._client = client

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
            return self._client.request(method, url, headers=headers, json=json_body, params=params)
        with httpx.Client(timeout=self._timeout) as client:
            return client.request(method, url, headers=headers, json=json_body, params=params)

    def create_report(
        self,
        *,
        user_id: UUID,
        label: str,
        task: str,
        headline_metric: dict[str, Any],
        report_text: str,
    ) -> dict[str, Any]:
        headers = {**self._headers, "Prefer": "return=representation"}
        resp = self._request(
            "POST",
            "/rest/v1/saved_reports",
            headers=headers,
            json_body={
                "id": str(uuid4()),
                "user_id": str(user_id),
                "label": label,
                "task": task,
                "headline_metric": headline_metric,
                "report_text": report_text,
                "created_at": datetime.now(UTC).isoformat(),
            },
        )
        resp.raise_for_status()
        rows = resp.json()
        return rows[0] if rows else {}

    def list_reports(self, user_id: UUID) -> list[dict[str, Any]]:
        resp = self._request(
            "GET",
            "/rest/v1/saved_reports",
            headers=self._headers,
            params={"user_id": f"eq.{user_id}", "select": "*", "order": "created_at.desc"},
        )
        resp.raise_for_status()
        return list(resp.json())
