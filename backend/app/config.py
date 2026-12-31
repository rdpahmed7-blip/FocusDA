from functools import lru_cache
from typing import Literal

from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=True,
        # A copied .env.example leaves optional values blank; blanks must mean "use the default".
        env_ignore_empty=True,
    )

    APP_ENV: Literal["development", "staging", "production", "test"]
    APP_CORS_ORIGINS: str
    SUPABASE_URL: str
    SUPABASE_PUBLISHABLE_KEY: str
    SUPABASE_SECRET_KEY: str
    SUPABASE_JWT_ISSUER: str
    SUPABASE_JWKS_URL: str
    SUPABASE_TEMP_BUCKET: str = "focusda-temp"
    CLEANUP_SECRET: str
    EMAIL_PROVIDER: Literal["resend", "ses", "console"]
    EMAIL_API_KEY: str
    EMAIL_FROM: str

    SIGNED_URL_TTL_SECONDS: int = 300
    EMAIL_REPLY_TO: str | None = None
    CONTACT_EMAIL: str | None = None
    EMAIL_TIMEOUT_SECONDS: int = 10
    ADMIN_SEED_EMAILS: str | None = None
    ADMIN_PASSWORD_MIN_LENGTH: int = 12
    ADMIN_IDLE_TIMEOUT_MINUTES: int = 480
    ADMIN_MFA_REQUIRED: bool = True
    MAX_UPLOAD_MB: int = 10
    MAX_ROWS: int = 50000
    MIN_USABLE_ROWS: int = 50
    OUTLIER_IQR_FACTOR: float = 1.5
    TRAIN_TIME_BUDGET_SECONDS: int = 60
    TRAIN_STALE_MINUTES: int = 10
    TRAIN_CV_FOLDS: int = 5
    TRAIN_TEST_SIZE: float = 0.2
    TRAIN_RANDOM_SEED: int = 42
    TREE_MAX_DEPTH: int = 8
    FOREST_MAX_TREES: int = 100
    LOOKUP_MAX_ROWS: int = 50000
    FORMULA_TIMEOUT_SECONDS: int = 5
    FORMULA_MAX_LENGTH: int = 500
    PAYMENT_DURATION_DAYS: int = 30
    APP_TIMEZONE: str = "Asia/Karachi"
    LOG_LEVEL: str = "INFO"
    SENTRY_DSN: str | None = None

    @field_validator(
        "APP_CORS_ORIGINS",
        "SUPABASE_URL",
        "SUPABASE_PUBLISHABLE_KEY",
        "SUPABASE_SECRET_KEY",
        "SUPABASE_JWT_ISSUER",
        "SUPABASE_JWKS_URL",
        "SUPABASE_TEMP_BUCKET",
        "CLEANUP_SECRET",
        "EMAIL_API_KEY",
        "EMAIL_FROM",
    )
    @classmethod
    def require_non_empty(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("Value must not be empty.")
        return stripped

    @property
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.APP_CORS_ORIGINS.split(",") if origin.strip()]

    @property
    def site_url(self) -> str:
        """Address of the website, for links and pictures in emails."""
        return self.cors_origins_list[0].rstrip("/")

    @model_validator(mode="after")
    def validate_environment(self) -> "Settings":
        origins = self.cors_origins_list
        if not origins:
            raise ValueError("APP_CORS_ORIGINS must include at least one origin.")

        if self.EMAIL_PROVIDER == "ses":
            raise ValueError("EMAIL_PROVIDER 'ses' is not available yet; use 'resend'.")

        if self.APP_ENV == "production":
            if self.SUPABASE_SECRET_KEY == self.SUPABASE_PUBLISHABLE_KEY:
                raise ValueError(
                    "SUPABASE_SECRET_KEY must not equal SUPABASE_PUBLISHABLE_KEY in production."
                )
            if self.EMAIL_PROVIDER == "console":
                raise ValueError("EMAIL_PROVIDER cannot be 'console' in production.")
            if len(self.CLEANUP_SECRET) < 64:
                raise ValueError("CLEANUP_SECRET must be at least 64 characters in production.")
            if "*" in origins:
                raise ValueError("APP_CORS_ORIGINS cannot contain '*' in production.")
            if not all(origin.startswith("https://") for origin in origins):
                raise ValueError("APP_CORS_ORIGINS must use https in production.")
            if not self.ADMIN_MFA_REQUIRED:
                raise ValueError("ADMIN_MFA_REQUIRED cannot be off in production.")

        return self


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
