import logging
from datetime import UTC, datetime, timedelta
from typing import Any, Protocol
from uuid import UUID

import httpx

from app.services.storage import StorageService

logger = logging.getLogger(__name__)


class RetentionRepository(Protocol):
    def list_expired_analyses(self, now: datetime) -> list[dict[str, Any]]: ...

    def list_lookup_tables_for_analysis(self, analysis_id: UUID) -> list[dict[str, Any]]: ...

    def list_expired_lookup_tables(self, now: datetime) -> list[dict[str, Any]]: ...

    def delete_lookup_tables_for_analysis(self, analysis_id: UUID) -> int: ...

    def delete_lookup_table(self, table_id: UUID) -> None: ...

    def mark_analysis_deleted(self, analysis_id: UUID, now: datetime) -> None: ...

    def purge_old_email_outbox(self, cutoff: datetime) -> int: ...


class SupabaseRetentionRepository:
    def __init__(
        self,
        supabase_url: str,
        secret_key: str,
        timeout_seconds: float = 15.0,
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

    def list_expired_analyses(self, now: datetime) -> list[dict[str, Any]]:
        response = self._request(
            "GET",
            "/rest/v1/analyses",
            headers=self._headers,
            params={
                "deleted_at": "is.null",
                "expires_at": f"lte.{now.isoformat()}",
                "select": "id,data_path,model_path",
            },
        )
        response.raise_for_status()
        return list(response.json())

    def list_lookup_tables_for_analysis(self, analysis_id: UUID) -> list[dict[str, Any]]:
        response = self._request(
            "GET",
            "/rest/v1/lookup_tables",
            headers=self._headers,
            params={"analysis_id": f"eq.{analysis_id}", "select": "id,file_path"},
        )
        response.raise_for_status()
        return list(response.json())

    def list_expired_lookup_tables(self, now: datetime) -> list[dict[str, Any]]:
        response = self._request(
            "GET",
            "/rest/v1/lookup_tables",
            headers=self._headers,
            params={"expires_at": f"lte.{now.isoformat()}", "select": "id,file_path"},
        )
        response.raise_for_status()
        return list(response.json())

    def delete_lookup_tables_for_analysis(self, analysis_id: UUID) -> int:
        headers = {**self._headers, "Prefer": "return=representation"}
        response = self._request(
            "DELETE",
            "/rest/v1/lookup_tables",
            headers=headers,
            params={"analysis_id": f"eq.{analysis_id}"},
        )
        response.raise_for_status()
        return len(response.json())

    def delete_lookup_table(self, table_id: UUID) -> None:
        response = self._request(
            "DELETE",
            "/rest/v1/lookup_tables",
            headers=self._headers,
            params={"id": f"eq.{table_id}"},
        )
        response.raise_for_status()

    def mark_analysis_deleted(self, analysis_id: UUID, now: datetime) -> None:
        # Keep the analysis row with deleted_at set so rolling 24-hour counts remain accurate.
        response = self._request(
            "PATCH",
            "/rest/v1/analyses",
            headers=self._headers,
            params={"id": f"eq.{analysis_id}"},
            json_body={
                "deleted_at": now.isoformat(),
                "file_name": None,
                "columns": [],
                "cleaning_report": {},
                "label": None,
                "inputs": [],
                "ranges": None,
                "metrics": None,
                "skipped_models": [],
                "data_path": None,
                "model_path": None,
                "chart_options": {},
            },
        )
        response.raise_for_status()

    def purge_old_email_outbox(self, cutoff: datetime) -> int:
        headers = {**self._headers, "Prefer": "return=representation"}
        response = self._request(
            "DELETE",
            "/rest/v1/email_outbox",
            headers=headers,
            params={"created_at": f"lt.{cutoff.isoformat()}"},
        )
        response.raise_for_status()
        return len(response.json())


def _safe_delete_object(storage: StorageService, object_path: str) -> bool:
    try:
        storage.delete_object(object_path)
        return True
    except Exception as exc:
        logger.error("Cleanup storage delete failed: %s", type(exc).__name__)
        return False


def _analysis_object_paths(analysis: dict[str, Any]) -> list[str]:
    paths: list[str] = []
    data_path = analysis.get("data_path")
    if data_path:
        paths.append(str(data_path))
    model_path = analysis.get("model_path")
    if model_path:
        base = str(model_path)
        paths.append(f"{base}.json")
        paths.append(f"{base}.npz")
    return paths


def run_cleanup(
    retention_repo: RetentionRepository,
    storage_service: StorageService,
    *,
    now: datetime | None = None,
    outbox_retention_days: int = 90,
) -> dict[str, int]:
    current = now if now is not None else datetime.now(UTC)
    if current.tzinfo is None:
        current = current.replace(tzinfo=UTC)

    expired_analyses_cleaned = 0
    deleted_lookup_tables = 0
    deleted_storage_objects = 0
    storage_errors = 0

    for analysis in retention_repo.list_expired_analyses(current):
        analysis_id = UUID(str(analysis["id"]))
        analysis_ok = True

        for table in retention_repo.list_lookup_tables_for_analysis(analysis_id):
            file_path = table.get("file_path")
            if file_path:
                if _safe_delete_object(storage_service, str(file_path)):
                    deleted_storage_objects += 1
                else:
                    storage_errors += 1
                    analysis_ok = False

        if analysis_ok:
            deleted_lookup_tables += retention_repo.delete_lookup_tables_for_analysis(analysis_id)

        for object_path in _analysis_object_paths(analysis):
            if _safe_delete_object(storage_service, object_path):
                deleted_storage_objects += 1
            else:
                storage_errors += 1
                analysis_ok = False

        # Leave deleted_at unset if a storage delete failed so the next cron run retries.
        if analysis_ok:
            retention_repo.mark_analysis_deleted(analysis_id, current)
            expired_analyses_cleaned += 1

    for table in retention_repo.list_expired_lookup_tables(current):
        table_id = UUID(str(table["id"]))
        file_path = table.get("file_path")
        ok = True
        if file_path:
            if _safe_delete_object(storage_service, str(file_path)):
                deleted_storage_objects += 1
            else:
                storage_errors += 1
                ok = False
        if ok:
            retention_repo.delete_lookup_table(table_id)
            deleted_lookup_tables += 1

    outbox_cutoff = current - timedelta(days=outbox_retention_days)
    purged_outbox_rows = retention_repo.purge_old_email_outbox(outbox_cutoff)

    return {
        "expired_analyses": expired_analyses_cleaned,
        "deleted_lookup_tables": deleted_lookup_tables,
        "deleted_storage_objects": deleted_storage_objects,
        "purged_outbox_rows": purged_outbox_rows,
        "storage_errors": storage_errors,
    }
