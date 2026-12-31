from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, field_validator

from app.core.auth import PHONE_PATTERN
from app.services.plans import get_limits


class ProfileResponse(BaseModel):
    id: UUID
    name: str
    email: str
    phone: str
    organization: str
    job_role: str
    role: str
    plan: str
    premium_until: datetime | None
    status: str
    must_change_password: bool
    created_at: datetime | None


class UsageResponse(BaseModel):
    analyses_used: int
    analyses_limit: int
    next_analysis_at: datetime | None


class MeResponse(BaseModel):
    profile: ProfileResponse
    plan: str
    usage: UsageResponse
    tokens_left: int
    resets_at: datetime | None


class UpdateProfileRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str | None = None
    phone: str | None = None
    organization: str | None = None
    job_role: str | None = None

    @field_validator("name", "organization", "job_role")
    @classmethod
    def validate_non_empty(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        if not stripped:
            raise ValueError("Value must not be empty.")
        limit = int(get_limits()["profile_field_max_length"])
        if len(stripped) > limit:
            raise ValueError(f"Use at most {limit} characters.")
        return stripped

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        if not PHONE_PATTERN.fullmatch(stripped):
            raise ValueError("Enter a valid phone number.")
        return stripped


class ChangePasswordRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    current_password: str
    new_password: str
