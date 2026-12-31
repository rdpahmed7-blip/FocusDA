from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.schemas.fields import check_email
from app.services.plans import get_limits

_LIMITS = get_limits()


class AdminCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(max_length=_LIMITS["contact_name_max_length"])
    email: str = Field(max_length=_LIMITS["contact_email_max_length"])
    initial_password: str = Field(min_length=_LIMITS["admin_password_min_length"])

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Value must not be empty.")
        return value.strip()

    @field_validator("email")
    @classmethod
    def validate_email(cls, value: str) -> str:
        return check_email(value.strip().lower())
