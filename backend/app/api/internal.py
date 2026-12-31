import hmac

from fastapi import APIRouter, Header, Request

from app.core.errors import AppError
from app.core.rate_limit import enforce_rate_limit, visitor_address
from app.services.notifications import retry_due_emails
from app.services.plans import get_limits
from app.services.retention import RetentionRepository, run_cleanup
from app.services.storage import StorageService

router = APIRouter(prefix="/api/v1/internal", tags=["internal"])


def _verify_cleanup_secret(request: Request, provided: str | None, expected: str) -> None:
    if not provided or not hmac.compare_digest(
        provided.encode("utf-8"),
        expected.encode("utf-8"),
    ):
        enforce_rate_limit(request, "cleanup_wrong_secret", visitor_address(request))
        raise AppError(
            401,
            "INVALID_CLEANUP_SECRET",
            "Unauthorized cleanup request.",
            "Provide the valid X-Cleanup-Secret header.",
        )


@router.post("/cleanup")
def trigger_cleanup(
    request: Request,
    cleanup_secret: str | None = Header(default=None, alias="X-Cleanup-Secret"),
) -> dict[str, int]:
    settings = request.app.state.settings
    _verify_cleanup_secret(request, cleanup_secret, settings.CLEANUP_SECRET)

    retention_repo: RetentionRepository = request.app.state.retention_repo
    storage_service: StorageService = request.app.state.storage_service
    outbox_days = int(get_limits()["email_outbox_retention_days"])
    counts = run_cleanup(
        retention_repo,
        storage_service,
        outbox_retention_days=outbox_days,
    )
    counts["retried_emails"] = retry_due_emails(
        request.app.state.outbox_service,
        request.app.state.payment_repo,
        request.app.state.auth_repo,
        settings,
    )
    return counts
