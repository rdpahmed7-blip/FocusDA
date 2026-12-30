from datetime import datetime
from typing import Any, Protocol
from uuid import UUID

import httpx

from app.core.errors import AppError


class StorageService(Protocol):
    def upload_bytes(self, object_path: str, content: bytes, content_type: str) -> None: ...

    def download_bytes(self, object_path: str) -> bytes: ...

    def delete_object(self, object_path: str) -> None: ...


class SupabaseStorageService:
    def __init__(
        self,
        supabase_url: str,
        secret_key: str,
        bucket: str,
        timeout_seconds: float = 30.0,
        client: httpx.Client | None = None,
    ) -> None:
        self._base_url = supabase_url.rstrip("/")
        self._bucket = bucket
        self._headers = {
            "apikey": secret_key,
            "Authorization": f"Bearer {secret_key}",
        }
        self._timeout = timeout_seconds
        self._client = client

    def _request(
        self,
        method: str,
        path: str,
        headers: dict[str, str],
        content: bytes | None = None,
    ) -> httpx.Response:
        url = f"{self._base_url}{path}"
        if self._client is not None:
            return self._client.request(method, url, headers=headers, content=content)
        with httpx.Client(timeout=self._timeout) as client:
            return client.request(method, url, headers=headers, content=content)

    def upload_bytes(self, object_path: str, content: bytes, content_type: str) -> None:
        headers = {
            **self._headers,
            "Content-Type": content_type,
            "x-upsert": "true",
        }
        try:
            response = self._request(
                "POST",
                f"/storage/v1/object/{self._bucket}/{object_path.lstrip('/')}",
                headers=headers,
                content=content,
            )
            response.raise_for_status()
        except httpx.HTTPError as exc:
            raise AppError(
                502,
                "STORAGE_UPLOAD_FAILED",
                "Could not save the processed dataset.",
                "Please try uploading your file again.",
            ) from exc

    def download_bytes(self, object_path: str) -> bytes:
        try:
            response = self._request(
                "GET",
                f"/storage/v1/object/{self._bucket}/{object_path.lstrip('/')}",
                headers=self._headers,
            )
            response.raise_for_status()
            return response.content
        except httpx.HTTPError as exc:
            raise AppError(
                404,
                "STORAGE_OBJECT_NOT_FOUND",
                "Dataset or model file could not be loaded.",
                "Upload your file again to start a new analysis.",
            ) from exc

    def delete_object(self, object_path: str) -> None:
        response = self._request(
            "DELETE",
            f"/storage/v1/object/{self._bucket}/{object_path.lstrip('/')}",
            headers=self._headers,
        )
        if response.status_code not in (200, 204, 404):
            response.raise_for_status()


class AnalysisRepository(Protocol):
    def create_analysis(
        self,
        *,
        analysis_id: UUID,
        user_id: UUID,
        file_name: str,
        columns: list[dict[str, Any]],
        cleaning_report: dict[str, Any],
        data_path: str,
        expires_at: datetime,
    ) -> dict[str, Any]: ...

    def get_analysis(self, analysis_id: UUID) -> dict[str, Any] | None: ...

    def update_analysis(self, analysis_id: UUID, fields: dict[str, Any]) -> dict[str, Any]: ...

    def list_active_analyses(self, user_id: UUID, now: datetime) -> list[dict[str, Any]]: ...

    def delete_analysis(self, analysis_id: UUID) -> None: ...

    def create_lookup_table(
        self,
        *,
        table_id: UUID,
        analysis_id: UUID,
        name: str,
        file_path: str,
        columns: list[str],
        row_count: int,
        expires_at: datetime,
    ) -> dict[str, Any]: ...

    def list_lookup_tables(self, analysis_id: UUID) -> list[dict[str, Any]]: ...


class SupabaseAnalysisRepository:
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

    def create_analysis(
        self,
        *,
        analysis_id: UUID,
        user_id: UUID,
        file_name: str,
        columns: list[dict[str, Any]],
        cleaning_report: dict[str, Any],
        data_path: str,
        expires_at: datetime,
    ) -> dict[str, Any]:
        headers = {**self._headers, "Prefer": "return=representation"}
        response = self._request(
            "POST",
            "/rest/v1/analyses",
            headers=headers,
            json_body={
                "id": str(analysis_id),
                "user_id": str(user_id),
                "status": "ready",
                "file_name": file_name,
                "columns": columns,
                "cleaning_report": cleaning_report,
                "data_path": data_path,
                "expires_at": expires_at.isoformat(),
            },
        )
        response.raise_for_status()
        return response.json()[0]

    def list_active_analyses(self, user_id: UUID, now: datetime) -> list[dict[str, Any]]:
        response = self._request(
            "GET",
            "/rest/v1/analyses",
            headers=self._headers,
            params={
                "user_id": f"eq.{user_id}",
                "deleted_at": "is.null",
                "expires_at": f"gt.{now.isoformat()}",
                "select": (
                    "id,status,file_name,columns,cleaning_report,label,inputs,ranges,task,model_name,"
                    "metrics,skipped_models,chart_options,created_at,expires_at"
                ),
                "order": "created_at.desc",
            },
        )
        response.raise_for_status()
        return list(response.json())

    def get_analysis(self, analysis_id: UUID) -> dict[str, Any] | None:
        response = self._request(
            "GET",
            "/rest/v1/analyses",
            headers=self._headers,
            params={"id": f"eq.{analysis_id}", "select": "*", "limit": "1"},
        )
        response.raise_for_status()
        rows = response.json()
        return rows[0] if rows else None

    def update_analysis(self, analysis_id: UUID, fields: dict[str, Any]) -> dict[str, Any]:
        headers = {**self._headers, "Prefer": "return=representation"}
        response = self._request(
            "PATCH",
            "/rest/v1/analyses",
            headers=headers,
            params={"id": f"eq.{analysis_id}"},
            json_body=fields,
        )
        response.raise_for_status()
        rows = response.json()
        return rows[0] if rows else fields

    def delete_analysis(self, analysis_id: UUID) -> None:
        response = self._request(
            "DELETE",
            "/rest/v1/analyses",
            headers=self._headers,
            params={"id": f"eq.{analysis_id}"},
        )
        response.raise_for_status()

    def create_lookup_table(
        self,
        *,
        table_id: UUID,
        analysis_id: UUID,
        name: str,
        file_path: str,
        columns: list[str],
        row_count: int,
        expires_at: datetime,
    ) -> dict[str, Any]:
        headers = {**self._headers, "Prefer": "return=representation"}
        response = self._request(
            "POST",
            "/rest/v1/lookup_tables",
            headers=headers,
            json_body={
                "id": str(table_id),
                "analysis_id": str(analysis_id),
                "name": name,
                "file_path": file_path,
                "columns": columns,
                "row_count": row_count,
                "expires_at": expires_at.isoformat(),
            },
        )
        response.raise_for_status()
        return response.json()[0]

    def list_lookup_tables(self, analysis_id: UUID) -> list[dict[str, Any]]:
        response = self._request(
            "GET",
            "/rest/v1/lookup_tables",
            headers=self._headers,
            params={"analysis_id": f"eq.{analysis_id}", "select": "*"},
        )
        response.raise_for_status()
        return list(response.json())
