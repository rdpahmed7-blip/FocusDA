from typing import Any

from fastapi import APIRouter, Depends, Request

from app.core.auth import AuthenticatedUser
from app.core.rate_limit import enforce_rate_limit
from app.core.roles import require_verified_user
from app.schemas.phase8 import PaymentSubmitRequest
from app.services.offer import OfferStatus, next_price
from app.services.payments import PaymentRepository, submit_payment_request

router = APIRouter(prefix="/api/v1/payments", tags=["payments"])


@router.post("", status_code=201)
def create_payment(
    request: Request,
    body: PaymentSubmitRequest,
    user: AuthenticatedUser = Depends(require_verified_user),  # noqa: B008
) -> dict[str, Any]:
    enforce_rate_limit(request, "payment_submit", str(user.id))
    payment_repo: PaymentRepository = request.app.state.payment_repo
    return submit_payment_request(
        payment_repo,
        user_id=user.id,
        name=body.name,
        amount=body.amount,
        transaction_id=body.transaction_id,
    )


@router.get("/offer")
def get_offer(request: Request) -> dict[str, bool]:
    """Public, so it only says whether places are left; the count is for admins."""
    status: OfferStatus = request.app.state.offer_status
    return {"open": status.is_open(request.app.state.payment_repo)}


@router.get("/price")
def get_my_price(
    request: Request,
    user: AuthenticatedUser = Depends(require_verified_user),  # noqa: B008
) -> dict[str, int]:
    payment_repo: PaymentRepository = request.app.state.payment_repo
    return {"amount": next_price(payment_repo.list_all(), user.id)}


@router.get("/mine")
def list_my_payments(
    request: Request,
    user: AuthenticatedUser = Depends(require_verified_user),  # noqa: B008
) -> list[dict[str, Any]]:
    payment_repo: PaymentRepository = request.app.state.payment_repo
    return payment_repo.list_by_user(user.id)
