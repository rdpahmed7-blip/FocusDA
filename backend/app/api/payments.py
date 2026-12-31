from typing import Any

from fastapi import APIRouter, Depends, Request

from app.core.auth import AuthenticatedUser
from app.core.rate_limit import enforce_rate_limit
from app.core.roles import limit_reads, require_verified_user
from app.schemas.phase8 import PaymentSubmitRequest
from app.services.offer import OfferStatus, next_price
from app.services.payments import PaymentRepository, submit_payment_request

router = APIRouter(prefix="/api/v1/payments", tags=["payments"])
OWN_PAYMENT_FIELDS = ("id", "status", "amount", "transaction_id", "created_at")


def _own_payment(row: dict[str, Any]) -> dict[str, Any]:
    """Leave out what only admins may know, such as who reviewed the payment."""
    return {name: row[name] for name in OWN_PAYMENT_FIELDS}


@router.post("", status_code=201)
def create_payment(
    request: Request,
    body: PaymentSubmitRequest,
    user: AuthenticatedUser = Depends(require_verified_user),  # noqa: B008
) -> dict[str, Any]:
    enforce_rate_limit(request, "payment_submit", str(user.id))
    payment_repo: PaymentRepository = request.app.state.payment_repo
    row = submit_payment_request(
        payment_repo,
        user_id=user.id,
        name=body.name,
        amount=body.amount,
        transaction_id=body.transaction_id,
    )
    return _own_payment(row)


@router.get("/offer")
def get_offer(request: Request) -> dict[str, bool]:
    """Public, so it only says whether places are left; the count is for admins."""
    status: OfferStatus = request.app.state.offer_status
    return {"open": status.is_open(request.app.state.payment_repo)}


@router.get("/price", dependencies=[Depends(limit_reads)])
def get_my_price(
    request: Request,
    user: AuthenticatedUser = Depends(require_verified_user),  # noqa: B008
) -> dict[str, int]:
    payment_repo: PaymentRepository = request.app.state.payment_repo
    return {"amount": next_price(payment_repo.list_all(), user.id)}


@router.get("/mine", dependencies=[Depends(limit_reads)])
def list_my_payments(
    request: Request,
    user: AuthenticatedUser = Depends(require_verified_user),  # noqa: B008
) -> list[dict[str, Any]]:
    payment_repo: PaymentRepository = request.app.state.payment_repo
    return [_own_payment(row) for row in payment_repo.list_by_user(user.id)]
