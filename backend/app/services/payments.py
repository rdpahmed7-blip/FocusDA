import unicodedata
from datetime import UTC, datetime
from typing import Any, Protocol
from uuid import UUID, uuid4

import httpx

from app.core.errors import AppError

PAYMENTS_PER_PAGE = 1000


def transaction_key(transaction_id: str) -> str:
    """Return only the letters and digits, so that another spelling is still the same ID."""
    text = unicodedata.normalize("NFKC", transaction_id).casefold()
    return "".join(char for char in text if char.isalnum())


def already_reviewed_error() -> AppError:
    return AppError(
        409,
        "ALREADY_REVIEWED",
        "This payment request has already been reviewed.",
        "Refresh the payments list.",
    )


class PaymentRepository(Protocol):
    def create_request(
        self,
        *,
        user_id: UUID,
        name: str,
        amount: int,
        transaction_id: str,
    ) -> dict[str, Any]: ...

    def list_by_user(self, user_id: UUID) -> list[dict[str, Any]]: ...

    def get_request(self, request_id: UUID) -> dict[str, Any] | None: ...

    def list_all(self) -> list[dict[str, Any]]: ...

    def review_request(self, request_id: UUID, fields: dict[str, Any]) -> dict[str, Any]: ...

    def reopen_request(self, request_id: UUID) -> None: ...


class SupabasePaymentRepository:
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

    def create_request(
        self,
        *,
        user_id: UUID,
        name: str,
        amount: int,
        transaction_id: str,
    ) -> dict[str, Any]:
        headers = {**self._headers, "Prefer": "return=representation"}
        resp = self._request(
            "POST",
            "/rest/v1/payment_requests",
            headers=headers,
            json_body={
                "id": str(uuid4()),
                "user_id": str(user_id),
                "name": name,
                "amount": amount,
                "transaction_id": transaction_id,
                "status": "pending",
                "created_at": datetime.now(UTC).isoformat(),
            },
        )
        resp.raise_for_status()
        return resp.json()[0]

    def list_by_user(self, user_id: UUID) -> list[dict[str, Any]]:
        resp = self._request(
            "GET",
            "/rest/v1/payment_requests",
            headers=self._headers,
            params={"user_id": f"eq.{user_id}", "select": "*", "order": "created_at.desc"},
        )
        resp.raise_for_status()
        return list(resp.json())

    def get_request(self, request_id: UUID) -> dict[str, Any] | None:
        resp = self._request(
            "GET",
            "/rest/v1/payment_requests",
            headers=self._headers,
            params={"id": f"eq.{request_id}", "select": "*", "limit": "1"},
        )
        resp.raise_for_status()
        rows = resp.json()
        return rows[0] if rows else None

    def list_all(self) -> list[dict[str, Any]]:
        rows: list[dict[str, Any]] = []
        while True:
            resp = self._request(
                "GET",
                "/rest/v1/payment_requests",
                headers=self._headers,
                params={
                    "select": "*",
                    "order": "created_at.desc,id",
                    "limit": str(PAYMENTS_PER_PAGE),
                    "offset": str(len(rows)),
                },
            )
            resp.raise_for_status()
            page = resp.json()
            rows.extend(page)
            if len(page) < PAYMENTS_PER_PAGE:
                return rows

    def review_request(self, request_id: UUID, fields: dict[str, Any]) -> dict[str, Any]:
        headers = {**self._headers, "Prefer": "return=representation"}
        resp = self._request(
            "PATCH",
            "/rest/v1/payment_requests",
            headers=headers,
            params={"id": f"eq.{request_id}", "status": "eq.pending"},
            json_body=fields,
        )
        resp.raise_for_status()
        rows = resp.json()
        if not rows:
            raise already_reviewed_error()
        return rows[0]

    def reopen_request(self, request_id: UUID) -> None:
        resp = self._request(
            "PATCH",
            "/rest/v1/payment_requests",
            headers=self._headers,
            params={"id": f"eq.{request_id}", "status": "eq.approved"},
            json_body={"status": "pending", "reviewed_by": None, "reviewed_at": None},
        )
        resp.raise_for_status()


def submit_payment_request(
    repo: PaymentRepository,
    *,
    user_id: UUID,
    name: str,
    amount: int,
    transaction_id: str,
) -> dict[str, Any]:
    tx_id = transaction_id.strip()
    key = transaction_key(tx_id)
    if not key:
        raise AppError(
            400,
            "INVALID_TRANSACTION_ID",
            "Transaction ID is required.",
            "Enter the transaction ID from your payment receipt.",
        )

    if any(transaction_key(row["transaction_id"]) == key for row in repo.list_by_user(user_id)):
        raise AppError(
            409,
            "DUPLICATE_TRANSACTION_ID",
            "You have already submitted this transaction ID.",
            "Check your payment history or enter a new transaction ID.",
        )

    return repo.create_request(
        user_id=user_id,
        name=name.strip(),
        amount=amount,
        transaction_id=tx_id,
    )
