import io
import tracemalloc
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any
from uuid import UUID, uuid4

import numpy as np
import pandas as pd
import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.core.errors import AppError
from app.main import create_app
from app.ml.cleaner import clean_dataframe
from app.ml.loader import load_dataframe
from app.services.tokens import AnalysisQuota, TokenBalance, TokenSpendResult
from tests.conftest import TEST_ENV


class _FakeVerifier:
    def __init__(self, user_id: UUID) -> None:
        self._user_id = user_id

    def verify(self, token: str) -> dict[str, Any]:
        return {
            "sub": str(self._user_id),
            "email": "user@example.com",
            "aal": "aal1",
            "iat": int(datetime.now(UTC).timestamp()),
        }


class _FakeAuthRepo:
    def __init__(self, user_id: UUID) -> None:
        self._profile = {
            "id": str(user_id),
            "name": "Ayesha Khan",
            "phone": "+92 300 0000000",
            "organization": "Lahore Traders",
            "job_role": "Sales Manager",
            "role": "user",
            "plan": "free",
            "premium_until": None,
            "status": "active",
            "must_change_password": False,
            "password_changed_at": None,
            "created_at": datetime.now(UTC).isoformat(),
        }

    def is_email_confirmed(self, user_id: UUID) -> bool:
        return True

    def get_profile(self, user_id: UUID) -> dict[str, Any]:
        return self._profile


class _FakeTokenService:
    def __init__(self, tokens_left: int = 40, analyses_used: int = 0) -> None:
        self.tokens_left = tokens_left
        self.analyses_used = analyses_used
        self.consumed_calls: list[dict[str, Any]] = []

    def get_balance(self, user_id: UUID) -> TokenBalance:
        return TokenBalance(
            plan="free",
            allowance=40,
            tokens_left=self.tokens_left,
            resets_at=None,
            warning=False,
        )

    def check_analysis_limit(
        self, user_id: UUID, plan: str, premium_until: datetime | None, now: datetime | None = None
    ) -> AnalysisQuota:
        return AnalysisQuota(
            plan="free",
            limit=1,
            used=self.analyses_used,
            available=self.analyses_used < 1,
            next_available_at=None,
        )

    def require_analysis_slot(
        self, user_id: UUID, plan: str, premium_until: datetime | None, now: datetime | None = None
    ) -> AnalysisQuota:
        quota = self.check_analysis_limit(user_id, plan, premium_until, now)
        if not quota.available:
            raise AppError(429, "ANALYSIS_LIMIT_REACHED", "Limit reached.", "Wait until tomorrow.")
        return quota

    def consume(
        self,
        user_id: UUID,
        cost: int,
        idempotency_key: str,
        reason: str,
        analysis_id: UUID | None = None,
    ) -> TokenSpendResult:
        self.consumed_calls.append(
            {
                "user_id": user_id,
                "cost": cost,
                "idempotency_key": idempotency_key,
                "reason": reason,
                "analysis_id": analysis_id,
            }
        )
        self.tokens_left -= cost
        return TokenSpendResult(
            ok=True,
            charged=True,
            duplicate=False,
            ledger_id=uuid4(),
            tokens_left=self.tokens_left,
            resets_at=None,
        )


class _FakeStorage:
    def __init__(self, fail_upload: bool = False) -> None:
        self.fail_upload = fail_upload
        self.objects: dict[str, bytes] = {}
        self.deleted: list[str] = []

    def upload_bytes(self, object_path: str, content: bytes, content_type: str) -> None:
        if self.fail_upload:
            raise AppError(
                502,
                "STORAGE_UPLOAD_FAILED",
                "Could not save the processed dataset.",
                "Please try uploading your file again.",
            )
        self.objects[object_path] = content

    def delete_object(self, object_path: str) -> None:
        self.deleted.append(object_path)
        self.objects.pop(object_path, None)


class _FakeAnalysisRepo:
    def __init__(self) -> None:
        self.rows: list[dict[str, Any]] = []

    def create_analysis(
        self,
        *,
        analysis_id: UUID,
        user_id: UUID,
        file_name: str,
        columns: list[dict[str, Any]],
        cleaning_report: dict[str, Any],
        data_path: str,
        expires_at: datetime,
    ) -> dict[str, Any]:
        row = {
            "id": str(analysis_id),
            "user_id": str(user_id),
            "status": "ready",
            "file_name": file_name,
            "columns": columns,
            "cleaning_report": cleaning_report,
            "data_path": data_path,
            "created_at": datetime.now(UTC).isoformat(),
            "expires_at": expires_at.isoformat(),
        }
        self.rows.append(row)
        return row

    def list_active_analyses(self, user_id: UUID, now: datetime) -> list[dict[str, Any]]:
        return [
            {
                "id": row["id"],
                "status": row["status"],
                "file_name": row["file_name"],
                "columns": row["columns"],
                "cleaning_report": row["cleaning_report"],
                "created_at": row["created_at"],
                "expires_at": row["expires_at"],
            }
            for row in self.rows
            if row["user_id"] == str(user_id)
        ]

    def delete_analysis(self, analysis_id: UUID) -> None:
        self.rows = [row for row in self.rows if row["id"] != str(analysis_id)]


def _make_csv_bytes(rows: int = 60, encoding: str = "utf-8") -> bytes:
    lines = ["order_date,region,amount,note"]
    for i in range(rows):
        region = "North" if i % 2 == 0 else "Café"
        amount = "Rs. 12,000" if i != 5 else "inf"
        if i == 10:
            amount = "Rs. 500,000"
        lines.append(f'2026-01-{(i % 28) + 1:02d},{region},"{amount}",note_{i}')
    return "\n".join(lines).encode(encoding)


def _build_app(
    *,
    fail_storage: bool = False,
    tokens_left: int = 40,
    analyses_used: int = 0,
) -> tuple[TestClient, _FakeTokenService, _FakeStorage, _FakeAnalysisRepo]:
    user_id = uuid4()
    settings = Settings(_env_file=None, **TEST_ENV)
    app = create_app(settings)
    token_service = _FakeTokenService(tokens_left=tokens_left, analyses_used=analyses_used)
    storage = _FakeStorage(fail_upload=fail_storage)
    repo = _FakeAnalysisRepo()
    app.state.token_verifier = _FakeVerifier(user_id)
    app.state.auth_repo = _FakeAuthRepo(user_id)
    app.state.token_service = token_service
    app.state.storage_service = storage
    app.state.analysis_repo = repo
    return TestClient(app), token_service, storage, repo


def test_cp1252_csv_and_amount_and_infinite_and_free_text() -> None:
    content = _make_csv_bytes(rows=60, encoding="cp1252")
    df = load_dataframe("sales.csv", content, max_upload_mb=10, max_rows=50000)
    result = clean_dataframe(df, min_usable_rows=50, iqr_factor=1.5)

    types = {col["name"]: col["type"] for col in result.columns}
    assert types["amount"] == "number"
    assert types["region"] == "category"
    assert types["order_date"] == "date"
    assert types["note"] == "free_text"

    assert result.dataframe["amount"].iloc[0] == 12000.0
    assert pd.isna(result.dataframe["amount"].iloc[5])
    assert result.cleaning_report["outliers_flagged"] >= 1
    assert result.cleaning_report["excluded_free_text"] == ["note"]
    assert result.cleaning_report["warnings"]
    assert result.cleaning_report["missing_numbers_filled"] == 1
    # Missing value must stay empty in the stored DataFrame to prevent train/test leakage.
    assert result.dataframe["amount"].isna().sum() == 1


def test_duplicate_headers_after_trim_rejected_clearly() -> None:
    content = b"x, x,y\n1,2,3\n"
    with pytest.raises(AppError) as exc_info:
        load_dataframe("dup.csv", content, max_upload_mb=10, max_rows=50000)
    assert exc_info.value.code == "DUPLICATE_HEADER"
    assert "'x'" in exc_info.value.message


def test_under_50_rows_rejected() -> None:
    content = _make_csv_bytes(rows=32)
    df = load_dataframe("small.csv", content, max_upload_mb=10, max_rows=50000)
    with pytest.raises(AppError) as exc_info:
        clean_dataframe(df, min_usable_rows=50, iqr_factor=1.5)
    assert exc_info.value.code == "TOO_FEW_ROWS"
    assert "32" in exc_info.value.message


def test_xlsx_upload_supported() -> None:
    buf = io.BytesIO()
    frame = pd.DataFrame(
        {
            "region": ["North", "South"] * 30,
            "amount": [f"Rs. {1000 + i * 100:,}" for i in range(60)],
        }
    )
    frame.to_excel(buf, index=False, engine="openpyxl")
    loaded = load_dataframe("sales.xlsx", buf.getvalue(), max_upload_mb=10, max_rows=50000)
    result = clean_dataframe(loaded)
    assert result.cleaning_report["row_count"] == 60
    assert result.dataframe["amount"].iloc[0] == 1000.0


def test_wrong_format_and_oversized_upload_rejected() -> None:
    with pytest.raises(AppError) as fmt_exc:
        load_dataframe("notes.txt", b"hello", max_upload_mb=10, max_rows=50000)
    assert fmt_exc.value.code == "WRONG_FORMAT"

    oversized = b"a" * (1024 * 1024 + 1)
    with pytest.raises(AppError) as size_exc:
        load_dataframe("big.csv", oversized, max_upload_mb=1, max_rows=50000)
    assert size_exc.value.code == "FILE_TOO_LARGE"


def test_storage_failure_does_not_spend_analysis_or_tokens() -> None:
    client, token_service, _storage, repo = _build_app(fail_storage=True)
    response = client.post(
        "/api/v1/analyses",
        headers={"Authorization": "Bearer ok", "Idempotency-Key": "upload-fail-1"},
        files={"file": ("sales.csv", _make_csv_bytes(rows=60), "text/csv")},
    )
    assert response.status_code == 502
    assert response.json()["code"] == "STORAGE_UPLOAD_FAILED"
    assert len(token_service.consumed_calls) == 0
    assert token_service.tokens_left == 40
    assert len(repo.rows) == 0


def test_upload_stores_only_cleaned_bytes_and_lists_active(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.chdir(tmp_path)
    client, token_service, storage, repo = _build_app()
    raw = _make_csv_bytes(rows=60)
    response = client.post(
        "/api/v1/analyses",
        headers={"Authorization": "Bearer ok", "Idempotency-Key": "upload-ok-1"},
        files={"file": ("original_upload.csv", raw, "text/csv")},
    )
    assert response.status_code == 201
    body = response.json()
    assert len(token_service.consumed_calls) == 1
    assert token_service.consumed_calls[0]["cost"] == 5
    assert token_service.tokens_left == 35
    assert len(storage.objects) == 1
    stored_bytes = next(iter(storage.objects.values()))
    assert stored_bytes != raw
    assert list(tmp_path.iterdir()) == []
    assert len(repo.rows) == 1

    active = client.get("/api/v1/analyses/active", headers={"Authorization": "Bearer ok"})
    assert active.status_code == 200
    assert len(active.json()) == 1
    assert active.json()[0]["id"] == body["analysis_id"]
    assert active.json()[0]["file_name"] == body["file_name"] == "original_upload.csv"

    # Expired analysis check stays well within retention limits.
    expires_at = datetime.fromisoformat(body["expires_at"].replace("Z", "+00:00"))
    assert expires_at > datetime.now(UTC) + timedelta(hours=2)


def test_50000_row_file_fits_in_512_mb() -> None:
    rng = np.random.default_rng(42)
    size = 50_000
    df = pd.DataFrame(
        {
            "order_date": rng.choice(["2026-01-01", "2026-02-15", "2026-03-20"], size=size),
            "region": rng.choice(["North", "South", "East", "West"], size=size),
            "amount": rng.choice(["Rs. 12,000", "Rs. 4,500", "Rs. 850"], size=size),
            "quantity": rng.integers(1, 500, size=size).astype(float),
        }
    )
    df.loc[100, "quantity"] = np.inf
    df.loc[200, "quantity"] = -np.inf
    raw = df.to_csv(index=False).encode("utf-8")

    tracemalloc.start()
    loaded = load_dataframe("big.csv", raw, max_upload_mb=10, max_rows=50000)
    result = clean_dataframe(loaded, min_usable_rows=50, iqr_factor=1.5)
    _, peak_bytes = tracemalloc.get_traced_memory()
    tracemalloc.stop()

    assert result.cleaning_report["row_count"] >= 50
    assert peak_bytes < 512 * 1024 * 1024
