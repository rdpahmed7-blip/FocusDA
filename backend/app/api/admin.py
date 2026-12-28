from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, Request

from app.core.auth import AuthenticatedUser
from app.core.errors import AppError
from app.core.roles import require_admin
from app.schemas.phase8 import PaymentRejectRequest, TokenGrantRequest
from app.services.admin import AdminRepository
from app.services.email import EmailOutboxService
from app.services.email.outbox import render_email_template
from app.services.payments import PaymentRepository
from app.services.tokens import TokenService

router = APIRouter(prefix="/api/v1/admin", tags=["admin"])


@router.get("/payments")
def list_payments(
    request: Request,
    _admin: AuthenticatedUser = Depends(require_admin),  # noqa: B008
) -> list[dict[str, Any]]:
    payment_repo: PaymentRepository = request.app.state.payment_repo
    return payment_repo.list_all()


@router.post("/payments/{request_id}/approve")
def approve_payment(
    request: Request,
    request_id: UUID,
    admin: AuthenticatedUser = Depends(require_admin),  # noqa: B008
) -> dict[str, Any]:
    settings = request.app.state.settings
    payment_repo: PaymentRepository = request.app.state.payment_repo
    admin_repo: AdminRepository = request.app.state.admin_repo
    outbox_service: EmailOutboxService = request.app.state.outbox_service

    payment = payment_repo.get_request(request_id)
    if payment is None:
        raise AppError(404, "NOT_FOUND", "Payment request not found.", "Check the request ID.")
    if payment.get("status") != "pending":
        raise AppError(
            409,
            "ALREADY_REVIEWED",
            "This payment request has already been reviewed.",
            "Refresh the payments list.",
        )

    now = datetime.now(UTC)
    premium_until = now + timedelta(days=settings.PAYMENT_DURATION_DAYS)
    target_user_id = UUID(str(payment["user_id"]))

    updated = payment_repo.update_request(
        request_id,
        {
            "status": "approved",
            "reviewed_by": str(admin.id),
            "reviewed_at": now.isoformat(),
        },
    )
    admin_repo.update_user_profile(
        target_user_id,
        {"plan": "premium", "premium_until": premium_until.isoformat()},
    )
    admin_repo.log_action(
        admin_id=admin.id,
        action="payment_approved",
        target_user=target_user_id,
        details={"request_id": str(request_id), "premium_until": premium_until.isoformat()},
    )

    recipient = admin_repo.get_user_email(target_user_id)
    if recipient:
        html_body, text_body = render_email_template(
            "payment_approved",
            {"premium_until": premium_until.strftime("%Y-%m-%d")},
        )
        outbox_service.send_templated(
            template="payment_approved",
            recipient=recipient,
            idempotency_key=f"payment_approved:{request_id}",
            html=html_body,
            text=text_body,
        )

    return updated


@router.post("/payments/{request_id}/reject")
def reject_payment(
    request: Request,
    request_id: UUID,
    body: PaymentRejectRequest,
    admin: AuthenticatedUser = Depends(require_admin),  # noqa: B008
) -> dict[str, Any]:
    payment_repo: PaymentRepository = request.app.state.payment_repo
    admin_repo: AdminRepository = request.app.state.admin_repo
    outbox_service: EmailOutboxService = request.app.state.outbox_service

    payment = payment_repo.get_request(request_id)
    if payment is None:
        raise AppError(404, "NOT_FOUND", "Payment request not found.", "Check the request ID.")
    if payment.get("status") != "pending":
        raise AppError(
            409,
            "ALREADY_REVIEWED",
            "This payment request has already been reviewed.",
            "Refresh the payments list.",
        )

    now = datetime.now(UTC)
    target_user_id = UUID(str(payment["user_id"]))
    updated = payment_repo.update_request(
        request_id,
        {
            "status": "rejected",
            "reject_reason": body.reason.strip(),
            "reviewed_by": str(admin.id),
            "reviewed_at": now.isoformat(),
        },
    )
    admin_repo.log_action(
        admin_id=admin.id,
        action="payment_rejected",
        target_user=target_user_id,
        details={"request_id": str(request_id), "reason": body.reason.strip()},
    )

    recipient = admin_repo.get_user_email(target_user_id)
    if recipient:
        html_body, text_body = render_email_template(
            "payment_rejected",
            {"reason": body.reason.strip()},
        )
        outbox_service.send_templated(
            template="payment_rejected",
            recipient=recipient,
            idempotency_key=f"payment_rejected:{request_id}",
            html=html_body,
            text=text_body,
        )

    return updated


@router.get("/users")
def list_users(
    request: Request,
    _admin: AuthenticatedUser = Depends(require_admin),  # noqa: B008
) -> list[dict[str, Any]]:
    admin_repo: AdminRepository = request.app.state.admin_repo
    return admin_repo.list_users()


@router.post("/users/{user_id}/suspend")
def suspend_user(
    request: Request,
    user_id: UUID,
    admin: AuthenticatedUser = Depends(require_admin),  # noqa: B008
) -> dict[str, Any]:
    admin_repo: AdminRepository = request.app.state.admin_repo
    updated = admin_repo.update_user_profile(user_id, {"status": "suspended"})
    admin_repo.log_action(
        admin_id=admin.id,
        action="user_suspended",
        target_user=user_id,
        details={},
    )
    return updated


@router.post("/users/{user_id}/downgrade")
def downgrade_user(
    request: Request,
    user_id: UUID,
    admin: AuthenticatedUser = Depends(require_admin),  # noqa: B008
) -> dict[str, Any]:
    admin_repo: AdminRepository = request.app.state.admin_repo
    updated = admin_repo.update_user_profile(user_id, {"plan": "free", "premium_until": None})
    admin_repo.log_action(
        admin_id=admin.id,
        action="user_downgraded",
        target_user=user_id,
        details={},
    )
    return updated


@router.post("/tokens/grant")
def grant_tokens(
    request: Request,
    body: TokenGrantRequest,
    admin: AuthenticatedUser = Depends(require_admin),  # noqa: B008
) -> dict[str, Any]:
    token_service: TokenService = request.app.state.token_service
    admin_repo: AdminRepository = request.app.state.admin_repo
    balance = token_service.grant_tokens(
        user_id=body.user_id,
        amount=body.amount,
        admin_id=admin.id,
        note=body.reason.strip(),
    )
    admin_repo.log_action(
        admin_id=admin.id,
        action="tokens_granted",
        target_user=body.user_id,
        details={"amount": body.amount, "reason": body.reason.strip()},
    )
    return {
        "tokens_left": balance.tokens_left,
        "allowance": balance.allowance,
    }


@router.get("/analytics")
def get_analytics(
    request: Request,
    _admin: AuthenticatedUser = Depends(require_admin),  # noqa: B008
) -> dict[str, Any]:
    admin_repo: AdminRepository = request.app.state.admin_repo
    return admin_repo.get_analytics_summary()


@router.get("/audit-log")
def get_audit_log(
    request: Request,
    _admin: AuthenticatedUser = Depends(require_admin),  # noqa: B008
) -> list[dict[str, Any]]:
    admin_repo: AdminRepository = request.app.state.admin_repo
    return admin_repo.list_audit_log()
