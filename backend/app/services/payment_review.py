from collections import Counter
from typing import Any

from app.services.offer import discounted_payment_ids
from app.services.payments import PaymentRepository, transaction_key
from app.services.plans import get_launch_offer, get_plan_limits


def list_flagged_requests(
    repo: PaymentRepository,
    emails: dict[str, str],
) -> list[dict[str, Any]]:
    """List every request with the checks an admin needs before approving."""
    rows = repo.list_all()
    id_counts = Counter(transaction_key(row["transaction_id"]) for row in rows)
    discounted_ids = discounted_payment_ids(rows)
    full_price = get_plan_limits("premium").price_pkr
    offer_price = get_launch_offer().price_pkr
    reviewed = []
    for row in rows:
        discounted = str(row["id"]) in discounted_ids
        expected = offer_price if discounted else full_price
        reviewed.append(
            {
                **row,
                "email": emails.get(str(row["user_id"])),
                "discounted": discounted,
                "expected_amount": expected,
                "duplicate_transaction_id": id_counts[transaction_key(row["transaction_id"])] > 1,
                "amount_mismatch": float(row["amount"]) != expected,
            }
        )
    return reviewed
