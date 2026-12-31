from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import UUID, uuid4

import httpx
import pytest

from app.services.offer import discounted_payment_ids, is_offer_open, next_price
from app.services.payments import PAYMENTS_PER_PAGE, SupabasePaymentRepository
from app.services.plans import get_launch_offer, get_plan_limits
from tests.test_phase8_api import _build_client

HEADERS = {"Authorization": "Bearer t"}
OFFER = get_launch_offer()
FULL_PRICE = get_plan_limits("premium").price_pkr
START = datetime.now(UTC) - timedelta(hours=6)


def _payment(minute: int, user_id: UUID | None = None, **fields: Any) -> dict[str, Any]:
    return {
        "id": str(uuid4()),
        "user_id": str(user_id or uuid4()),
        "amount": OFFER.price_pkr,
        "status": "pending",
        "created_at": (START + timedelta(minutes=minute)).isoformat(),
        "transaction_id": f"TX-{minute}",
        **fields,
    }


def _full_offer() -> list[dict[str, Any]]:
    return [_payment(minute) for minute in range(OFFER.places)]


def test_offer_values() -> None:
    assert (OFFER.price_pkr, OFFER.places, FULL_PRICE) == (999, 200, 2999)


def test_places_go_to_the_earliest_users_and_a_rejection_frees_one() -> None:
    rows = _full_offer()
    late = _payment(OFFER.places)
    # The database lists the newest first.
    assert late["id"] not in discounted_payment_ids([late, *reversed(rows)])
    assert is_offer_open(rows[:-1])
    assert not is_offer_open(rows)
    assert next_price(rows, uuid4()) == FULL_PRICE

    rows[0]["status"] = "rejected"
    assert is_offer_open(rows)
    assert late["id"] in discounted_payment_ids([*rows, late])


@pytest.mark.parametrize("status", ["pending", "approved"])
def test_only_the_first_payment_is_discounted(status: str) -> None:
    user_id = uuid4()
    assert next_price([], user_id) == OFFER.price_pkr
    first = _payment(0, user_id, status=status)
    renewal = _payment(1, user_id)
    assert next_price([first], user_id) == FULL_PRICE
    assert discounted_payment_ids([first, renewal]) == {first["id"]}


def test_a_rejected_first_payment_can_be_sent_again() -> None:
    user_id = uuid4()
    rejected = _payment(0, user_id, status="rejected")
    assert next_price([rejected], user_id) == OFFER.price_pkr
    again = _payment(1, user_id)
    assert discounted_payment_ids([rejected, again]) == {again["id"]}


def test_unapproved_payments_hold_a_place_for_a_limited_time() -> None:
    # Made-up payments from long ago, which no admin has looked at yet.
    long_ago = -60 * OFFER.hold_hours
    old = [_payment(long_ago - minute) for minute in range(OFFER.places)]
    assert is_offer_open(old)

    buyer = _payment(0)
    assert buyer["id"] in discounted_payment_ids([*old, buyer])
    # Approving the old ones later must not take back the price the buyer was shown.
    reviewed_at = (START + timedelta(hours=1)).isoformat()
    approved = [{**row, "status": "approved", "reviewed_at": reviewed_at} for row in old]
    assert buyer["id"] in discounted_payment_ids([*approved, buyer])
    assert not is_offer_open(approved)
    late = _payment(120)
    assert late["id"] not in discounted_payment_ids([*approved, late])


def test_full_price_users_take_no_place() -> None:
    user_id = uuid4()
    paid = _payment(0, user_id, amount=FULL_PRICE, status="approved")
    assert discounted_payment_ids([paid, _payment(1, user_id)]) == set()


def test_a_mistyped_first_amount_is_checked_against_the_offer() -> None:
    client, uid, deps = _build_client(role="admin", aal="aal2")
    deps["payment_repo"].create_request(user_id=uid, name="A", amount=99, transaction_id="TX-1")
    [row] = client.get("/api/v1/admin/payments", headers=HEADERS).json()
    assert row["expected_amount"] == OFFER.price_pkr
    assert row["amount_mismatch"] is True


def test_visitors_learn_only_whether_places_are_left() -> None:
    client, _, deps = _build_client()
    assert client.get("/api/v1/payments/offer").json() == {"open": True}
    full_client, _, deps = _build_client()
    deps["payment_repo"].rows = {row["id"]: row for row in _full_offer()}
    assert full_client.get("/api/v1/payments/offer").json() == {"open": False}


def test_offer_status_is_remembered_between_visitors(monkeypatch: pytest.MonkeyPatch) -> None:
    client, _, deps = _build_client()
    client.get("/api/v1/payments/offer")
    monkeypatch.setattr(deps["payment_repo"], "list_all", lambda: pytest.fail("asked again"))
    assert client.get("/api/v1/payments/offer").json() == {"open": True}


def test_price_needs_a_login_and_follows_the_user() -> None:
    client, uid, deps = _build_client()
    path = "/api/v1/payments/price"
    assert client.get(path).status_code == 401
    assert client.get(path, headers=HEADERS).json() == {"amount": OFFER.price_pkr}
    deps["payment_repo"].create_request(
        user_id=uid, name="A", amount=OFFER.price_pkr, transaction_id="TX-1"
    )
    assert client.get(path, headers=HEADERS).json() == {"amount": FULL_PRICE}


def test_admin_sees_the_expected_amount_of_each_payment() -> None:
    client, uid, deps = _build_client(role="admin", aal="aal2")
    repo = deps["payment_repo"]
    for number, amount in enumerate([OFFER.price_pkr, OFFER.price_pkr, FULL_PRICE]):
        repo.create_request(user_id=uid, name="A", amount=amount, transaction_id=f"TX-{number}")
    rows = client.get("/api/v1/admin/payments", headers=HEADERS).json()
    assert [row["discounted"] for row in rows] == [True, False, False]
    assert [row["expected_amount"] for row in rows] == [OFFER.price_pkr, FULL_PRICE, FULL_PRICE]
    assert [row["amount_mismatch"] for row in rows] == [False, True, False]


def test_every_page_of_payments_is_read() -> None:
    total = PAYMENTS_PER_PAGE + 5

    def handler(request: httpx.Request) -> httpx.Response:
        start = int(request.url.params["offset"])
        end = min(start + int(request.url.params["limit"]), total)
        return httpx.Response(200, json=[{"id": number} for number in range(start, end)])

    client = httpx.Client(transport=httpx.MockTransport(handler))
    repo = SupabasePaymentRepository("https://db.example", "secret", client=client)
    assert [row["id"] for row in repo.list_all()] == list(range(total))
