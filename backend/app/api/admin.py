import contextlib
import threading
from datetime import UTC, datetime, timedelta
from typing import Any, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, Header, Request

from app.api.analyses import require_idempotency_key
from app.core.auth import AuthenticatedUser, AuthRepository, ProfileRecord
from app.core.errors import AppError
from app.core.roles import limit_reads, require_admin
from app.schemas.admin import AdminCreateRequest
from app.schemas.phase8 import PaymentRejectRequest, TokenGrantRequest
from app.services.admin import ANALYTICS_RANGE_DAYS, AdminRepository
from app.services.notifications import send_admin_welcome, send_payment_email
from app.services.payment_review import list_flagged_requests
from app.services.payments import PaymentRepository, already_reviewed_error
from app.services.plans import effective_plan
from app.services.tokens import TokenService

router = APIRouter(prefix="/api/v1/admin", tags=["admin"], dependencies=[Depends(limit_reads)])
_APPROVAL_LOCK = threading.Lock()


@router.get("/payments")
def list_payments(
    request: Request,
    _admin: AuthenticatedUser = Depends(require_admin),  # noqa: B008
) -> list[dict[str, Any]]:
    return list_flagged_requests(
        request.app.state.payment_repo,
        request.app.state.admin_repo.list_user_emails(),
    )


def _get_pending_payment(payment_repo: PaymentRepository, request_id: UUID) -> dict[str, Any]:
    payment = payment_repo.get_request(request_id)
    if payment is None:
        raise AppError(404, "NOT_FOUND", "Payment request not found.", "Check the request ID.")
    if payment.get("status") != "pending":
        raise already_reviewed_error()
    return payment


def _finish_review(
    request: Request,
    admin: AuthenticatedUser,
    payment: dict[str, Any],
    details: dict[str, Any],
    premium_until: datetime | None = None,
) -> None:
    """Audit the decision, then email the user about it."""
    admin_repo: AdminRepository = request.app.state.admin_repo
    user_id = UUID(str(payment["user_id"]))
    admin_repo.log_action(
        admin_id=admin.id,
        action=f"payment_{payment['status']}",
        target_user=user_id,
        details={"request_id": str(payment["id"]), **details},
    )
    recipient = admin_repo.get_user_email(user_id)
    if recipient:
        send_payment_email(
            request.app.state.outbox_service,
            payment,
            recipient=recipient,
            premium_until=premium_until,
            settings=request.app.state.settings,
        )


@router.post("/payments/{request_id}/approve")
def approve_payment(
    request: Request,
    request_id: UUID,
    admin: AuthenticatedUser = Depends(require_admin),  # noqa: B008
) -> dict[str, Any]:
    settings = request.app.state.settings
    payment_repo: PaymentRepository = request.app.state.payment_repo
    admin_repo: AdminRepository = request.app.state.admin_repo
    auth_repo: AuthRepository = request.app.state.auth_repo

    # Two approvals at once would both start from the same end date and lose 30 days.
    with _APPROVAL_LOCK:
        payment = _get_pending_payment(payment_repo, request_id)
        user_id = UUID(str(payment["user_id"]))
        now = datetime.now(UTC)
        profile = ProfileRecord.from_row(auth_repo.get_profile(user_id) or {"id": user_id})
        # Paying before the current month ends must not shorten the time already paid for.
        still_premium = effective_plan(profile.plan, profile.premium_until, now) == "premium"
        start = profile.premium_until if still_premium else now
        premium_until = start + timedelta(days=settings.PAYMENT_DURATION_DAYS)

        updated = payment_repo.review_request(
            request_id,
            {"status": "approved", "reviewed_by": str(admin.id), "reviewed_at": now.isoformat()},
        )
        try:
            admin_repo.update_user_profile(
                user_id,
                {"plan": "premium", "premium_until": premium_until.isoformat()},
            )
        except Exception:
            # The user did not get the plan, so the payment must stay open for another try.
            with contextlib.suppress(Exception):
                payment_repo.reopen_request(request_id)
            raise
    _finish_review(
        request, admin, updated, {"premium_until": premium_until.isoformat()}, premium_until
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
    _get_pending_payment(payment_repo, request_id)
    updated = payment_repo.review_request(
        request_id,
        {
            "status": "rejected",
            "reject_reason": body.reason,
            "reviewed_by": str(admin.id),
            "reviewed_at": datetime.now(UTC).isoformat(),
        },
    )
    _finish_review(request, admin, updated, {"reason": body.reason})
    return updated


@router.get("/users")
def list_users(
    request: Request,
    _admin: AuthenticatedUser = Depends(require_admin),  # noqa: B008
) -> list[dict[str, Any]]:
    admin_repo: AdminRepository = request.app.state.admin_repo
    emails = admin_repo.list_user_emails()
    return [{**user, "email": emails.get(str(user["id"]))} for user in admin_repo.list_users()]


@router.get("/users/{user_id}")
def get_user_detail(
    request: Request,
    user_id: UUID,
    _admin: AuthenticatedUser = Depends(require_admin),  # noqa: B008
) -> dict[str, Any]:
    """Usage count and payments only; the user's data is never shown to an admin."""
    return {
        "analyses_total": request.app.state.admin_repo.count_analyses(user_id),
        "payments": request.app.state.payment_repo.list_by_user(user_id),
    }


def _change_account(
    request: Request,
    admin: AuthenticatedUser,
    user_id: UUID,
    fields: dict[str, Any],
    action: str,
) -> dict[str, Any]:
    admin_repo: AdminRepository = request.app.state.admin_repo
    updated = admin_repo.update_user_profile(user_id, fields)
    admin_repo.log_action(admin_id=admin.id, action=action, target_user=user_id, details={})
    return updated


@router.post("/users/{user_id}/suspend")
def suspend_user(
    request: Request,
    user_id: UUID,
    admin: AuthenticatedUser = Depends(require_admin),  # noqa: B008
) -> dict[str, Any]:
    # Nobody can suspend themselves, so at least one admin always keeps access.
    if user_id == admin.id:
        raise AppError(
            400,
            "CANNOT_SUSPEND_SELF",
            "You cannot suspend your own account.",
            "Ask another admin to do it.",
        )
    return _change_account(request, admin, user_id, {"status": "suspended"}, "user_suspended")


@router.post("/users/{user_id}/reactivate")
def reactivate_user(
    request: Request,
    user_id: UUID,
    admin: AuthenticatedUser = Depends(require_admin),  # noqa: B008
) -> dict[str, Any]:
    return _change_account(request, admin, user_id, {"status": "active"}, "user_reactivated")


@router.post("/users/{user_id}/downgrade")
def downgrade_user(
    request: Request,
    user_id: UUID,
    admin: AuthenticatedUser = Depends(require_admin),  # noqa: B008
) -> dict[str, Any]:
    return _change_account(
        request, admin, user_id, {"plan": "free", "premium_until": None}, "user_downgraded"
    )


@router.post("/admins", status_code=201)
def create_admin(
    request: Request,
    body: AdminCreateRequest,
    admin: AuthenticatedUser = Depends(require_admin),  # noqa: B008
) -> dict[str, Any]:
    admin_repo: AdminRepository = request.app.state.admin_repo
    created = admin_repo.create_admin(
        email=body.email, name=body.name, password=body.initial_password
    )
    admin_repo.log_action(
        admin_id=admin.id,
        action="admin_created",
        target_user=UUID(str(created["id"])),
        details={},
    )
    send_admin_welcome(
        request.app.state.outbox_service,
        recipient=body.email,
        user_id=str(created["id"]),
        settings=request.app.state.settings,
    )
    return created


@router.post("/tokens/grant")
def grant_tokens(
    request: Request,
    body: TokenGrantRequest,
    idempotency_key: str | None = Header(default=None, alias="Idempotency-Key"),
    admin: AuthenticatedUser = Depends(require_admin),  # noqa: B008
) -> dict[str, Any]:
    key = require_idempotency_key(idempotency_key)
    token_service: TokenService = request.app.state.token_service
    admin_repo: AdminRepository = request.app.state.admin_repo
    balance, granted = token_service.grant_tokens(
        user_id=body.user_id,
        amount=body.amount,
        admin_id=admin.id,
        note=body.reason,
        idempotency_key=f"admin_grant:{key}:{body.amount}",
    )
    if granted:
        admin_repo.log_action(
            admin_id=admin.id,
            action="tokens_granted",
            target_user=body.user_id,
            details={"amount": body.amount, "reason": body.reason},
        )
    return {
        "tokens_left": balance.tokens_left,
        "allowance": balance.allowance,
    }


@router.get("/analytics")
def get_analytics(
    request: Request,
    period: Literal["7d", "30d", "12m"] = "30d",
    _admin: AuthenticatedUser = Depends(require_admin),  # noqa: B008
) -> dict[str, Any]:
    admin_repo: AdminRepository = request.app.state.admin_repo
    return admin_repo.get_analytics_summary(
        request.app.state.settings.APP_TIMEZONE, ANALYTICS_RANGE_DAYS[period]
    )


@router.get("/audit-log")
def get_audit_log(
    request: Request,
    _admin: AuthenticatedUser = Depends(require_admin),  # noqa: B008
) -> list[dict[str, Any]]:
    admin_repo: AdminRepository = request.app.state.admin_repo
    return admin_repo.list_audit_log()
