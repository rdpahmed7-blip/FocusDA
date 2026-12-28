from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, Request

from app.core.auth import AuthenticatedUser
from app.core.errors import AppError
from app.core.roles import require_verified_user
from app.services.admin import SavedReportRepository
from app.services.plans import get_plan_limits, load_messages

router = APIRouter(prefix="/api/v1/history", tags=["history"])


def _require_premium(user: AuthenticatedUser) -> None:
    limits = get_plan_limits(user.profile.plan, user.profile.premium_until)
    if not limits.history_enabled:
        raise AppError(
            403,
            "HISTORY_PREMIUM_ONLY",
            load_messages()["ui"]["history_premium_only"],
            "Upgrade to Premium to view saved report history.",
        )


@router.get("")
def list_history(
    request: Request,
    user: AuthenticatedUser = Depends(require_verified_user),  # noqa: B008
) -> list[dict[str, Any]]:
    _require_premium(user)
    report_repo: SavedReportRepository = request.app.state.report_repo
    return report_repo.list_reports(user.id)


@router.get("/{report_id}")
def get_history_item(
    request: Request,
    report_id: UUID,
    user: AuthenticatedUser = Depends(require_verified_user),  # noqa: B008
) -> dict[str, Any]:
    _require_premium(user)
    report_repo: SavedReportRepository = request.app.state.report_repo
    item = report_repo.get_report(report_id, user.id)
    if item is None:
        raise AppError(404, "NOT_FOUND", "Saved report not found.", "Check the report ID.")
    return item
