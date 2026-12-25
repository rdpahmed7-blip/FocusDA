from datetime import UTC, datetime

from fastapi import Depends, Request

from app.core.auth import AuthenticatedUser, get_current_user
from app.core.errors import AppError
from app.core.password_guard import require_password_changed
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


def require_admin(
    request: Request,
    user: AuthenticatedUser = Depends(require_verified_user),  # noqa: B008
) -> AuthenticatedUser:
    if user.profile.role != "admin":
        raise AppError(404, "NOT_FOUND", "Page not found.", "Check the URL and try again.")

    settings = request.app.state.settings
    issued_at = user.claims.get("iat")
    if isinstance(issued_at, int | float):
        age_minutes = (datetime.now(UTC).timestamp() - float(issued_at)) / 60.0
        if age_minutes > settings.ADMIN_IDLE_TIMEOUT_MINUTES:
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
