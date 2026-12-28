from datetime import UTC, datetime
from typing import Any, Protocol
from uuid import UUID, uuid4

import httpx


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

    def get_user_email(self, user_id: UUID) -> str | None: ...

    def get_analytics_summary(self) -> dict[str, Any]: ...


class SavedReportRepository(Protocol):
    def create_report(
        self,
        *,
        user_id: UUID,
        label: str,
        task: str,
        headline_metric: str,
        report_text: str,
    ) -> dict[str, Any]: ...

    def list_reports(self, user_id: UUID) -> list[dict[str, Any]]: ...

    def get_report(self, report_id: UUID, user_id: UUID) -> dict[str, Any] | None: ...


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

    def get_analytics_summary(self) -> dict[str, Any]:
        users = self.list_users()
        return {
            "total_users": len(users),
            "premium_users": sum(1 for u in users if u.get("plan") == "premium"),
            "suspended_users": sum(1 for u in users if u.get("status") == "suspended"),
        }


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
        headline_metric: str,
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

    def get_report(self, report_id: UUID, user_id: UUID) -> dict[str, Any] | None:
        resp = self._request(
            "GET",
            "/rest/v1/saved_reports",
            headers=self._headers,
            params={
                "id": f"eq.{report_id}",
                "user_id": f"eq.{user_id}",
                "select": "*",
                "limit": "1",
            },
        )
        resp.raise_for_status()
        rows = resp.json()
        return rows[0] if rows else None
