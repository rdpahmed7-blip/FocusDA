from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import UUID, uuid4

import httpx
import pytest

from app.core.errors import AppError
from app.services.tokens import SupabaseTokenStore, TokenService, format_duration


class _FakeTokenStore:
    def __init__(self) -> None:
        self.balance_row: dict[str, Any] | None = {
            "effective_plan": "free",
            "allowance": 40,
            "tokens_left": 40,
            "resets_at": None,
        }
        self.consume_row: dict[str, Any] = {
            "ok": True,
            "charged": True,
            "duplicate": False,
            "ledger_id": str(uuid4()),
            "tokens_left": 30,
            "resets_at": "2026-12-26T12:00:00+00:00",
            "error_code": None,
        }
        self.refund_row: dict[str, Any] = {
            "ok": True,
            "refunded": True,
            "duplicate": False,
            "ledger_id": str(uuid4()),
            "tokens_left": 40,
            "resets_at": None,
            "error_code": None,
        }
        self.analyses_row: dict[str, Any] = {
            "analysis_count": 0,
            "oldest_created_at": None,
        }

    def get_balance(
        self, user_id: UUID, free_allowance: int, premium_allowance: int, window_hours: int
    ) -> dict[str, Any] | None:
        return self.balance_row

    def consume_tokens(
        self,
        user_id: UUID,
        cost: int,
        idempotency_key: str,
        reason: str,
        analysis_id: UUID | None,
        free_allowance: int,
        premium_allowance: int,
        window_hours: int,
    ) -> dict[str, Any]:
        return self.consume_row

    def refund_tokens(
        self,
        user_id: UUID,
        debit_id: UUID,
        idempotency_key: str,
        reason: str,
        note: str | None,
        free_allowance: int,
        premium_allowance: int,
        window_hours: int,
    ) -> dict[str, Any]:
        return self.refund_row

    def count_recent_analyses(self, user_id: UUID, window_hours: int) -> dict[str, Any]:
        return self.analyses_row


def test_format_duration() -> None:
    assert format_duration(timedelta(hours=18, minutes=20)) == "18 h 20 min"
    assert format_duration(timedelta(minutes=5)) == "5 min"
    assert format_duration(timedelta(seconds=20)) == "1 min"


def test_tokens_exhausted_returns_402_with_resets_at() -> None:
    store = _FakeTokenStore()
    store.consume_row = {
        "ok": False,
        "charged": False,
        "duplicate": False,
        "ledger_id": None,
        "tokens_left": 4,
        "resets_at": "2026-12-26T12:00:00+00:00",
        "error_code": "TOKENS_EXHAUSTED",
    }
    service = TokenService(store)
    with pytest.raises(AppError) as exc_info:
        service.consume(uuid4(), 10, "k1", "train")
    assert exc_info.value.status_code == 402
    assert exc_info.value.code == "TOKENS_EXHAUSTED"
    assert exc_info.value.extra == {"resets_at": "2026-12-26T12:00:00+00:00"}


def test_suspended_user_returns_403() -> None:
    store = _FakeTokenStore()
    store.consume_row = {
        "ok": False,
        "charged": False,
        "duplicate": False,
        "ledger_id": None,
        "tokens_left": 0,
        "resets_at": None,
        "error_code": "SUSPENDED_ACCOUNT",
    }
    service = TokenService(store)
    with pytest.raises(AppError) as exc_info:
        service.consume(uuid4(), 5, "k2", "upload")
    assert exc_info.value.status_code == 403
    assert exc_info.value.code == "SUSPENDED_ACCOUNT"


def test_free_analysis_limit_rejected_with_exact_message() -> None:
    now = datetime(2026, 12, 25, 12, 0, tzinfo=UTC)
    store = _FakeTokenStore()
    store.analyses_row = {
        "analysis_count": 1,
        "oldest_created_at": (now - timedelta(hours=5, minutes=40)).isoformat(),
    }
    service = TokenService(store)
    with pytest.raises(AppError) as exc_info:
        service.require_analysis_slot(uuid4(), "free", None, now=now)
    assert exc_info.value.status_code == 429
    assert exc_info.value.code == "ANALYSIS_LIMIT_REACHED"
    assert "18 h 20 min" in exc_info.value.message
    assert "Premium gives 3 analyses per day." in exc_info.value.message


def test_supabase_token_store_calls_rpc_endpoint() -> None:
    captured: dict[str, Any] = {}

    def handler(request: httpx.Request) -> httpx.Response:
        captured["path"] = request.url.path
        captured["apikey"] = request.headers.get("apikey")
        captured["auth"] = request.headers.get("authorization")
        return httpx.Response(
            200,
            json=[
                {
                    "effective_plan": "free",
                    "allowance": 40,
                    "tokens_left": 35,
                    "resets_at": None,
                }
            ],
        )

    transport = httpx.MockTransport(handler)
    with httpx.Client(transport=transport) as client:
        store = SupabaseTokenStore("https://example.supabase.co", "secret-key", client=client)
        row = store.get_balance(uuid4(), 40, 300, 24)

    assert captured["path"] == "/rest/v1/rpc/get_token_balance"
    assert captured["apikey"] == "secret-key"
    assert captured["auth"] == "Bearer secret-key"
    assert row is not None and row["tokens_left"] == 35
