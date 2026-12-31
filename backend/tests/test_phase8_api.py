import io
from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import UUID, uuid4

import httpx
import numpy as np
import pandas as pd
from fastapi.testclient import TestClient

from app.config import Settings
from app.core.errors import AppError
from app.main import create_app
from app.ml.cleaner import dataframe_to_csv_bytes
from app.services.admin import SupabaseAdminRepository
from app.services.email import ConsoleEmailProvider, EmailOutboxService
from app.services.tokens import AnalysisQuota, TokenBalance, TokenRefundResult, TokenSpendResult
from tests.conftest import TEST_ENV


class _FakeVerifier:
    def __init__(self, user_id: UUID, *, aal: str = "aal1") -> None:
        self._user_id = user_id
        self._aal = aal

    def verify(self, token: str) -> dict[str, Any]:
        return {
            "sub": str(self._user_id),
            "email": "user@example.com",
            "aal": self._aal,
            "iat": int(datetime.now(UTC).timestamp()),
            "amr": [{"method": "totp", "timestamp": int(datetime.now(UTC).timestamp())}],
        }


class _FakeAuthRepo:
    def __init__(
        self,
        user_id: UUID,
        *,
        role: str = "user",
        plan: str = "free",
        premium_until: datetime | None = None,
    ) -> None:
        self._profile = {
            "id": str(user_id),
            "name": "Test User",
            "phone": "+92 300 0000000",
            "organization": "FocusDA",
            "job_role": "Analyst",
            "role": role,
            "plan": plan,
            "premium_until": premium_until.isoformat() if premium_until else None,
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
    def __init__(
        self,
        tokens_left: int = 40,
        analyses_used: int = 0,
        *,
        resets_at: datetime | None = None,
        next_available_at: datetime | None = None,
    ) -> None:
        self.tokens_left = tokens_left
        self.analyses_used = analyses_used
        self.resets_at = resets_at or (datetime.now(UTC) + timedelta(hours=12))
        self.next_available_at = next_available_at or (datetime.now(UTC) + timedelta(hours=12))
        self.consumed: list[dict[str, Any]] = []
        self.refunded: list[dict[str, Any]] = []
        self.grants: list[dict[str, Any]] = []

    def get_balance(self, user_id: UUID) -> TokenBalance:
        return TokenBalance(
            plan="free",
            allowance=40,
            tokens_left=self.tokens_left,
            resets_at=self.resets_at,
            warning=False,
        )

    def require_analysis_slot(
        self, user_id: UUID, plan: str, premium_until: datetime | None, now: datetime | None = None
    ) -> AnalysisQuota:
        if self.analyses_used >= 1 and plan == "free":
            raise AppError(
                429,
                "ANALYSIS_LIMIT_REACHED",
                "You have used your analysis for today.",
                "Wait for your next slot or upgrade to Premium.",
                extra={"next_available_at": self.next_available_at.isoformat()},
            )
        return AnalysisQuota(
            plan="premium" if plan == "premium" else "free",
            limit=3 if plan == "premium" else 1,
            used=self.analyses_used,
            available=True,
            next_available_at=None,
        )

    def consume(
        self,
        user_id: UUID,
        cost: int,
        idempotency_key: str,
        reason: str,
        analysis_id: UUID | None = None,
    ) -> TokenSpendResult:
        for spend in self.consumed:
            if spend["idempotency_key"] == idempotency_key:
                return TokenSpendResult(
                    ok=True,
                    charged=False,
                    duplicate=True,
                    ledger_id=spend["ledger_id"],
                    tokens_left=self.tokens_left,
                    resets_at=self.resets_at,
                )
        self.tokens_left -= cost
        ledger_id = uuid4()
        self.consumed.append(
            {
                "ledger_id": ledger_id,
                "cost": cost,
                "idempotency_key": idempotency_key,
                "reason": reason,
                "analysis_id": analysis_id,
            }
        )
        return TokenSpendResult(
            ok=True,
            charged=True,
            duplicate=False,
            ledger_id=ledger_id,
            tokens_left=self.tokens_left,
            resets_at=self.resets_at,
        )

    def refund(
        self,
        user_id: UUID,
        debit_id: UUID,
        idempotency_key: str,
        reason: str = "refund",
        note: str | None = None,
    ) -> TokenRefundResult:
        self.refunded.append(
            {"debit_id": debit_id, "idempotency_key": idempotency_key, "reason": reason}
        )
        self.tokens_left += 10
        return TokenRefundResult(
            ok=True,
            refunded=True,
            duplicate=False,
            ledger_id=uuid4(),
            tokens_left=self.tokens_left,
            resets_at=self.resets_at,
        )

    def refund_stale_debit(self, *args: Any, **kwargs: Any) -> None:
        return None

    def grant_tokens(
        self,
        user_id: UUID,
        amount: int,
        admin_id: UUID,
        note: str,
        idempotency_key: str,
    ) -> tuple[TokenBalance, bool]:
        granted = all(grant["key"] != idempotency_key for grant in self.grants)
        if granted:
            self.tokens_left += amount
            self.grants.append(
                {"user_id": user_id, "amount": amount, "note": note, "key": idempotency_key}
            )
        return self.get_balance(user_id), granted


class _FakeStorage:
    def __init__(self) -> None:
        self.objects: dict[str, bytes] = {}

    def upload_bytes(self, object_path: str, content: bytes, content_type: str) -> None:
        self.objects[object_path] = content

    def download_bytes(self, object_path: str) -> bytes:
        if object_path not in self.objects:
            raise AppError(404, "STORAGE_OBJECT_NOT_FOUND", "Not found.", "Upload again.")
        return self.objects[object_path]

    def delete_object(self, object_path: str) -> None:
        self.objects.pop(object_path, None)


class _FakeAnalysisRepo:
    def __init__(self) -> None:
        self.analyses: dict[str, dict[str, Any]] = {}
        self.lookups: list[dict[str, Any]] = []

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
            "deleted_at": None,
        }
        self.analyses[str(analysis_id)] = row
        return row

    def get_analysis(self, analysis_id: UUID) -> dict[str, Any] | None:
        return self.analyses.get(str(analysis_id))

    def update_analysis(self, analysis_id: UUID, fields: dict[str, Any]) -> dict[str, Any]:
        row = self.analyses[str(analysis_id)]
        row.update(fields)
        return row

    def list_active_analyses(self, user_id: UUID, now: datetime) -> list[dict[str, Any]]:
        return [r for r in self.analyses.values() if r["user_id"] == str(user_id)]

    def delete_analysis(self, analysis_id: UUID) -> None:
        self.analyses.pop(str(analysis_id), None)

    def create_lookup_table(
        self,
        *,
        table_id: UUID,
        analysis_id: UUID,
        name: str,
        file_path: str,
        columns: list[str],
        row_count: int,
        expires_at: datetime,
    ) -> dict[str, Any]:
        row = {
            "id": str(table_id),
            "analysis_id": str(analysis_id),
            "name": name,
            "file_path": file_path,
            "columns": columns,
            "row_count": row_count,
            "expires_at": expires_at.isoformat(),
        }
        self.lookups.append(row)
        return row

    def list_lookup_tables(self, analysis_id: UUID) -> list[dict[str, Any]]:
        return [r for r in self.lookups if r["analysis_id"] == str(analysis_id)]


class _FakePaymentRepo:
    def __init__(self) -> None:
        self.rows: dict[str, dict[str, Any]] = {}

    def create_request(
        self,
        *,
        user_id: UUID,
        name: str,
        amount: int,
        transaction_id: str,
    ) -> dict[str, Any]:
        rid = str(uuid4())
        row = {
            "id": rid,
            "user_id": str(user_id),
            "name": name,
            "amount": amount,
            "transaction_id": transaction_id,
            "status": "pending",
            "created_at": datetime.now(UTC).isoformat(),
        }
        self.rows[rid] = row
        return row

    def list_by_user(self, user_id: UUID) -> list[dict[str, Any]]:
        return [r for r in self.rows.values() if r["user_id"] == str(user_id)]

    def get_request(self, request_id: UUID) -> dict[str, Any] | None:
        return self.rows.get(str(request_id))

    def list_all(self) -> list[dict[str, Any]]:
        return list(self.rows.values())

    def review_request(self, request_id: UUID, fields: dict[str, Any]) -> dict[str, Any]:
        row = self.rows[str(request_id)]
        row.update(fields)
        return row

    def reopen_request(self, request_id: UUID) -> None:
        self.rows[str(request_id)]["status"] = "pending"


class _FakeAdminRepo:
    def __init__(self, target_user_id: UUID) -> None:
        self.audit_log: list[dict[str, Any]] = []
        self.profiles: dict[str, dict[str, Any]] = {
            str(target_user_id): {
                "id": str(target_user_id),
                "name": "Target User",
                "plan": "free",
                "status": "active",
            }
        }
        self.emails: dict[str, str] = {str(target_user_id): "target@example.com"}

    def log_action(
        self,
        *,
        admin_id: UUID,
        action: str,
        target_user: UUID | None,
        details: dict[str, Any],
    ) -> dict[str, Any]:
        row = {
            "id": str(uuid4()),
            "admin_id": str(admin_id),
            "action": action,
            "target_user": str(target_user) if target_user else None,
            "details": details,
            "created_at": datetime.now(UTC).isoformat(),
        }
        self.audit_log.append(row)
        return row

    def list_audit_log(self) -> list[dict[str, Any]]:
        return list(self.audit_log)

    def list_users(self) -> list[dict[str, Any]]:
        return list(self.profiles.values())

    def update_user_profile(self, user_id: UUID, fields: dict[str, Any]) -> dict[str, Any]:
        profile = self.profiles.setdefault(str(user_id), {"id": str(user_id)})
        profile.update(fields)
        return profile

    def create_admin(self, *, email: str, name: str, password: str) -> dict[str, Any]:
        user_id = uuid4()
        self.emails[str(user_id)] = email
        return self.update_user_profile(
            user_id, {"name": name, "role": "admin", "must_change_password": True}
        )

    def get_user_email(self, user_id: UUID) -> str | None:
        return self.emails.get(str(user_id))

    def list_user_emails(self) -> dict[str, str]:
        return dict(self.emails)

    def count_analyses(self, user_id: UUID) -> int:
        return 4 if str(user_id) in self.profiles else 0

    def get_analytics_summary(self, timezone: str, days: int) -> dict[str, Any]:
        return {"total_users": len(self.profiles), "days": days}


class _FakeOutboxRepo:
    def __init__(self) -> None:
        self.rows: dict[str, dict[str, Any]] = {}

    def enqueue(self, *, template: str, recipient: str, idempotency_key: str) -> dict[str, Any]:
        if idempotency_key in self.rows:
            return self.rows[idempotency_key]
        row = {
            "id": str(uuid4()),
            "template": template,
            "recipient": recipient,
            "status": "pending",
            "attempts": 0,
            "idempotency_key": idempotency_key,
        }
        self.rows[idempotency_key] = row
        return row

    def list_due(self, now: datetime) -> list[dict[str, Any]]:
        return [
            row
            for row in self.rows.values()
            if row["status"] == "pending"
            and row["attempts"] > 0
            and datetime.fromisoformat(row["next_attempt_at"]) <= now
        ]

    def mark_sent(self, outbox_id: str, provider_message_id: str | None) -> None:
        for row in self.rows.values():
            if row["id"] == outbox_id:
                row["status"] = "sent"
                row["provider_message_id"] = provider_message_id

    def mark_retry(
        self, outbox_id: str, attempts: int, next_attempt_at: datetime, error: str
    ) -> None:
        for row in self.rows.values():
            if row["id"] == outbox_id:
                row["attempts"] = attempts
                row["next_attempt_at"] = next_attempt_at.isoformat()
                row["error"] = error


class _FakeReportRepo:
    def __init__(self) -> None:
        self.reports: list[dict[str, Any]] = []

    def create_report(
        self,
        *,
        user_id: UUID,
        label: str,
        task: str,
        headline_metric: str | dict[str, Any],
        report_text: str,
    ) -> dict[str, Any]:
        row = {
            "id": str(uuid4()),
            "user_id": str(user_id),
            "label": label,
            "task": task,
            "headline_metric": headline_metric,
            "report_text": report_text,
            "created_at": datetime.now(UTC).isoformat(),
        }
        self.reports.append(row)
        return row

    def list_reports(self, user_id: UUID) -> list[dict[str, Any]]:
        return [r for r in self.reports if r["user_id"] == str(user_id)]


def _build_client(
    *,
    user_id: UUID | None = None,
    role: str = "user",
    aal: str = "aal1",
    plan: str = "free",
    premium_until: datetime | None = None,
    tokens_left: int = 40,
    analyses_used: int = 0,
) -> tuple[TestClient, UUID, dict[str, Any]]:
    uid = user_id or uuid4()
    app = create_app(Settings(**TEST_ENV))
    storage = _FakeStorage()
    analysis_repo = _FakeAnalysisRepo()
    token_service = _FakeTokenService(tokens_left=tokens_left, analyses_used=analyses_used)
    payment_repo = _FakePaymentRepo()
    admin_repo = _FakeAdminRepo(uid)
    outbox_repo = _FakeOutboxRepo()
    report_repo = _FakeReportRepo()

    app.state.token_verifier = _FakeVerifier(uid, aal=aal)
    app.state.auth_repo = _FakeAuthRepo(uid, role=role, plan=plan, premium_until=premium_until)
    app.state.token_service = token_service
    app.state.storage_service = storage
    app.state.analysis_repo = analysis_repo
    app.state.payment_repo = payment_repo
    app.state.admin_repo = admin_repo
    app.state.report_repo = report_repo
    app.state.outbox_service = EmailOutboxService(
        repo=outbox_repo,
        provider=ConsoleEmailProvider(),
    )
    deps = {
        "storage": storage,
        "analysis_repo": analysis_repo,
        "token_service": token_service,
        "payment_repo": payment_repo,
        "admin_repo": admin_repo,
        "outbox_repo": outbox_repo,
        "report_repo": report_repo,
    }
    return TestClient(app), uid, deps


def _seed_analysis(
    deps: dict[str, Any],
    user_id: UUID,
    *,
    rows: int = 60,
) -> UUID:
    rng = np.random.default_rng(42)
    x = rng.normal(10.0, 2.0, size=rows)
    y = 2.5 * x + 3.0 + rng.normal(0.0, 0.2, size=rows)
    region = np.where(np.arange(rows) % 2 == 0, "North", "South")
    df = pd.DataFrame({"region": region, "spend": x, "revenue": y})

    aid = uuid4()
    data_path = f"analyses/{user_id}/{aid}/data.csv"
    deps["storage"].upload_bytes(data_path, dataframe_to_csv_bytes(df), "text/csv")
    deps["analysis_repo"].create_analysis(
        analysis_id=aid,
        user_id=user_id,
        file_name="sales.csv",
        columns=[
            {"name": "region", "type": "category"},
            {"name": "spend", "type": "number"},
            {"name": "revenue", "type": "number"},
        ],
        cleaning_report={"duplicates_removed": 0, "outliers_flagged": 0},
        data_path=data_path,
        expires_at=datetime.now(UTC) + timedelta(hours=3),
    )
    return aid


def test_402_and_429_error_shapes() -> None:
    # 429 on daily analysis limit reached
    client, uid, _ = _build_client(tokens_left=40, analyses_used=1)
    csv_buf = io.BytesIO(b"a,b\n1,2\n")
    resp_429 = client.post(
        "/api/v1/analyses",
        headers={"Authorization": "Bearer t", "Idempotency-Key": "k-429"},
        files={"file": ("data.csv", csv_buf, "text/csv")},
    )
    assert resp_429.status_code == 429
    body_429 = resp_429.json()
    assert body_429["code"] == "ANALYSIS_LIMIT_REACHED"
    assert "message" in body_429 and "fix" in body_429
    assert "next_available_at" in body_429

    # 402 on tokens exhausted (training)
    client_402, uid_402, deps_402 = _build_client(tokens_left=0)
    aid = _seed_analysis(deps_402, uid_402)
    resp_402 = client_402.post(
        f"/api/v1/analyses/{aid}/train",
        headers={"Authorization": "Bearer t", "Idempotency-Key": "k-402"},
        json={"label": "revenue", "inputs": ["region", "spend"]},
    )
    assert resp_402.status_code == 402
    body_402 = resp_402.json()
    assert body_402["code"] == "TOKENS_EXHAUSTED"
    assert "message" in body_402 and "fix" in body_402
    assert "resets_at" in body_402


def test_admin_returns_404_for_non_admins() -> None:
    client, uid, _ = _build_client(role="user")
    headers = {"Authorization": "Bearer t"}
    for method, path, payload in [
        ("GET", "/api/v1/admin/payments", None),
        ("GET", "/api/v1/admin/users", None),
        ("GET", "/api/v1/admin/analytics", None),
        ("GET", "/api/v1/admin/audit-log", None),
        ("GET", f"/api/v1/admin/users/{uid}", None),
        ("POST", f"/api/v1/admin/users/{uid}/suspend", None),
        ("POST", f"/api/v1/admin/users/{uid}/reactivate", None),
        (
            "POST",
            "/api/v1/admin/tokens/grant",
            {"user_id": str(uid), "amount": 10, "reason": "test"},
        ),
    ]:
        resp = client.request(method, path, headers=headers, json=payload)
        assert resp.status_code == 404
        assert resp.json()["code"] == "NOT_FOUND"


def test_csv_lookup_upload_and_formula_what_if_pipeline() -> None:
    client, uid, deps = _build_client(tokens_left=40)
    aid = _seed_analysis(deps, uid)

    # Chart endpoint
    chart_resp = client.post(
        f"/api/v1/analyses/{aid}/chart",
        headers={"Authorization": "Bearer t"},
        json={"columns": ["region", "revenue"]},
    )
    assert chart_resp.status_code == 200
    assert chart_resp.json()["recommended_type"] == "bar"

    # Train endpoint
    train_resp = client.post(
        f"/api/v1/analyses/{aid}/train",
        headers={"Authorization": "Bearer t", "Idempotency-Key": "train-1"},
        json={
            "label": "revenue",
            "inputs": ["region", "spend"],
            "ranges": [
                {"label": "Low", "min": 0, "max": 20},
                {"label": "High", "min": 20.1, "max": 100},
            ],
        },
    )
    assert train_resp.status_code == 200
    assert train_resp.json()["status"] == "trained"

    # Results endpoint
    res_resp = client.get(f"/api/v1/analyses/{aid}/results", headers={"Authorization": "Bearer t"})
    assert res_resp.status_code == 200
    assert res_resp.json()["status"] == "trained"

    # CSV lookup upload
    lookup_csv = b"tier,multiplier\nGold,2\nSilver,1.5\n"
    lookup_resp = client.post(
        f"/api/v1/analyses/{aid}/lookup-tables",
        headers={"Authorization": "Bearer t", "Idempotency-Key": "lookup-1"},
        data={"name": "tier_rates"},
        files={"file": ("tier_rates.csv", io.BytesIO(lookup_csv), "text/csv")},
    )
    assert lookup_resp.status_code == 201
    assert lookup_resp.json()["name"] == "tier_rates"
    assert lookup_resp.json()["row_count"] == 2

    # Formula catalogue & validate
    fn_resp = client.get("/api/v1/functions", headers={"Authorization": "Bearer t"})
    assert fn_resp.status_code == 200
    val_resp = client.post(
        f"/api/v1/analyses/{aid}/formulas/validate",
        headers={"Authorization": "Bearer t"},
        json={"formula": "=VLOOKUP(tier, tier_rates, 2, FALSE)"},
    )
    assert val_resp.status_code == 200
    assert val_resp.json()["valid"] is True

    # Single, Batch, and What-If predictions
    single_resp = client.post(
        f"/api/v1/analyses/{aid}/predict",
        headers={"Authorization": "Bearer t", "Idempotency-Key": "pred-1"},
        json={"values": {"region": "North", "spend": 10.0}},
    )
    assert single_resp.status_code == 200
    assert "prediction" in single_resp.json()

    batch_csv = b"region,spend\nNorth,10\nSouth,12\n"
    batch_resp = client.post(
        f"/api/v1/analyses/{aid}/predict/batch",
        headers={"Authorization": "Bearer t", "Idempotency-Key": "batch-1"},
        files={"file": ("batch.csv", io.BytesIO(batch_csv), "text/csv")},
    )
    assert batch_resp.status_code == 200
    assert "prediction" in batch_resp.text

    tokens_before = deps["token_service"].tokens_left
    missing_resp = client.post(
        f"/api/v1/analyses/{aid}/predict/batch",
        headers={"Authorization": "Bearer t", "Idempotency-Key": "batch-2"},
        files={"file": ("batch.csv", io.BytesIO(b"region\nNorth\n"), "text/csv")},
    )
    assert missing_resp.status_code == 400
    assert missing_resp.json()["message"] == "Your file is missing: spend."
    assert deps["token_service"].tokens_left == tokens_before

    whatif_resp = client.post(
        f"/api/v1/analyses/{aid}/predict/what-if",
        headers={"Authorization": "Bearer t", "Idempotency-Key": "whatif-1"},
        json={
            "scenarios": [{"region": "North", "tier": "Gold", "base_spend": 5.0}],
            "formulas": {"spend": "=base_spend * VLOOKUP(tier, tier_rates, 2, FALSE)"},
        },
    )
    assert whatif_resp.status_code == 200
    assert len(whatif_resp.json()["predictions"]) == 1


def test_admin_audit_logging_and_email_outbox_rows() -> None:
    admin_client, admin_id, deps = _build_client(role="admin", aal="aal2")
    target_user_id = uuid4()
    deps["admin_repo"].emails[str(target_user_id)] = "buyer@example.com"

    # Seed a pending payment request from target user
    payment = deps["payment_repo"].create_request(
        user_id=target_user_id,
        name="Buyer",
        amount=1500,
        transaction_id="TX-1001",
    )
    pid = payment["id"]

    # Approve payment -> updates profile, logs audit, creates & sends email_outbox row
    app_resp = admin_client.post(
        f"/api/v1/admin/payments/{pid}/approve",
        headers={"Authorization": "Bearer t"},
    )
    assert app_resp.status_code == 200
    assert app_resp.json()["status"] == "approved"

    outbox_rows = list(deps["outbox_repo"].rows.values())
    assert len(outbox_rows) == 1
    assert outbox_rows[0]["template"] == "payment_approved"
    assert outbox_rows[0]["recipient"] == "buyer@example.com"
    assert outbox_rows[0]["status"] == "sent"

    # Suspend, reactivate, downgrade, grant tokens -> all audited
    statuses = [
        admin_client.post(
            f"/api/v1/admin/users/{target_user_id}/{action}",
            headers={"Authorization": "Bearer t"},
        ).json()["status"]
        for action in ("suspend", "reactivate", "downgrade")
    ]
    assert statuses == ["suspended", "active", "active"]
    admin_client.post(
        "/api/v1/admin/tokens/grant",
        headers={"Authorization": "Bearer t", "Idempotency-Key": "grant"},
        json={"user_id": str(target_user_id), "amount": 25, "reason": "Support credit"},
    )

    audit_resp = admin_client.get(
        "/api/v1/admin/audit-log",
        headers={"Authorization": "Bearer t"},
    )
    assert audit_resp.status_code == 200
    actions = [row["action"] for row in audit_resp.json()]
    assert actions == [
        "payment_approved",
        "user_suspended",
        "user_reactivated",
        "user_downgraded",
        "tokens_granted",
    ]


def test_history_premium_gate_and_payment_duplicate_rules() -> None:
    free_client, _, _ = _build_client(plan="free")
    hist_resp = free_client.get("/api/v1/history", headers={"Authorization": "Bearer t"})
    assert hist_resp.status_code == 403
    assert hist_resp.json()["code"] == "HISTORY_PREMIUM_ONLY"

    # Payment submission duplicate rules
    p1 = free_client.post(
        "/api/v1/payments",
        headers={"Authorization": "Bearer t"},
        json={"name": "User A", "amount": 1500, "transaction_id": "TX-DUP"},
    )
    assert p1.status_code == 201

    # Same user repeats TX-DUP -> 409
    p2 = free_client.post(
        "/api/v1/payments",
        headers={"Authorization": "Bearer t"},
        json={"name": "User A", "amount": 1500, "transaction_id": "TX-DUP"},
    )
    assert p2.status_code == 409

    # Premium user can read saved history
    prem_client, prem_id, deps = _build_client(
        plan="premium",
        premium_until=datetime.now(UTC) + timedelta(days=15),
    )
    deps["report_repo"].create_report(
        user_id=prem_id,
        label="revenue",
        task="regression",
        headline_metric={"r2": 0.91},
        report_text="# Report",
    )
    prem_hist = prem_client.get("/api/v1/history", headers={"Authorization": "Bearer t"})
    assert prem_hist.status_code == 200
    assert len(prem_hist.json()) == 1


def test_lapsed_premium_keeps_reading_saved_reports() -> None:
    client, uid, deps = _build_client(
        plan="premium", premium_until=datetime.now(UTC) - timedelta(days=1)
    )
    saved = deps["report_repo"].create_report(
        user_id=uid,
        label="revenue",
        task="regression",
        headline_metric={"r2": 0.91},
        report_text="Report",
    )
    headers = {"Authorization": "Bearer t"}
    assert len(client.get("/api/v1/history", headers=headers).json()) == 1
    detail = client.get(f"/api/v1/history/{saved['id']}", headers=headers)
    assert detail.status_code == 200
    assert detail.json()["report_text"] == "Report"
    assert client.get(f"/api/v1/history/{uuid4()}", headers=headers).status_code == 404


def test_admin_payment_checks_and_user_emails() -> None:
    client, uid, deps = _build_client(role="admin", aal="aal2")
    repo = deps["payment_repo"]
    repo.create_request(user_id=uid, name="A", amount=2999, transaction_id="TX-1")
    repo.create_request(user_id=uuid4(), name="B", amount=2999, transaction_id="TX-1")
    repo.create_request(user_id=uid, name="A", amount=1000, transaction_id="TX-2")
    headers = {"Authorization": "Bearer t"}
    rows = client.get("/api/v1/admin/payments", headers=headers).json()
    assert [r["duplicate_transaction_id"] for r in rows] == [True, True, False]
    assert [r["amount_mismatch"] for r in rows] == [False, False, True]
    assert rows[0]["email"] == "target@example.com"
    assert rows[1]["email"] is None
    users = client.get("/api/v1/admin/users", headers=headers).json()
    assert users[0]["email"] == "target@example.com"


def test_admin_user_detail_and_analytics_period() -> None:
    client, uid, deps = _build_client(role="admin", aal="aal2")
    headers = {"Authorization": "Bearer t"}
    deps["payment_repo"].create_request(
        user_id=uid, name="A", amount=2999, transaction_id="TX-DETAIL"
    )
    detail = client.get(f"/api/v1/admin/users/{uid}", headers=headers).json()
    assert set(detail) == {"analyses_total", "payments"}
    assert detail["analyses_total"] == 4
    assert detail["payments"][0]["transaction_id"] == "TX-DETAIL"

    path = "/api/v1/admin/analytics"
    for query, days in [("", 30), ("?period=7d", 7), ("?period=12m", 365)]:
        assert client.get(path + query, headers=headers).json()["days"] == days
    assert client.get(f"{path}?period=5y", headers=headers).status_code == 422


def test_renewal_extends_from_the_current_end_date() -> None:
    ends = datetime.now(UTC) + timedelta(days=10)
    client, uid, deps = _build_client(role="admin", aal="aal2", plan="premium", premium_until=ends)
    payment = deps["payment_repo"].create_request(
        user_id=uid, name="A", amount=2999, transaction_id="TX-R"
    )
    path = f"/api/v1/admin/payments/{payment['id']}/approve"
    headers = {"Authorization": "Bearer t"}
    assert client.post(path, headers=headers).status_code == 200
    extended = datetime.fromisoformat(deps["admin_repo"].profiles[str(uid)]["premium_until"])
    assert extended == ends + timedelta(days=30)
    repeat = client.post(path, headers=headers)
    assert repeat.status_code == 409
    assert repeat.json()["code"] == "ALREADY_REVIEWED"


def test_bad_prediction_input_is_refunded_and_explained() -> None:
    client, uid, deps = _build_client()
    aid = _seed_analysis(deps, uid)
    headers = {"Authorization": "Bearer t"}
    client.post(
        f"/api/v1/analyses/{aid}/train",
        headers={**headers, "Idempotency-Key": "train"},
        json={"label": "revenue", "inputs": ["region", "spend"]},
    )
    resp = client.post(
        f"/api/v1/analyses/{aid}/predict",
        headers={**headers, "Idempotency-Key": "bad"},
        json={"values": {"region": "North", "spend": "abc"}},
    )
    assert resp.status_code == 400
    assert resp.json()["code"] == "INVALID_PREDICTION_INPUT"
    assert len(deps["token_service"].refunded) == 1


def test_oversized_upload_reports_real_size() -> None:
    client, _, _ = _build_client()
    resp = client.post(
        "/api/v1/analyses",
        headers={"Authorization": "Bearer t", "Idempotency-Key": "big"},
        files={"file": ("data.csv", io.BytesIO(b"a,b\n" + b"1,2\n" * 3_250_000), "text/csv")},
    )
    assert resp.status_code == 400
    assert resp.json()["code"] == "FILE_TOO_LARGE"
    assert "12.4" in resp.json()["message"]


def test_analysis_count_reads_the_total_from_the_range_header() -> None:
    ranges = iter(["0-0/12", "*/0"])
    transport = httpx.MockTransport(
        lambda _: httpx.Response(206, json=[], headers={"Content-Range": next(ranges)})
    )
    repo = SupabaseAdminRepository(
        "https://example.supabase.co", "secret", client=httpx.Client(transport=transport)
    )
    assert [repo.count_analyses(uuid4()) for _ in range(2)] == [12, 0]
