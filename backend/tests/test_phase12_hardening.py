import re
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any
from uuid import UUID, uuid4

from fastapi.testclient import TestClient

from app.config import Settings
from app.core.rate_limit import MAX_TRACKED_KEYS, RateLimiter, RateLimitRule, load_rate_limit_rules
from app.main import create_app
from app.services.retention import run_cleanup
from tests.conftest import TEST_ENV

REPO_ROOT = Path(__file__).resolve().parents[2]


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
            "name": "Test User",
            "phone": "+92 300 0000000",
            "organization": "FocusDA",
            "job_role": "Analyst",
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

    def verify_password(self, email: str, password: str) -> bool:
        return password == "old-password"

    def set_password(self, user_id: UUID, new_password: str) -> None:
        return None

    def mark_password_changed(self, user_id: UUID) -> None:
        return None


class _FakePaymentRepo:
    def create_request(self, **kwargs: Any) -> dict[str, Any]:
        created_at = datetime.now(UTC).isoformat()
        return {"id": str(uuid4()), "status": "pending", "created_at": created_at, **kwargs}

    def list_by_user(self, user_id: UUID) -> list[dict[str, Any]]:
        return []


class _FakeOutboxService:
    def list_due(self, now: datetime) -> list[dict[str, Any]]:
        return []


class _FakeStorage:
    def __init__(self, fail_paths: set[str] | None = None) -> None:
        self.fail_paths = fail_paths or set()
        self.deleted: list[str] = []

    def delete_object(self, object_path: str) -> None:
        if object_path in self.fail_paths:
            raise RuntimeError("boom")
        self.deleted.append(object_path)


class _FakeRetentionRepo:
    def __init__(
        self,
        analyses: list[dict[str, Any]],
        lookups: list[dict[str, Any]],
        outbox: list[dict[str, Any]],
    ) -> None:
        self.analyses = analyses
        self.lookups = lookups
        self.outbox = outbox

    def list_expired_analyses(self, now: datetime) -> list[dict[str, Any]]:
        return [
            row
            for row in self.analyses
            if row.get("deleted_at") is None and row["expires_at"] <= now
        ]

    def list_lookup_tables_for_analysis(self, analysis_id: UUID) -> list[dict[str, Any]]:
        return [row for row in self.lookups if str(row["analysis_id"]) == str(analysis_id)]

    def list_expired_lookup_tables(self, now: datetime) -> list[dict[str, Any]]:
        return [row for row in self.lookups if row["expires_at"] <= now]

    def delete_lookup_tables_for_analysis(self, analysis_id: UUID) -> int:
        before = len(self.lookups)
        self.lookups = [row for row in self.lookups if str(row["analysis_id"]) != str(analysis_id)]
        return before - len(self.lookups)

    def delete_lookup_table(self, table_id: UUID) -> None:
        self.lookups = [row for row in self.lookups if str(row["id"]) != str(table_id)]

    def mark_analysis_deleted(self, analysis_id: UUID, now: datetime) -> None:
        for row in self.analyses:
            if str(row["id"]) == str(analysis_id):
                row["deleted_at"] = now
                row["data_path"] = None
                row["model_path"] = None
                row["columns"] = []
                row["cleaning_report"] = {}
                row["label"] = None
                row["inputs"] = []
                row["ranges"] = None
                row["metrics"] = None
                row["skipped_models"] = []
                row["chart_options"] = {}

    def purge_old_email_outbox(self, cutoff: datetime) -> int:
        before = len(self.outbox)
        self.outbox = [row for row in self.outbox if row["created_at"] >= cutoff]
        return before - len(self.outbox)


def _build_client(
    *,
    retention_repo: _FakeRetentionRepo | None = None,
    storage: _FakeStorage | None = None,
    rate_limiter: RateLimiter | None = None,
) -> tuple[TestClient, UUID]:
    user_id = uuid4()
    settings = Settings(_env_file=None, **TEST_ENV)
    app = create_app(settings)
    app.state.token_verifier = _FakeVerifier(user_id)
    app.state.auth_repo = _FakeAuthRepo(user_id)
    app.state.payment_repo = _FakePaymentRepo()
    app.state.outbox_service = _FakeOutboxService()
    if retention_repo is not None:
        app.state.retention_repo = retention_repo
    if storage is not None:
        app.state.storage_service = storage
    if rate_limiter is not None:
        app.state.rate_limiter = rate_limiter
    return TestClient(app), user_id


def test_cleanup_endpoint_requires_exact_secret_header() -> None:
    repo = _FakeRetentionRepo([], [], [])
    storage = _FakeStorage()
    client, _ = _build_client(retention_repo=repo, storage=storage)

    missing = client.post("/api/v1/internal/cleanup")
    assert missing.status_code == 401
    assert missing.json()["code"] == "INVALID_CLEANUP_SECRET"

    wrong = client.post(
        "/api/v1/internal/cleanup",
        headers={"X-Cleanup-Secret": "b" * 64},
    )
    assert wrong.status_code == 401
    assert wrong.json()["code"] == "INVALID_CLEANUP_SECRET"

    valid = client.post(
        "/api/v1/internal/cleanup",
        headers={"X-Cleanup-Secret": TEST_ENV["CLEANUP_SECRET"]},
    )
    assert valid.status_code == 200
    assert valid.json() == {
        "expired_analyses": 0,
        "deleted_lookup_tables": 0,
        "deleted_storage_objects": 0,
        "purged_outbox_rows": 0,
        "storage_errors": 0,
        "retried_emails": 0,
    }


def test_run_cleanup_deletes_expired_files_keeps_deleted_at_and_purges_outbox() -> None:
    now = datetime.now(UTC)
    expired_id = uuid4()
    active_id = uuid4()
    orphan_lookup_id = uuid4()
    repo = _FakeRetentionRepo(
        analyses=[
            {
                "id": str(expired_id),
                "data_path": f"analyses/u/{expired_id}/data.csv",
                "model_path": f"analyses/u/{expired_id}/model",
                "columns": [{"name": "x", "type": "number"}],
                "cleaning_report": {"row_count": 100},
                "label": "x",
                "inputs": ["y"],
                "metrics": {"r2": 0.9},
                "deleted_at": None,
                "expires_at": now - timedelta(minutes=5),
            },
            {
                "id": str(active_id),
                "data_path": f"analyses/u/{active_id}/data.csv",
                "model_path": None,
                "deleted_at": None,
                "expires_at": now + timedelta(hours=2),
            },
        ],
        lookups=[
            {
                "id": str(uuid4()),
                "analysis_id": str(expired_id),
                "file_path": f"analyses/u/{expired_id}/lookups/l1.csv",
                "expires_at": now - timedelta(minutes=5),
            },
            {
                "id": str(orphan_lookup_id),
                "analysis_id": str(active_id),
                "file_path": f"analyses/u/{active_id}/lookups/orphan.csv",
                "expires_at": now - timedelta(minutes=1),
            },
            {
                "id": str(uuid4()),
                "analysis_id": str(active_id),
                "file_path": f"analyses/u/{active_id}/lookups/live.csv",
                "expires_at": now + timedelta(hours=2),
            },
        ],
        outbox=[
            {"id": "old", "created_at": now - timedelta(days=91)},
            {"id": "recent", "created_at": now - timedelta(days=89)},
        ],
    )
    storage = _FakeStorage()

    counts = run_cleanup(repo, storage, now=now, outbox_retention_days=90)

    assert counts == {
        "expired_analyses": 1,
        "deleted_lookup_tables": 2,
        "deleted_storage_objects": 5,
        "purged_outbox_rows": 1,
        "storage_errors": 0,
    }
    assert f"analyses/u/{expired_id}/data.csv" in storage.deleted
    assert f"analyses/u/{expired_id}/model.json" in storage.deleted
    assert f"analyses/u/{expired_id}/model.npz" in storage.deleted
    assert f"analyses/u/{expired_id}/lookups/l1.csv" in storage.deleted
    assert f"analyses/u/{active_id}/lookups/orphan.csv" in storage.deleted
    assert f"analyses/u/{active_id}/data.csv" not in storage.deleted

    # Row must remain with deleted_at set so rolling 24-hour counts stay accurate.
    assert len(repo.analyses) == 2
    expired_row = next(r for r in repo.analyses if r["id"] == str(expired_id))
    assert expired_row["deleted_at"] == now
    assert expired_row["data_path"] is None
    assert expired_row["model_path"] is None
    assert expired_row["columns"] == []
    assert expired_row["metrics"] is None

    assert len(repo.lookups) == 1
    assert repo.lookups[0]["file_path"].endswith("live.csv")
    assert [row["id"] for row in repo.outbox] == ["recent"]


def test_run_cleanup_retries_when_storage_delete_fails() -> None:
    now = datetime.now(UTC)
    expired_id = uuid4()
    failing_path = f"analyses/u/{expired_id}/model.npz"
    repo = _FakeRetentionRepo(
        analyses=[
            {
                "id": str(expired_id),
                "data_path": f"analyses/u/{expired_id}/data.csv",
                "model_path": f"analyses/u/{expired_id}/model",
                "deleted_at": None,
                "expires_at": now - timedelta(minutes=1),
            }
        ],
        lookups=[],
        outbox=[{"id": "old", "created_at": now - timedelta(days=95)}],
    )
    storage = _FakeStorage(fail_paths={failing_path})

    counts = run_cleanup(repo, storage, now=now, outbox_retention_days=90)

    assert counts["expired_analyses"] == 0
    assert counts["storage_errors"] == 1
    assert counts["purged_outbox_rows"] == 1
    assert repo.analyses[0]["deleted_at"] is None


def test_rate_limiter_enforces_limits_and_bounds_keys() -> None:
    limiter = RateLimiter({"upload": RateLimitRule(max_requests=2, window_seconds=60)})
    assert limiter.check("upload", "u1") is None
    assert limiter.check("upload", "u1") is None
    retry = limiter.check("upload", "u1")
    assert retry is not None and retry >= 1
    assert limiter.check("upload", "u2") is None

    for i in range(MAX_TRACKED_KEYS + 25):
        limiter.check("upload", f"flood-{i}")
    assert len(limiter._buckets) <= MAX_TRACKED_KEYS


def test_rate_limit_rules_cover_required_endpoints() -> None:
    rules = load_rate_limit_rules()
    for bucket in (
        "password_change",
        "payment_submit",
        "upload",
        "train",
        "lookup_upload",
        "predict",
        "predict_batch",
        "predict_what_if",
    ):
        assert bucket in rules
        assert rules[bucket].max_requests > 0
        assert rules[bucket].window_seconds > 0


def test_rate_limited_endpoints_return_429_and_retry_after() -> None:
    limiter = RateLimiter(
        {
            "password_change": RateLimitRule(max_requests=1, window_seconds=60),
            "payment_submit": RateLimitRule(max_requests=1, window_seconds=60),
        }
    )
    client, _ = _build_client(rate_limiter=limiter)
    headers = {"Authorization": "Bearer ok"}

    first_pw = client.post(
        "/api/v1/me/password-changed",
        headers=headers,
        json={"current_password": "old-password", "new_password": "new-password-1"},
    )
    assert first_pw.status_code == 200
    second_pw = client.post(
        "/api/v1/me/password-changed",
        headers=headers,
        json={"current_password": "old-password", "new_password": "new-password-2"},
    )
    assert second_pw.status_code == 429
    assert second_pw.json()["code"] == "RATE_LIMITED"
    assert int(second_pw.headers["Retry-After"]) >= 1

    first_pay = client.post(
        "/api/v1/payments",
        headers=headers,
        json={"name": "Test User", "amount": 2999, "transaction_id": "TXN-12345"},
    )
    assert first_pay.status_code == 201
    second_pay = client.post(
        "/api/v1/payments",
        headers=headers,
        json={"name": "Test User", "amount": 2999, "transaction_id": "TXN-67890"},
    )
    assert second_pay.status_code == 429
    assert second_pay.json()["code"] == "RATE_LIMITED"
    assert int(second_pay.headers["Retry-After"]) >= 1


def test_security_headers_present_on_health() -> None:
    client, _ = _build_client()
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    assert response.headers["X-Content-Type-Options"] == "nosniff"
    assert response.headers["X-Frame-Options"] == "DENY"
    assert response.headers["Referrer-Policy"] == "strict-origin-when-cross-origin"


def _parse_env_example(path: Path) -> dict[str, str]:
    parsed: dict[str, str] = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        stripped = line.strip()
        if not stripped or stripped.startswith("#"):
            continue
        key, sep, value = stripped.partition("=")
        assert sep == "=", f"Malformed line in {path}: {line}"
        parsed[key.strip()] = value.strip()
    return parsed


def test_env_examples_match_config_and_have_empty_values() -> None:
    backend_env = _parse_env_example(REPO_ROOT / "backend" / ".env.example")
    assert set(backend_env.keys()) == set(Settings.model_fields.keys())
    assert all(val == "" for val in backend_env.values())

    frontend_env = _parse_env_example(REPO_ROOT / "frontend" / ".env.example")
    expected_frontend = {
        "VITE_APP_ENV",
        "VITE_API_BASE_URL",
        "VITE_SUPABASE_URL",
        "VITE_SUPABASE_PUBLISHABLE_KEY",
        "VITE_SITE_URL",
    }
    assert set(frontend_env.keys()) == expected_frontend
    assert all(val == "" for val in frontend_env.values())


def test_render_and_cron_files_contain_no_secrets() -> None:
    render_yaml = (REPO_ROOT / "render.yaml").read_text(encoding="utf-8")
    assert "--workers 1" in render_yaml
    assert "healthCheckPath: /api/v1/health" in render_yaml
    assert "staticPublishPath: frontend/dist" in render_yaml
    assert "rootDir: " not in render_yaml
    assert "X-Content-Type-Options" in render_yaml

    cron_sql = (REPO_ROOT / "supabase" / "cron" / "cleanup.sql").read_text(encoding="utf-8")
    assert "*/10 * * * *" in cron_sql
    assert "vault.decrypted_secrets" in cron_sql
    assert "/api/v1/internal/cleanup" in cron_sql
    assert "X-Cleanup-Secret" in cron_sql

    secret_patterns = [
        re.compile(r"re_[A-Za-z0-9]{20,}"),
        re.compile(r"eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}"),
        re.compile(r"sk_[A-Za-z0-9]{20,}"),
    ]
    for text in (render_yaml, cron_sql):
        for pattern in secret_patterns:
            assert pattern.search(text) is None
