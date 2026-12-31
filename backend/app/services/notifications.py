from datetime import UTC, datetime
from typing import Any
from uuid import UUID
from zoneinfo import ZoneInfo

from app.config import Settings
from app.core.auth import AuthRepository
from app.services.email.outbox import EmailOutboxService, render_email_template
from app.services.payments import PaymentRepository
from app.services.plans import get_plan_limits

EMAIL_BY_STATUS = {"approved": "payment_approved", "rejected": "payment_rejected"}


def _parse(value: str | datetime) -> datetime:
    if isinstance(value, datetime):
        return value
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


def _format_date(value: str | datetime, timezone: str) -> str:
    local = _parse(value).astimezone(ZoneInfo(timezone))
    return f"{local.day} {local:%b %Y}"


def render_payment_email(
    payment: dict[str, Any],
    premium_until: str | datetime | None,
    settings: Settings,
) -> tuple[str, str, str]:
    """Return (template name, html, text) for a reviewed payment request."""
    template = EMAIL_BY_STATUS[payment["status"]]
    context: dict[str, Any] = {"site_url": settings.cors_origins_list[0].rstrip("/")}
    if template == "payment_approved":
        limits = get_plan_limits("premium")
        context |= {
            "start_date": _format_date(payment["reviewed_at"], settings.APP_TIMEZONE),
            "premium_until": _format_date(premium_until, settings.APP_TIMEZONE),
            "analyses": limits.analyses_per_24h,
            "retention_hours": limits.retention_hours,
        }
    else:
        context["reason"] = payment["reject_reason"]
    html_body, text_body = render_email_template(template, context)
    return template, html_body, text_body


def send_payment_email(
    outbox_service: EmailOutboxService,
    payment: dict[str, Any],
    *,
    recipient: str,
    premium_until: str | datetime | None,
    settings: Settings,
) -> None:
    template, html_body, text_body = render_payment_email(payment, premium_until, settings)
    outbox_service.send_templated(
        template=template,
        recipient=recipient,
        idempotency_key=f"{template}:{payment['id']}",
        html=html_body,
        text=text_body,
    )


def send_admin_welcome(
    outbox_service: EmailOutboxService,
    *,
    recipient: str,
    user_id: str,
    settings: Settings,
) -> None:
    html_body, text_body = render_email_template(
        "admin_welcome", {"site_url": settings.cors_origins_list[0].rstrip("/")}
    )
    outbox_service.send_templated(
        template="admin_welcome",
        recipient=recipient,
        idempotency_key=f"admin_welcome:{user_id}",
        html=html_body,
        text=text_body,
    )


def retry_due_emails(
    outbox_service: EmailOutboxService,
    payment_repo: PaymentRepository,
    auth_repo: AuthRepository,
    settings: Settings,
    now: datetime | None = None,
) -> int:
    """Resend payment emails whose retry time has passed and return how many were sent.

    The outbox stores no message body, so each email is rendered again from its payment.
    """
    sent = 0
    for row in outbox_service.list_due(now or datetime.now(UTC)):
        template, _, request_id = str(row["idempotency_key"]).partition(":")
        if template not in EMAIL_BY_STATUS.values():
            continue
        payment = payment_repo.get_request(UUID(request_id))
        if payment is None:
            continue
        profile = auth_repo.get_profile(UUID(str(payment["user_id"]))) or {}
        premium_until = profile.get("premium_until")
        if template == "payment_approved" and premium_until is None:
            # The account was downgraded after approval, so the email would be wrong.
            continue
        _, html_body, text_body = render_payment_email(payment, premium_until, settings)
        sent += outbox_service.deliver(row, html_body, text_body)["status"] == "sent"
    return sent
