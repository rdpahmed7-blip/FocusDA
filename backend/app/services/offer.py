import threading
import time
from collections.abc import Iterable
from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import UUID

from app.services.payments import PaymentRepository
from app.services.plans import get_launch_offer, get_plan_limits

STATUS_CACHE_SECONDS = 60


def _first_payments(rows: Iterable[dict[str, Any]]) -> dict[str, dict[str, Any]]:
    """Return each user's earliest payment that was not rejected, oldest first."""
    first: dict[str, dict[str, Any]] = {}
    for row in sorted(rows, key=lambda row: (row["created_at"], row["id"])):
        if row["status"] != "rejected":
            first.setdefault(str(row["user_id"]), row)
    return first


def _holds_place(claim: dict[str, Any], at: datetime) -> bool:
    """Tell whether a claim kept a place from others at that time.

    An unapproved claim keeps it for a limited time only, so that made-up payments cannot use up
    the offer.
    """
    if claim["status"] == "approved":
        # A payment approved by hand in the database has no review time.
        approved_at = claim.get("reviewed_at") or claim["created_at"]
        if datetime.fromisoformat(approved_at) <= at:
            return True
    hold = timedelta(hours=get_launch_offer().hold_hours)
    return datetime.fromisoformat(claim["created_at"]) > at - hold


def _discounted_payments(rows: Iterable[dict[str, Any]]) -> list[dict[str, Any]]:
    """Return the payments made while a place was free, oldest first.

    Each one is judged by the time it was sent, so a user keeps the price that was shown.
    """
    offer = get_launch_offer()
    full_price = get_plan_limits("premium").price_pkr
    discounted: list[dict[str, Any]] = []
    for row in _first_payments(rows).values():
        # A lower amount still claims a place, so a typing mistake is checked against the offer.
        if float(row["amount"]) >= full_price:
            continue
        sent_at = datetime.fromisoformat(row["created_at"])
        if sum(_holds_place(claim, sent_at) for claim in discounted) < offer.places:
            discounted.append(row)
    return discounted


def discounted_payment_ids(rows: Iterable[dict[str, Any]]) -> set[str]:
    """Return the payments that get the launch price.

    Places follow from the payments alone, so a rejected payment frees its place by itself.
    """
    return {str(row["id"]) for row in _discounted_payments(rows)}


def is_offer_open(rows: Iterable[dict[str, Any]]) -> bool:
    now = datetime.now(UTC)
    taken = sum(_holds_place(claim, now) for claim in _discounted_payments(rows))
    return taken < get_launch_offer().places


def next_price(rows: list[dict[str, Any]], user_id: UUID) -> int:
    """Return what the user pays for the next 30 days; only a first payment is discounted."""
    if str(user_id) not in _first_payments(rows) and is_offer_open(rows):
        return get_launch_offer().price_pkr
    return get_plan_limits("premium").price_pkr


class OfferStatus:
    """Answers visitors from memory, so that public traffic cannot flood the database."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._open = True
        self._valid_until = 0.0

    def is_open(self, repo: PaymentRepository) -> bool:
        with self._lock:
            if time.monotonic() >= self._valid_until:
                self._open = is_offer_open(repo.list_all())
                self._valid_until = time.monotonic() + STATUS_CACHE_SECONDS
            return self._open
