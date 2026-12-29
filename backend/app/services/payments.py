from collections import Counter
from datetime import UTC, datetime
from typing import Any, Protocol
from uuid import UUID, uuid4

import httpx

from app.core.errors import AppError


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

    def find_by_transaction_id(self, transaction_id: str) -> list[dict[str, Any]]: ...

    def get_request(self, request_id: UUID) -> dict[str, Any] | None: ...

    def list_all(self) -> list[dict[str, Any]]: ...

    def review_request(self, request_id: UUID, fields: dict[str, Any]) -> dict[str, Any]: ...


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

    def find_by_transaction_id(self, transaction_id: str) -> list[dict[str, Any]]:
        resp = self._request(
            "GET",
            "/rest/v1/payment_requests",
            headers=self._headers,
            params={"transaction_id": f"eq.{transaction_id}", "select": "*"},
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
        resp = self._request(
            "GET",
            "/rest/v1/payment_requests",
            headers=self._headers,
            params={"select": "*", "order": "created_at.desc"},
        )
        resp.raise_for_status()
        return list(resp.json())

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


def list_flagged_requests(
    repo: PaymentRepository,
    price: int,
    emails: dict[str, str],
) -> list[dict[str, Any]]:
    """List every request with the checks an admin needs before approving."""
    rows = repo.list_all()
    id_counts = Counter(row["transaction_id"] for row in rows)
    return [
        {
            **row,
            "email": emails.get(str(row["user_id"])),
            "duplicate_transaction_id": id_counts[row["transaction_id"]] > 1,
            "amount_mismatch": float(row["amount"]) != price,
        }
        for row in rows
    ]


def submit_payment_request(
    repo: PaymentRepository,
    *,
    user_id: UUID,
    name: str,
    amount: int,
    transaction_id: str,
) -> dict[str, Any]:
    tx_id = transaction_id.strip()
    if not tx_id:
        raise AppError(
            400,
            "INVALID_TRANSACTION_ID",
            "Transaction ID is required.",
            "Enter the transaction ID from your payment receipt.",
        )

    existing = repo.find_by_transaction_id(tx_id)
    for row in existing:
        if str(row["user_id"]) == str(user_id):
            raise AppError(
                409,
                "DUPLICATE_TRANSACTION_ID",
                "You have already submitted this transaction ID.",
                "Check your payment history or enter a new transaction ID.",
            )

    flagged = len(existing) > 0
    row = repo.create_request(
        user_id=user_id,
        name=name.strip(),
        amount=amount,
        transaction_id=tx_id,
    )
    return {**row, "flagged_duplicate": flagged}
