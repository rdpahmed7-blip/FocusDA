import threading
import time
from collections.abc import Iterable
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


def discounted_payment_ids(rows: Iterable[dict[str, Any]]) -> set[str]:
    """Return the payments that hold a place in the launch offer.

    Places follow from the payments alone, so a rejected payment frees its place by itself.
    """
    full_price = get_plan_limits("premium").price_pkr
    # A lower amount still claims a place, so a typing mistake is checked against the offer.
    claims = [
        str(row["id"])
        for row in _first_payments(rows).values()
        if float(row["amount"]) < full_price
    ]
    return set(claims[: get_launch_offer().places])


def is_offer_open(rows: Iterable[dict[str, Any]]) -> bool:
    return len(discounted_payment_ids(rows)) < get_launch_offer().places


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
