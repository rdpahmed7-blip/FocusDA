from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, Request

from app.core.auth import AuthenticatedUser
from app.core.errors import AppError
from app.core.roles import limit_reads, require_verified_user
from app.services.admin import SavedReportRepository
from app.services.plans import get_plan_limits, load_messages

router = APIRouter(prefix="/api/v1/history", tags=["history"], dependencies=[Depends(limit_reads)])


def _readable_reports(request: Request, user: AuthenticatedUser) -> list[dict[str, Any]]:
    """Return saved reports for Premium users, and for lapsed ones who still own some."""
    report_repo: SavedReportRepository = request.app.state.report_repo
    reports = report_repo.list_reports(user.id)
    limits = get_plan_limits(user.profile.plan, user.profile.premium_until)
    if not limits.history_enabled and not reports:
        raise AppError(
            403,
            "HISTORY_PREMIUM_ONLY",
            load_messages()["ui"]["history_premium_only"],
            "Upgrade to Premium to view saved report history.",
        )
    return reports


@router.get("")
def list_history(
    request: Request,
    user: AuthenticatedUser = Depends(require_verified_user),  # noqa: B008
) -> list[dict[str, Any]]:
    return _readable_reports(request, user)


@router.get("/{report_id}")
def get_history_item(
    request: Request,
    report_id: UUID,
    user: AuthenticatedUser = Depends(require_verified_user),  # noqa: B008
) -> dict[str, Any]:
    reports = _readable_reports(request, user)
    item = next((r for r in reports if str(r["id"]) == str(report_id)), None)
    if item is None:
        raise AppError(404, "NOT_FOUND", "Saved report not found.", "Check the report ID.")
    return item
