from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Any, Protocol
from uuid import UUID

import httpx

from app.core.errors import AppError
from app.services.plans import (
    PlanName,
    effective_plan,
    get_limits,
    get_plan_limits,
    load_messages,
    should_warn_tokens,
)


def _parse_timestamp(value: datetime | str | None) -> datetime | None:
    if value is None or isinstance(value, datetime):
        return value
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


def format_duration(delta: timedelta) -> str:
    total_minutes = max(0, int(delta.total_seconds() // 60))
    hours, minutes = divmod(total_minutes, 60)
    if hours > 0:
        return f"{hours} h {minutes} min"
    return f"{max(1, minutes)} min"


# The Postgres error code when a row with the same unique values exists.
UNIQUE_VIOLATION = "23505"


@dataclass(frozen=True)
class TokenBalance:
    plan: PlanName
    allowance: int
    tokens_left: int
    resets_at: datetime | None
    warning: bool


@dataclass(frozen=True)
class TokenSpendResult:
    ok: bool
    charged: bool
    duplicate: bool
    ledger_id: UUID | None
    tokens_left: int
    resets_at: datetime | None


@dataclass(frozen=True)
class TokenRefundResult:
    ok: bool
    refunded: bool
    duplicate: bool
    ledger_id: UUID | None
    tokens_left: int
    resets_at: datetime | None


@dataclass(frozen=True)
class AnalysisQuota:
    plan: PlanName
    limit: int
    used: int
    available: bool
    next_available_at: datetime | None


class TokenStore(Protocol):
    def get_balance(
        self,
        user_id: UUID,
        free_allowance: int,
        premium_allowance: int,
        window_hours: int,
    ) -> dict[str, Any] | None: ...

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
    ) -> dict[str, Any]: ...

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
    ) -> dict[str, Any]: ...

    def count_recent_analyses(
        self,
        user_id: UUID,
        window_hours: int,
    ) -> dict[str, Any]: ...

    def latest_debit(self, user_id: UUID, analysis_id: UUID, reason: str) -> UUID | None: ...

    def grant_tokens(
        self,
        user_id: UUID,
        amount: int,
        admin_id: UUID,
        note: str,
        idempotency_key: str,
    ) -> bool: ...


class SupabaseTokenStore:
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

    def _rpc(self, function_name: str, payload: dict[str, Any]) -> list[dict[str, Any]]:
        url = f"{self._base_url}/rest/v1/rpc/{function_name}"
        if self._client is not None:
            response = self._client.post(url, json=payload, headers=self._headers)
        else:
            with httpx.Client(timeout=self._timeout) as client:
                response = client.post(url, json=payload, headers=self._headers)
        response.raise_for_status()
        data = response.json()
        return data if isinstance(data, list) else [data]

    def get_balance(
        self,
        user_id: UUID,
        free_allowance: int,
        premium_allowance: int,
        window_hours: int,
    ) -> dict[str, Any] | None:
        rows = self._rpc(
            "get_token_balance",
            {
                "p_user_id": str(user_id),
                "p_free_allowance": free_allowance,
                "p_premium_allowance": premium_allowance,
                "p_window_hours": window_hours,
            },
        )
        return rows[0] if rows else None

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
        rows = self._rpc(
            "consume_tokens",
            {
                "p_user_id": str(user_id),
                "p_cost": cost,
                "p_idempotency_key": idempotency_key,
                "p_reason": reason,
                "p_analysis_id": str(analysis_id) if analysis_id is not None else None,
                "p_free_allowance": free_allowance,
                "p_premium_allowance": premium_allowance,
                "p_window_hours": window_hours,
            },
        )
        return rows[0]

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
        rows = self._rpc(
            "refund_tokens",
            {
                "p_user_id": str(user_id),
                "p_debit_id": str(debit_id),
                "p_idempotency_key": idempotency_key,
                "p_reason": reason,
                "p_note": note,
                "p_free_allowance": free_allowance,
                "p_premium_allowance": premium_allowance,
                "p_window_hours": window_hours,
            },
        )
        return rows[0]

    def count_recent_analyses(
        self,
        user_id: UUID,
        window_hours: int,
    ) -> dict[str, Any]:
        rows = self._rpc(
            "count_recent_analyses",
            {
                "p_user_id": str(user_id),
                "p_window_hours": window_hours,
            },
        )
        return rows[0]

    def latest_debit(self, user_id: UUID, analysis_id: UUID, reason: str) -> UUID | None:
        url = f"{self._base_url}/rest/v1/token_ledger"
        params = {
            "user_id": f"eq.{user_id}",
            "analysis_id": f"eq.{analysis_id}",
            "reason": f"eq.{reason}",
            "delta": "lt.0",
            "select": "id",
            "order": "created_at.desc",
            "limit": "1",
        }
        if self._client is not None:
            response = self._client.get(url, params=params, headers=self._headers)
        else:
            with httpx.Client(timeout=self._timeout) as client:
                response = client.get(url, params=params, headers=self._headers)
        response.raise_for_status()
        rows = response.json()
        return UUID(str(rows[0]["id"])) if rows else None

    def grant_tokens(
        self,
        user_id: UUID,
        amount: int,
        admin_id: UUID,
        note: str,
        idempotency_key: str,
    ) -> bool:
        """Add the tokens once per key; return False when this key was used before."""
        url = f"{self._base_url}/rest/v1/token_ledger"
        payload = {
            "user_id": str(user_id),
            "delta": amount,
            "reason": "admin_grant",
            "idempotency_key": idempotency_key,
            "created_by": str(admin_id),
            "note": note,
        }
        if self._client is not None:
            response = self._client.post(url, json=payload, headers=self._headers)
        else:
            with httpx.Client(timeout=self._timeout) as client:
                response = client.post(url, json=payload, headers=self._headers)
        if response.status_code == 409 and response.json().get("code") == UNIQUE_VIOLATION:
            return False
        response.raise_for_status()
        return True


class TokenService:
    def __init__(self, store: TokenStore) -> None:
        self._store = store
        self._free_allowance = get_plan_limits("free").tokens_per_24h
        self._premium_allowance = get_plan_limits("premium").tokens_per_24h
        self._window_hours = int(get_limits()["rolling_window_hours"])

    def get_balance(self, user_id: UUID) -> TokenBalance:
        row = self._store.get_balance(
            user_id=user_id,
            free_allowance=self._free_allowance,
            premium_allowance=self._premium_allowance,
            window_hours=self._window_hours,
        )
        if row is None:
            raise AppError(
                404,
                "USER_NOT_FOUND",
                "Account not found.",
                "Sign in again and retry.",
            )
        allowance = int(row["allowance"])
        tokens_left = int(row["tokens_left"])
        return TokenBalance(
            plan=row["effective_plan"],
            allowance=allowance,
            tokens_left=tokens_left,
            resets_at=_parse_timestamp(row["resets_at"]),
            warning=should_warn_tokens(tokens_left, allowance),
        )

    def consume(
        self,
        user_id: UUID,
        cost: int,
        idempotency_key: str,
        reason: str,
        analysis_id: UUID | None = None,
    ) -> TokenSpendResult:
        if cost <= 0:
            raise ValueError("cost must be positive.")
        if not idempotency_key.strip():
            raise ValueError("idempotency_key must not be empty.")

        row = self._store.consume_tokens(
            user_id=user_id,
            cost=cost,
            idempotency_key=idempotency_key,
            reason=reason,
            analysis_id=analysis_id,
            free_allowance=self._free_allowance,
            premium_allowance=self._premium_allowance,
            window_hours=self._window_hours,
        )
        resets_at = _parse_timestamp(row["resets_at"])
        error_code = row["error_code"]
        if not row["ok"]:
            if error_code == "SUSPENDED_ACCOUNT":
                message = load_messages()["status"]["SUSPENDED_ACCOUNT"]
                raise AppError(403, "SUSPENDED_ACCOUNT", message, "Contact support for help.")
            if error_code == "USER_NOT_FOUND":
                raise AppError(
                    404,
                    "USER_NOT_FOUND",
                    "Account not found.",
                    "Sign in again and retry.",
                )
            extra = {"resets_at": resets_at.isoformat() if resets_at is not None else None}
            raise AppError(
                402,
                "TOKENS_EXHAUSTED",
                "Not enough tokens left for this action.",
                "Wait until your tokens refill or upgrade to Premium.",
                extra=extra,
            )

        ledger_id = UUID(str(row["ledger_id"])) if row["ledger_id"] is not None else None
        return TokenSpendResult(
            ok=True,
            charged=bool(row["charged"]),
            duplicate=bool(row["duplicate"]),
            ledger_id=ledger_id,
            tokens_left=int(row["tokens_left"]),
            resets_at=resets_at,
        )

    def refund(
        self,
        user_id: UUID,
        debit_id: UUID,
        idempotency_key: str,
        reason: str = "refund",
        note: str | None = None,
    ) -> TokenRefundResult:
        if not idempotency_key.strip():
            raise ValueError("idempotency_key must not be empty.")

        row = self._store.refund_tokens(
            user_id=user_id,
            debit_id=debit_id,
            idempotency_key=idempotency_key,
            reason=reason,
            note=note,
            free_allowance=self._free_allowance,
            premium_allowance=self._premium_allowance,
            window_hours=self._window_hours,
        )
        if not row["ok"]:
            if row["error_code"] == "USER_NOT_FOUND":
                raise AppError(
                    404,
                    "USER_NOT_FOUND",
                    "Account not found.",
                    "Sign in again and retry.",
                )
            raise AppError(
                400,
                "INVALID_DEBIT",
                "The specified debit cannot be refunded.",
                "Check the ledger entry and try again.",
            )

        ledger_id = UUID(str(row["ledger_id"])) if row["ledger_id"] is not None else None
        return TokenRefundResult(
            ok=True,
            refunded=bool(row["refunded"]),
            duplicate=bool(row["duplicate"]),
            ledger_id=ledger_id,
            tokens_left=int(row["tokens_left"]),
            resets_at=_parse_timestamp(row["resets_at"]),
        )

    def check_analysis_limit(
        self,
        user_id: UUID,
        plan: str,
        premium_until: datetime | None,
        now: datetime | None = None,
    ) -> AnalysisQuota:
        current = now if now is not None else datetime.now(UTC)
        resolved = effective_plan(plan, premium_until, current)
        limit = get_plan_limits(resolved).analyses_per_24h
        row = self._store.count_recent_analyses(user_id=user_id, window_hours=self._window_hours)
        used = int(row["analysis_count"])
        oldest = _parse_timestamp(row["oldest_created_at"])
        available = used < limit
        next_available_at = (
            oldest + timedelta(hours=self._window_hours)
            if not available and oldest is not None
            else None
        )
        return AnalysisQuota(
            plan=resolved,
            limit=limit,
            used=used,
            available=available,
            next_available_at=next_available_at,
        )

    def require_analysis_slot(
        self,
        user_id: UUID,
        plan: str,
        premium_until: datetime | None,
        now: datetime | None = None,
    ) -> AnalysisQuota:
        current = now if now is not None else datetime.now(UTC)
        quota = self.check_analysis_limit(user_id, plan, premium_until, current)
        if not quota.available:
            time_left = (
                format_duration(quota.next_available_at - current)
                if quota.next_available_at is not None
                else f"{self._window_hours} h 0 min"
            )
            if quota.plan == "free":
                message = load_messages()["status"]["FREE_LIMIT_REACHED"].format(
                    time_left=time_left
                )
                fix = "Wait for your next slot or upgrade to Premium for 3 analyses per day."
            else:
                message = (
                    f"You have used your {quota.limit} analyses for today. "
                    f"The next one is available in {time_left}."
                )
                fix = "Wait until an earlier analysis leaves the 24-hour window."
            extra = {
                "next_available_at": (
                    quota.next_available_at.isoformat()
                    if quota.next_available_at is not None
                    else None
                )
            }
            raise AppError(429, "ANALYSIS_LIMIT_REACHED", message, fix, extra=extra)
        return quota

    def refund_stale_debit(self, user_id: UUID, analysis_id: UUID, reason: str) -> None:
        """Return the tokens of a run that stopped without reaching its own refund."""
        debit_id = self._store.latest_debit(user_id, analysis_id, reason)
        if debit_id is not None:
            self.refund(
                user_id=user_id,
                debit_id=debit_id,
                idempotency_key=f"refund:stale:{debit_id}",
                reason=f"{reason}_stale",
            )

    def grant_tokens(
        self,
        user_id: UUID,
        amount: int,
        admin_id: UUID,
        note: str,
        idempotency_key: str,
    ) -> tuple[TokenBalance, bool]:
        if amount < 1 or amount > 200:
            raise ValueError("amount must be between 1 and 200.")
        granted = self._store.grant_tokens(
            user_id=user_id,
            amount=amount,
            admin_id=admin_id,
            note=note,
            idempotency_key=idempotency_key,
        )
        return self.get_balance(user_id), granted
