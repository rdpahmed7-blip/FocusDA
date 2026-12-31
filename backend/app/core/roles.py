from datetime import UTC, datetime
from typing import Any

from fastapi import Depends, Request

from app.core.auth import AuthenticatedUser, get_current_user
from app.core.errors import AppError
from app.core.password_guard import require_password_changed
from app.core.rate_limit import enforce_rate_limit
from app.services.plans import load_messages


def ensure_not_suspended(user: AuthenticatedUser) -> None:
    if user.profile.status == "suspended":
        message = load_messages()["status"]["SUSPENDED_ACCOUNT"]
        raise AppError(403, "SUSPENDED_ACCOUNT", message, "Contact support for help.")


def require_verified_user(
    user: AuthenticatedUser = Depends(get_current_user),  # noqa: B008
) -> AuthenticatedUser:
    if not user.email_verified:
        raise AppError(
            403,
            "EMAIL_NOT_VERIFIED",
            "Please verify your email address before continuing.",
            "Open the verification link sent to your email.",
        )
    ensure_not_suspended(user)
    return require_password_changed(user)


def limit_reads(
    request: Request,
    user: AuthenticatedUser = Depends(require_verified_user),  # noqa: B008
) -> None:
    enforce_rate_limit(request, "read", str(user.id))


def _signed_in_at(claims: dict[str, Any]) -> float | None:
    """Return the time of the login; `iat` is no use, as every token renewal moves it."""
    methods = claims.get("amr")
    times = [
        entry["timestamp"]
        for entry in (methods if isinstance(methods, list) else [])
        if isinstance(entry, dict) and isinstance(entry.get("timestamp"), int | float)
    ]
    return min(times, default=None)


def require_admin(
    request: Request,
    user: AuthenticatedUser = Depends(require_verified_user),  # noqa: B008
) -> AuthenticatedUser:
    if user.profile.role != "admin":
        raise AppError(404, "NOT_FOUND", "Page not found.", "Check the URL and try again.")

    settings = request.app.state.settings
    signed_in_at = _signed_in_at(user.claims)
    oldest_allowed = datetime.now(UTC).timestamp() - settings.ADMIN_IDLE_TIMEOUT_MINUTES * 60
    if signed_in_at is None or signed_in_at < oldest_allowed:
        raise AppError(
            401,
            "SESSION_EXPIRED",
            "Your admin session has expired.",
            "Sign in again to continue.",
        )

    if settings.ADMIN_MFA_REQUIRED and user.aal != "aal2":
        raise AppError(
            403,
            "MFA_REQUIRED",
            "Two-factor verification is required for admin access.",
            "Complete TOTP verification and try again.",
        )

    return user
