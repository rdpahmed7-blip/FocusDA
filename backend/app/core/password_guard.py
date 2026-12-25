from fastapi import Depends

from app.core.auth import AuthenticatedUser, get_current_user
from app.core.errors import AppError


def require_password_changed(
    user: AuthenticatedUser = Depends(get_current_user),  # noqa: B008
) -> AuthenticatedUser:
    if user.profile.role == "admin" and user.profile.must_change_password:
        raise AppError(
            403,
            "PASSWORD_CHANGE_REQUIRED",
            "You must change your password before continuing.",
            "Go to Change password and set a new password.",
        )
    return user
