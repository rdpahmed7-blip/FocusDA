import json
import math
from dataclasses import dataclass
from datetime import UTC, datetime
from functools import lru_cache
from pathlib import Path
from typing import Any, Literal

SHARED_DIR = Path(__file__).resolve().parents[3] / "shared"
PLANS_CONFIG_PATH = SHARED_DIR / "config" / "plans.json"
TOKEN_COSTS_PATH = SHARED_DIR / "config" / "token_costs.json"
MESSAGES_PATH = SHARED_DIR / "content" / "messages.json"

PlanName = Literal["free", "premium"]


@dataclass(frozen=True)
class PlanLimits:
    name: PlanName
    price_pkr: int
    tokens_per_24h: int
    analyses_per_24h: int
    retention_hours: int
    history_enabled: bool
    train_time_budget_seconds: int


@dataclass(frozen=True)
class LaunchOffer:
    price_pkr: int
    places: int
    hold_hours: int


@lru_cache(maxsize=1)
def _load_plans_config() -> dict[str, Any]:
    with PLANS_CONFIG_PATH.open("r", encoding="utf-8") as handle:
        return json.load(handle)


@lru_cache(maxsize=1)
def _load_token_costs() -> dict[str, Any]:
    with TOKEN_COSTS_PATH.open("r", encoding="utf-8") as handle:
        return json.load(handle)


@lru_cache(maxsize=1)
def load_messages() -> dict[str, Any]:
    with MESSAGES_PATH.open("r", encoding="utf-8") as handle:
        return json.load(handle)


def get_limits() -> dict[str, Any]:
    return _load_plans_config()["limits"]


def get_launch_offer() -> LaunchOffer:
    return LaunchOffer(**_load_plans_config()["plans"]["premium"]["launch_offer"])


def effective_plan(
    plan: str,
    premium_until: datetime | None,
    now: datetime | None = None,
) -> PlanName:
    current = now if now is not None else datetime.now(UTC)
    if current.tzinfo is None:
        current = current.replace(tzinfo=UTC)
    if plan == "premium" and premium_until is not None:
        expiry = (
            premium_until if premium_until.tzinfo is not None else premium_until.replace(tzinfo=UTC)
        )
        if expiry > current:
            return "premium"
    return "free"


def get_plan_limits(
    plan: str,
    premium_until: datetime | None = None,
    now: datetime | None = None,
) -> PlanLimits:
    resolved = (
        effective_plan(plan, premium_until, now)
        if premium_until is not None
        else ("premium" if plan == "premium" else "free")
    )
    raw = _load_plans_config()["plans"][resolved]
    return PlanLimits(
        name=resolved,
        price_pkr=int(raw["price_pkr"]),
        tokens_per_24h=int(raw["tokens_per_24h"]),
        analyses_per_24h=int(raw["analyses_per_24h"]),
        retention_hours=int(raw["retention_hours"]),
        history_enabled=bool(raw["history_enabled"]),
        train_time_budget_seconds=int(raw["train_time_budget_seconds"]),
    )


def get_upload_cost() -> int:
    return int(_load_token_costs()["upload_and_clean"]["cost"])


def get_lookup_cost() -> int:
    return int(_load_token_costs()["lookup_table_upload"]["cost"])


def get_training_cost(row_count: int) -> int:
    if row_count <= 0:
        raise ValueError("row_count must be positive.")
    costs = _load_token_costs()
    small = costs["train_up_to_10000_rows"]
    large = costs["train_10001_to_50000_rows"]
    if row_count <= int(small["max_rows"]):
        return int(small["cost"])
    if row_count <= int(large["max_rows"]):
        return int(large["cost"])
    raise ValueError(f"row_count exceeds limit of {large['max_rows']}.")


def get_single_prediction_cost() -> int:
    return int(_load_token_costs()["predict_single"]["cost"])


def get_batch_prediction_cost(row_count: int) -> int:
    if row_count <= 0:
        raise ValueError("row_count must be positive.")
    spec = _load_token_costs()["predict_batch"]
    chunks = math.ceil(row_count / int(spec["rows_per_chunk"]))
    return max(int(spec["min_cost"]), chunks * int(spec["cost_per_chunk"]))


def get_what_if_cost(scenario_count: int) -> int:
    if scenario_count <= 0:
        raise ValueError("scenario_count must be positive.")
    return scenario_count * int(_load_token_costs()["predict_what_if"]["cost_per_scenario"])


def should_warn_tokens(tokens_left: int, allowance: int) -> bool:
    if allowance <= 0:
        return True
    threshold = float(get_limits()["token_warning_ratio"])
    return (tokens_left / allowance) <= threshold
