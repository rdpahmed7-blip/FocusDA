from fastapi import APIRouter, Depends, Request

from app.core.auth import AuthenticatedUser, AuthRepository, ProfileRecord, get_current_user
from app.core.errors import AppError
from app.core.rate_limit import enforce_rate_limit
from app.core.roles import ensure_not_suspended, require_verified_user
from app.schemas.me import (
    ChangePasswordRequest,
    MeResponse,
    ProfileResponse,
    UpdateProfileRequest,
    UsageResponse,
)
from app.services.plans import get_limits
from app.services.tokens import TokenService

router = APIRouter(prefix="/api/v1", tags=["profile"])


def _to_profile_response(profile: ProfileRecord, email: str) -> ProfileResponse:
    return ProfileResponse(
        id=profile.id,
        name=profile.name,
        email=email,
        phone=profile.phone,
        organization=profile.organization,
        job_role=profile.job_role,
        role=profile.role,
        plan=profile.plan,
        premium_until=profile.premium_until,
        status=profile.status,
        must_change_password=profile.must_change_password,
        created_at=profile.created_at,
    )


def _build_me_response(
    user: AuthenticatedUser,
    token_service: TokenService,
) -> MeResponse:
    balance = token_service.get_balance(user.id)
    quota = token_service.check_analysis_limit(
        user_id=user.id,
        plan=user.profile.plan,
        premium_until=user.profile.premium_until,
    )
    return MeResponse(
        profile=_to_profile_response(user.profile, user.email),
        plan=balance.plan,
        usage=UsageResponse(
            analyses_used=quota.used,
            analyses_limit=quota.limit,
            next_analysis_at=quota.next_available_at,
        ),
        tokens_left=balance.tokens_left,
        resets_at=balance.resets_at,
    )


@router.get("/me", response_model=MeResponse)
def get_me(
    request: Request,
    user: AuthenticatedUser = Depends(get_current_user),  # noqa: B008
) -> MeResponse:
    return _build_me_response(user, request.app.state.token_service)


@router.patch("/me", response_model=MeResponse)
def update_me(
    payload: UpdateProfileRequest,
    request: Request,
    user: AuthenticatedUser = Depends(require_verified_user),  # noqa: B008
) -> MeResponse:
    updates = payload.model_dump(exclude_none=True)
    if not updates:
        return _build_me_response(user, request.app.state.token_service)

    auth_repo: AuthRepository = request.app.state.auth_repo
    row = auth_repo.update_profile(user.id, updates)
    updated_user = AuthenticatedUser(
        id=user.id,
        email=user.email,
        email_verified=user.email_verified,
        aal=user.aal,
        claims=user.claims,
        profile=ProfileRecord.from_row(row),
    )
    return _build_me_response(updated_user, request.app.state.token_service)


@router.post("/me/password-changed")
def password_changed(
    payload: ChangePasswordRequest,
    request: Request,
    user: AuthenticatedUser = Depends(get_current_user),  # noqa: B008
) -> dict[str, bool]:
    ensure_not_suspended(user)
    enforce_rate_limit(request, "password_change", str(user.id))

    settings = request.app.state.settings
    min_length = (
        settings.ADMIN_PASSWORD_MIN_LENGTH
        if user.profile.role == "admin"
        else int(get_limits()["user_password_min_length"])
    )
    if len(payload.new_password) < min_length:
        raise AppError(
            400,
            "PASSWORD_TOO_SHORT",
            f"Password must be at least {min_length} characters.",
            "Choose a longer password and try again.",
        )
    if payload.new_password == payload.current_password:
        raise AppError(
            400,
            "PASSWORD_UNCHANGED",
            "New password must be different from your current password.",
            "Choose a different password and try again.",
        )

    auth_repo: AuthRepository = request.app.state.auth_repo
    if not auth_repo.verify_password(user.email, payload.current_password):
        raise AppError(
            401,
            "INVALID_PASSWORD",
            "Current password is incorrect.",
            "Re-enter your current password and try again.",
        )

    auth_repo.set_password(user.id, payload.new_password)
    auth_repo.mark_password_changed(user.id)
    if user.profile.role == "admin":
        auth_repo.write_audit_log(user.id, "password_changed", user.id, {})
    return {"ok": True}
