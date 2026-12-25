from datetime import UTC, datetime, timedelta

import pytest

from app.services.plans import (
    effective_plan,
    get_batch_prediction_cost,
    get_lookup_cost,
    get_plan_limits,
    get_single_prediction_cost,
    get_training_cost,
    get_upload_cost,
    get_what_if_cost,
    should_warn_tokens,
)


def test_effective_plan_and_expiry() -> None:
    now = datetime(2026, 12, 25, 12, 0, tzinfo=UTC)
    assert effective_plan("free", None, now) == "free"
    assert effective_plan("premium", now + timedelta(days=1), now) == "premium"
    assert effective_plan("premium", now - timedelta(seconds=1), now) == "free"
    assert effective_plan("premium", None, now) == "free"


def test_plan_limits_match_shared_config() -> None:
    now = datetime(2026, 12, 25, 12, 0, tzinfo=UTC)
    free = get_plan_limits("free")
    assert free.tokens_per_24h == 40
    assert free.analyses_per_24h == 1
    assert free.retention_hours == 3
    assert free.history_enabled is False

    premium = get_plan_limits("premium", now + timedelta(days=10), now)
    assert premium.tokens_per_24h == 300
    assert premium.analyses_per_24h == 3
    assert premium.retention_hours == 24
    assert premium.history_enabled is True
    assert premium.price_pkr == 2999

    lapsed = get_plan_limits("premium", now - timedelta(minutes=1), now)
    assert lapsed.name == "free"
    assert lapsed.tokens_per_24h == 40


def test_token_costs_match_shared_config() -> None:
    assert get_upload_cost() == 5
    assert get_lookup_cost() == 2
    assert get_training_cost(1) == 10
    assert get_training_cost(10000) == 10
    assert get_training_cost(10001) == 15
    assert get_training_cost(50000) == 15
    assert get_single_prediction_cost() == 1
    assert get_batch_prediction_cost(1) == 1
    assert get_batch_prediction_cost(500) == 1
    assert get_batch_prediction_cost(501) == 2
    assert get_batch_prediction_cost(1500) == 3
    assert get_what_if_cost(3) == 3


@pytest.mark.parametrize(
    "fn,arg",
    [
        (get_training_cost, 0),
        (get_training_cost, 50001),
        (get_batch_prediction_cost, 0),
        (get_what_if_cost, 0),
    ],
)
def test_invalid_cost_inputs_raise(fn, arg: int) -> None:
    with pytest.raises(ValueError):
        fn(arg)


def test_should_warn_tokens_at_twenty_percent() -> None:
    assert should_warn_tokens(8, 40) is True
    assert should_warn_tokens(9, 40) is False
    assert should_warn_tokens(60, 300) is True
    assert should_warn_tokens(61, 300) is False
    assert should_warn_tokens(0, 0) is True
