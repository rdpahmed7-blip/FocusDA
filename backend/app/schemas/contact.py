import re

from pydantic import BaseModel, ConfigDict, field_validator

from app.services.plans import get_limits

EMAIL_PATTERN = re.compile(r"[^\s@]+@[^\s@]+\.[^\s@]+")


class ContactRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    name: str
    email: str
    message: str

    @field_validator("name", "email", "message")
    @classmethod
    def validate_length(cls, value: str, info) -> str:
        if not value:
            raise ValueError("Value must not be empty.")
        limit = int(get_limits()[f"contact_{info.field_name}_max_length"])
        if len(value) > limit:
            raise ValueError(f"Use at most {limit} characters.")
        return value

    @field_validator("email")
    @classmethod
    def validate_email(cls, value: str) -> str:
        if not EMAIL_PATTERN.fullmatch(value):
            raise ValueError("Enter a valid email address.")
        return value
