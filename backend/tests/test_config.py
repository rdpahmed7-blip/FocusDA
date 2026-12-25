import os
import subprocess
import sys
from pathlib import Path

import pytest
from pydantic import ValidationError

from app.config import Settings
from tests.conftest import TEST_ENV

BACKEND_DIR = Path(__file__).resolve().parent.parent

REQUIRED_ENV_VARS = [
    "APP_ENV",
    "APP_CORS_ORIGINS",
    "SUPABASE_URL",
    "SUPABASE_PUBLISHABLE_KEY",
    "SUPABASE_SECRET_KEY",
    "SUPABASE_JWT_ISSUER",
    "SUPABASE_JWKS_URL",
    "CLEANUP_SECRET",
    "EMAIL_PROVIDER",
    "EMAIL_API_KEY",
    "EMAIL_FROM",
]


def _make_settings(**overrides: str) -> Settings:
    data = {**TEST_ENV, **overrides}
    return Settings(_env_file=None, **data)


@pytest.mark.parametrize("var_name", REQUIRED_ENV_VARS)
def test_missing_required_variable_fails(var_name: str, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv(var_name, raising=False)
    data = {k: v for k, v in TEST_ENV.items() if k != var_name}
    with pytest.raises(ValidationError):
        Settings(_env_file=None, **data)


@pytest.mark.parametrize("var_name", REQUIRED_ENV_VARS)
def test_empty_required_variable_fails(var_name: str) -> None:
    with pytest.raises(ValidationError):
        _make_settings(**{var_name: "   "})


def test_app_refuses_to_start_without_required_variable() -> None:
    env = {k: v for k, v in os.environ.items() if k not in REQUIRED_ENV_VARS}
    env["PYTHONPATH"] = str(BACKEND_DIR)
    result = subprocess.run(
        [sys.executable, "-c", "import app.main"],
        cwd=BACKEND_DIR,
        env=env,
        capture_output=True,
        text=True,
        check=False,
    )
    assert result.returncode != 0
    assert "ValidationError" in result.stderr


def test_production_rejects_matching_supabase_keys() -> None:
    with pytest.raises(ValidationError):
        _make_settings(
            APP_ENV="production",
            EMAIL_PROVIDER="resend",
            SUPABASE_PUBLISHABLE_KEY="same-key",
            SUPABASE_SECRET_KEY="same-key",
        )


def test_production_rejects_console_email_provider() -> None:
    with pytest.raises(ValidationError):
        _make_settings(APP_ENV="production", EMAIL_PROVIDER="console")


def test_production_rejects_short_cleanup_secret() -> None:
    with pytest.raises(ValidationError):
        _make_settings(
            APP_ENV="production",
            EMAIL_PROVIDER="resend",
            CLEANUP_SECRET="short-secret",
        )


def test_production_rejects_wildcard_cors() -> None:
    with pytest.raises(ValidationError):
        _make_settings(
            APP_ENV="production",
            EMAIL_PROVIDER="resend",
            APP_CORS_ORIGINS="*",
        )


def test_valid_production_settings_and_defaults() -> None:
    settings = _make_settings(
        APP_ENV="production",
        EMAIL_PROVIDER="resend",
        APP_CORS_ORIGINS="https://focusda.app, https://www.focusda.app",
    )
    assert settings.cors_origins_list == ["https://focusda.app", "https://www.focusda.app"]
    assert settings.SUPABASE_TEMP_BUCKET == "focusda-temp"
    assert settings.SIGNED_URL_TTL_SECONDS == 300
    assert settings.ADMIN_PASSWORD_MIN_LENGTH == 12
    assert settings.ADMIN_IDLE_TIMEOUT_MINUTES == 480
    assert settings.ADMIN_MFA_REQUIRED is True
    assert settings.MAX_UPLOAD_MB == 10
    assert settings.MAX_ROWS == 50000
    assert settings.MIN_USABLE_ROWS == 50
    assert settings.OUTLIER_IQR_FACTOR == 1.5
    assert settings.TRAIN_TIME_BUDGET_SECONDS == 60
    assert settings.TRAIN_STALE_MINUTES == 10
    assert settings.TRAIN_CV_FOLDS == 5
    assert settings.TRAIN_TEST_SIZE == 0.2
    assert settings.TRAIN_RANDOM_SEED == 42
    assert settings.TREE_MAX_DEPTH == 8
    assert settings.FOREST_MAX_TREES == 100
    assert settings.LOOKUP_MAX_ROWS == 50000
    assert settings.FORMULA_TIMEOUT_SECONDS == 5
    assert settings.FORMULA_MAX_LENGTH == 500
    assert settings.PAYMENT_DURATION_DAYS == 30
    assert settings.APP_TIMEZONE == "Asia/Karachi"
    assert settings.LOG_LEVEL == "INFO"
