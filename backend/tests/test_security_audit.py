"""One test per finding of the full security audit; each one fails on the code before its fix."""

import io
import json
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import uuid4

import httpx
import pandas as pd
import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

import app.api.analyses as analyses_api
import scripts.seed_admins as seed_admins
from app.config import Settings
from app.core.rate_limit import load_rate_limit_rules
from app.main import create_app
from app.ml.cleaner import escape_formulas
from app.ml.formulas import FormulaError, evaluate_formula, referenced_names
from app.ml.loader import load_dataframe, widest_row
from app.ml.predict import predict_what_if
from app.services.payments import SupabasePaymentRepository, transaction_key
from app.services.plans import get_limits, load_messages
from app.services.tokens import SupabaseTokenStore
from tests.conftest import TEST_ENV
from tests.test_phase8_api import _build_client, _seed_analysis
from tests.test_phase12_hardening import _FakeRetentionRepo
from tests.test_security import AUTH, CSV, PRODUCTION, _load_error

TRAINING = {"label": "revenue", "inputs": ["region", "spend"]}
ROW = {"region": "North", "spend": 10}


def _keyed() -> dict[str, str]:
    return {**AUTH, "Idempotency-Key": str(uuid4())}


def _trained_client(tokens_left: int = 300) -> tuple[TestClient, str, dict[str, Any]]:
    client, uid, deps = _build_client(tokens_left=tokens_left)
    client = TestClient(client.app, raise_server_exceptions=False)
    analysis = f"/api/v1/analyses/{_seed_analysis(deps, uid)}"
    assert client.post(f"{analysis}/train", headers=_keyed(), json=TRAINING).status_code == 200
    return client, analysis, deps


def _admin_client(**options: Any) -> tuple[TestClient, Any, dict[str, Any]]:
    client, uid, deps = _build_client(role="admin", aal="aal2", **options)
    return TestClient(client.app, raise_server_exceptions=False), uid, deps


@pytest.mark.parametrize(
    ("content", "width"),
    [
        (b"", 1),
        (b"a", 1),
        (b"a,b\n1,2\n", 2),
        (b"a\rb,c,d\r", 3),
        (b'"a\n,,,",b\r\n1,2,3\r\n', 3),
        (b'"a""b,",c\n', 2),
        (b'"","x,y,z"\n', 2),
        (b'5" pipe,x\nq",1,2\n', 3),
        (b'x",' + b"," * 50 + b"\n", 52),
        ("name,städte\n".encode("cp1252"), 2),
    ],
)
def test_the_longest_row_is_counted_like_pandas_reads_it(content: bytes, width: int) -> None:
    assert widest_row(content) == width


@pytest.mark.parametrize("first_row", [b"", b"a,b\n"])
def test_a_file_of_commas_is_refused_before_it_costs_anything(first_row: bytes) -> None:
    start = time.monotonic()
    error = _load_error("a.csv", first_row + b"," * (10 * 1024 * 1024 - 10))
    assert error.code == "TOO_MANY_COLUMNS"
    assert time.monotonic() - start < 2


def test_rows_longer_than_the_header_are_refused_and_normal_files_are_not() -> None:
    assert _load_error("a.csv", b"a,b\n1,2,3\n4,5,6\n").code == "CORRUPT_FILE"
    df = load_dataframe("a.csv", b'a,b\n"1,5",2\n3,\n', max_upload_mb=10, max_rows=100)
    assert df["a"].tolist() == ["1,5", "3"]


def test_formula_text_cannot_grow_without_limit() -> None:
    limit = 32767
    row = {"x": "a" * limit}
    assert evaluate_formula('=x & ""', row) == row["x"]
    with pytest.raises(FormulaError, match="Text exceeds"):
        evaluate_formula('=x & "b"', row)
    with pytest.raises(FormulaError, match="too long"):
        predict_what_if(
            pipeline=None,
            scenarios=[row] * 40,
            input_cols=["x"],
            column_types={"x": "category"},
            formulas={"x": "=x"},
        )


def test_formulas_fill_only_model_inputs() -> None:
    client, analysis, deps = _trained_client()
    left = deps["token_service"].tokens_left
    body = {"scenarios": [ROW], "formulas": {"extra": "=1+1"}}
    response = client.post(f"{analysis}/predict/what-if", headers=_keyed(), json=body)
    assert response.status_code == 400
    assert response.json()["code"] == "INVALID_PREDICTION_INPUT"
    assert len(deps["token_service"].refunded) == 1
    assert deps["token_service"].tokens_left >= left - 1


def test_an_input_column_counts_once_in_training() -> None:
    client, uid, deps = _build_client()
    url = f"/api/v1/analyses/{_seed_analysis(deps, uid)}/train"
    body = {"label": "revenue", "inputs": ["spend", "spend"]}
    response = client.post(url, headers=_keyed(), json=body)
    assert response.status_code == 400
    assert response.json()["code"] == "INVALID_TRAINING_CONFIG"
    assert deps["token_service"].consumed == []


@pytest.fixture
def paused_training(monkeypatch: pytest.MonkeyPatch) -> tuple[threading.Event, list[int]]:
    """Hold every training until the event is set, and count the runs."""
    released, runs = threading.Event(), []
    train_model = analyses_api.train_model

    def wait_then_train(*args: Any, **kwargs: Any) -> Any:
        runs.append(1)
        assert released.wait(30)
        return train_model(*args, **kwargs)

    monkeypatch.setattr(analyses_api, "train_model", wait_then_train)
    return released, runs


def test_parallel_trainings_of_one_analysis_run_and_cost_once(paused_training) -> None:
    released, runs = paused_training
    client, uid, deps = _build_client(tokens_left=300)
    url = f"/api/v1/analyses/{_seed_analysis(deps, uid)}/train"
    with ThreadPoolExecutor(5) as pool:
        sent = [pool.submit(client.post, url, headers=_keyed(), json=TRAINING) for _ in range(5)]
        while sum(item.done() for item in sent) < 4:
            time.sleep(0.01)
        released.set()
    assert sorted(item.result().status_code for item in sent) == [200, 409, 409, 409, 409]
    assert len(runs) == len(deps["token_service"].consumed) == 1


def test_a_full_training_queue_answers_at_once(paused_training) -> None:
    released, _ = paused_training
    client, uid, deps = _build_client(tokens_left=300)
    places = get_limits()["max_queued_trainings"]
    urls = [f"/api/v1/analyses/{_seed_analysis(deps, uid)}/train" for _ in range(places + 1)]
    with ThreadPoolExecutor(len(urls)) as pool:
        sent = [pool.submit(client.post, url, headers=_keyed(), json=TRAINING) for url in urls]
        while not any(item.done() for item in sent):
            time.sleep(0.01)
        refused = next(item for item in sent if item.done()).result()
        assert client.get("/api/v1/health").status_code == 200
        released.set()
    assert refused.status_code == 429
    assert refused.json()["message"] == load_messages()["status"]["TRAINING_BUSY"]
    assert [item.result().status_code for item in sent].count(200) == places


def test_an_analysis_has_a_limited_number_of_lookup_tables() -> None:
    client, uid, deps = _build_client(tokens_left=300)
    url = f"/api/v1/analyses/{_seed_analysis(deps, uid)}/lookup-tables"
    answers = [
        client.post(url, headers=_keyed(), files={"file": ("t.csv", CSV)}, data={"name": f"t{n}"})
        for n in range(get_limits()["max_lookup_tables"] + 1)
    ]
    assert [answer.status_code for answer in answers] == [201] * 5 + [409]
    assert answers[-1].json()["code"] == "TOO_MANY_LOOKUP_TABLES"
    assert len(deps["storage"].objects) == 1 + 5


def test_only_the_tables_that_formulas_name_are_read(monkeypatch: pytest.MonkeyPatch) -> None:
    client, analysis, deps = _trained_client()
    for name in ("used", "unused"):
        files = {"file": ("t.csv", CSV)}
        client.post(f"{analysis}/lookup-tables", headers=_keyed(), files=files, data={"name": name})
    paths = {row["name"]: row["file_path"] for row in deps["analysis_repo"].lookups}
    read: list[str] = []
    download = deps["storage"].download_bytes
    monkeypatch.setattr(
        deps["storage"], "download_bytes", lambda path: (read.append(path), download(path))[1]
    )
    body = {"scenarios": [ROW], "formulas": {"spend": "=INDEX(used!spend, 3)"}}
    response = client.post(f"{analysis}/predict/what-if", headers=_keyed(), json=body)
    assert response.status_code == 200
    assert response.json()["predictions"][0]["values"]["spend"] == 2
    assert paths["used"] in read
    assert paths["unused"] not in read
    assert referenced_names(["=IF(a>1, t!x, [my col])", "=-b"]) == {"a", "t", "my col", "b"}


def test_a_failed_upgrade_leaves_the_payment_open(monkeypatch: pytest.MonkeyPatch) -> None:
    client, uid, deps = _admin_client()
    payment = deps["payment_repo"].create_request(
        user_id=uid, name="A", amount=2999, transaction_id="TX-1"
    )
    url = f"/api/v1/admin/payments/{payment['id']}/approve"

    def fail(*_args: Any) -> None:
        raise httpx.ConnectError("down")

    with monkeypatch.context() as patch:
        patch.setattr(deps["admin_repo"], "update_user_profile", fail)
        assert client.post(url, headers=AUTH).status_code == 500
    assert payment["status"] == "pending"
    assert client.post(url, headers=AUTH).status_code == 200
    assert deps["admin_repo"].profiles[str(uid)]["plan"] == "premium"


def test_two_approvals_at_once_give_sixty_days(monkeypatch: pytest.MonkeyPatch) -> None:
    client, uid, deps = _admin_client()
    profile = client.app.state.auth_repo._profile
    get_profile = client.app.state.auth_repo.get_profile

    def slow_profile(user_id: Any) -> dict[str, Any]:
        row = dict(get_profile(user_id))
        time.sleep(0.1)
        return row

    monkeypatch.setattr(client.app.state.auth_repo, "get_profile", slow_profile)
    monkeypatch.setattr(
        deps["admin_repo"], "update_user_profile", lambda _user, fields: profile.update(fields)
    )
    urls = [
        "/api/v1/admin/payments/{id}/approve".format(
            **deps["payment_repo"].create_request(
                user_id=uid, name="A", amount=2999, transaction_id=name
            )
        )
        for name in ("TX-1", "TX-2")
    ]
    with ThreadPoolExecutor(2) as pool:
        answers = list(pool.map(lambda url: client.post(url, headers=AUTH), urls))
    assert [answer.status_code for answer in answers] == [200, 200]
    left = datetime.fromisoformat(profile["premium_until"]) - datetime.now(UTC)
    assert left > timedelta(days=59)


def test_reopening_touches_only_an_approved_payment() -> None:
    sent: list[httpx.Request] = []

    def answer(request: httpx.Request) -> httpx.Response:
        sent.append(request)
        return httpx.Response(204)

    repo = SupabasePaymentRepository(
        "https://db.example", "secret", client=httpx.Client(transport=httpx.MockTransport(answer))
    )
    payment_id = uuid4()
    repo.reopen_request(payment_id)
    assert dict(sent[0].url.params) == {"id": f"eq.{payment_id}", "status": "eq.approved"}


@pytest.mark.parametrize("spelling", ["tx-9001", "TX 9001", "TX9001.", "ＴＸ-9001", "tx\u200b9001"])
def test_another_spelling_is_the_same_transaction(spelling: str) -> None:
    assert transaction_key(spelling) == transaction_key("TX-9001")
    client, uid, deps = _build_client()
    repo = deps["payment_repo"]
    body = {"name": "A", "amount": 2999, "transaction_id": "TX-9001"}
    assert client.post("/api/v1/payments", headers=AUTH, json=body).status_code == 201
    body["transaction_id"] = spelling
    assert client.post("/api/v1/payments", headers=AUTH, json=body).status_code == 409

    repo.create_request(user_id=uuid4(), name="B", amount=2999, transaction_id=spelling)
    admin, _, _ = _admin_client()
    admin.app.state.payment_repo = repo
    rows = admin.get("/api/v1/admin/payments", headers=AUTH).json()
    assert [row["duplicate_transaction_id"] for row in rows] == [True, True]
    assert [row["transaction_id"] for row in rows] == ["TX-9001", spelling]


def test_a_transaction_id_needs_letters_or_digits() -> None:
    client, _, _ = _build_client()
    body = {"name": "A", "amount": 2999, "transaction_id": "---"}
    response = client.post("/api/v1/payments", headers=AUTH, json=body)
    assert response.json()["code"] == "INVALID_TRANSACTION_ID"


@pytest.mark.parametrize(
    ("minutes", "status"), [(1, 200), (479, 200), (481, 401), (None, 401), ("text", 401)]
)
def test_an_admin_session_ends_eight_hours_after_the_login(minutes: Any, status: int) -> None:
    client, uid, _ = _admin_client()
    now = int(datetime.now(UTC).timestamp())
    # The token itself is always new, because the browser renews it every hour.
    claims: dict[str, Any] = {"sub": str(uid), "email": "a@example.com", "aal": "aal2", "iat": now}
    if minutes == "text":
        claims["amr"] = ["password", "totp"]
    elif minutes is not None:
        login = {"method": "password", "timestamp": now - minutes * 60}
        claims["amr"] = [{"method": "totp", "timestamp": now - minutes * 60 + 30}, login]
    client.app.state.token_verifier.verify = lambda _token: claims
    response = client.get("/api/v1/admin/payments", headers=AUTH)
    assert response.status_code == status
    if status == 401:
        assert response.json()["code"] == "SESSION_EXPIRED"


@pytest.mark.parametrize("path", ["payments/price", "payments/mine", "history", "admin/users"])
def test_reads_that_load_lists_are_limited(path: str) -> None:
    client, _, _ = _admin_client()
    limit = load_rate_limit_rules()["read"].max_requests
    codes = [client.get(f"/api/v1/{path}", headers=AUTH).status_code for _ in range(limit + 1)]
    assert 429 not in codes[:limit]
    assert codes[limit] == 429


def test_guessing_the_cleanup_secret_is_limited_but_the_real_one_still_works() -> None:
    client, _, _ = _build_client()
    limit = load_rate_limit_rules()["cleanup_wrong_secret"].max_requests
    url = "/api/v1/internal/cleanup"
    wrong = {"X-Cleanup-Secret": "wrong"}
    codes = [client.post(url, headers=wrong).status_code for _ in range(limit + 1)]
    assert codes == [401] * limit + [429]
    client.app.state.retention_repo = _FakeRetentionRepo([], [], [])
    right = {"X-Cleanup-Secret": TEST_ENV["CLEANUP_SECRET"]}
    assert client.post(url, headers=right).status_code == 200


@pytest.mark.parametrize(
    "formula",
    [
        "=(0-8)^0.5",
        "=POWER(-8, 0.5)",
        "=10^400",
        "=POWER(10, 400)",
        "=2²",
        "=INDEX(5, 1)",
        "=1e",
        "=10^308*10",
        "=0-10^308*10",
        "=t",
        "=t!spend",
    ],
)
def test_impossible_formulas_are_explained(formula: str) -> None:
    client, analysis, _ = _trained_client()
    files = {"file": ("t.csv", CSV)}
    client.post(f"{analysis}/lookup-tables", headers=_keyed(), files=files, data={"name": "t"})
    body = {"scenarios": [ROW], "formulas": {"spend": formula}}
    response = client.post(f"{analysis}/predict/what-if", headers=_keyed(), json=body)
    assert response.status_code == 400, response.text
    assert response.json()["code"] == "FORMULA_ERROR"


@pytest.mark.parametrize("value", [[1], {"a": 1}, float("inf"), 10**400])
def test_a_prediction_value_is_one_plain_value(value: Any) -> None:
    client, analysis, _ = _trained_client()
    row = {**ROW, "spend": value}
    for path, body in (("predict", {"values": row}), ("predict/what-if", {"scenarios": [row]})):
        response = client.post(
            f"{analysis}/{path}",
            headers={**_keyed(), "Content-Type": "application/json"},
            content=json.dumps(body),
        )
        assert response.status_code in {400, 422}, response.text


@pytest.mark.parametrize(
    ("columns", "options", "status"),
    [
        (["spend"], {"decimals": [1]}, 422),
        (["spend"], {"unknown": "x" * 1000}, 422),
        (["spend"], {"decimals": 9}, 400),
        (["spend"], {"format": None}, 400),
        (["spend", "spend"], {}, 400),
        (["spend", "revenue"], {"trendline": True, "labels": True, "legend_position": "top"}, 200),
        (["region", "spend"], {"format": "currency", "decimals": 0, "sort": "asc"}, 200),
    ],
)
def test_charts_take_only_known_options(columns: list[str], options: dict, status: int) -> None:
    client, uid, deps = _build_client()
    aid = _seed_analysis(deps, uid)
    client = TestClient(client.app, raise_server_exceptions=False)
    body = {"columns": columns, "options": options}
    response = client.post(f"/api/v1/analyses/{aid}/chart", headers=AUTH, json=body)
    assert response.status_code == status, response.text
    if status == 200:
        assert deps["analysis_repo"].get_analysis(aid)["chart_options"]["options"] == options


def test_a_blank_lookup_cell_is_a_blank_value() -> None:
    client, analysis, _ = _trained_client()
    files = {"file": ("t.csv", b"k,v\na,1\nb,\n")}
    client.post(f"{analysis}/lookup-tables", headers=_keyed(), files=files, data={"name": "t"})
    body = {"scenarios": [ROW], "formulas": {"spend": '=VLOOKUP("b", t, 2, FALSE)'}}
    response = client.post(f"{analysis}/predict/what-if", headers=_keyed(), json=body)
    assert response.status_code == 200, response.text
    assert response.json()["predictions"][0]["values"]["spend"] is None


def test_a_payment_amount_fits_the_database() -> None:
    client, _, _ = _build_client()
    body = {"name": "A", "amount": 10**10, "transaction_id": "TX-1"}
    assert client.post("/api/v1/payments", headers=AUTH, json=body).status_code == 422
    body["amount"] = 10**10 - 1
    assert client.post("/api/v1/payments", headers=AUTH, json=body).status_code == 201


def test_downloaded_predictions_hold_no_live_formulas() -> None:
    texts = ["=1+1", "@SUM(A1)", "+cmd", "-cmd", "\t=1", "-12,000", "plain", None]
    table = pd.DataFrame({"=head": texts, "change": [-1.5] * len(texts)})
    escaped = escape_formulas(table)
    assert list(escaped.columns) == ["'=head", "change"]
    assert escaped["'=head"].tolist() == [
        "'=1+1",
        "'@SUM(A1)",
        "'+cmd",
        "'-cmd",
        "'\t=1",
        "-12,000",
        "plain",
        None,
    ]
    assert escaped["change"].tolist() == [-1.5] * len(texts)
    assert table["=head"].tolist() == texts

    client, analysis, _ = _trained_client()
    sent = b"region,spend,note\nNorth,10,=1+1\nSouth,-3,ok\n"
    response = client.post(
        f"{analysis}/predict/batch", headers=_keyed(), files={"file": ("b.csv", sent)}
    )
    result = pd.read_csv(io.BytesIO(response.content))
    assert result["note"].tolist() == ["'=1+1", "ok"]
    assert result["spend"].tolist() == [10, -3]


def test_answers_are_not_kept_in_caches_and_browsers_may_send_only_what_is_used() -> None:
    client, _, _ = _build_client()
    answer = client.get("/api/v1/me", headers={**AUTH, "Origin": "http://localhost:5173"})
    assert answer.headers["Cache-Control"] == "no-store"
    assert "Access-Control-Allow-Credentials" not in answer.headers

    def preflight(method: str, header: str) -> int:
        return client.options(
            "/api/v1/me",
            headers={
                "Origin": "http://localhost:5173",
                "Access-Control-Request-Method": method,
                "Access-Control-Request-Headers": header,
            },
        ).status_code

    for header in ("authorization", "content-type", "idempotency-key"):
        assert preflight("PATCH", header) == 200
    assert preflight("DELETE", "authorization") == 400
    assert preflight("POST", "x-cleanup-secret") == 400


@pytest.mark.parametrize(
    "change",
    [
        {"ADMIN_MFA_REQUIRED": "false"},
        {"APP_CORS_ORIGINS": "http://focusda.example"},
        {"APP_CORS_ORIGINS": "https://focusda.example,http://localhost:5173"},
    ],
)
def test_production_refuses_weak_settings(change: dict[str, str]) -> None:
    create_app(Settings(_env_file=None, **{**PRODUCTION, "APP_ENV": "production"}))
    with pytest.raises(ValidationError):
        Settings(_env_file=None, **{**PRODUCTION, "APP_ENV": "production", **change})


def test_another_users_analysis_looks_like_a_missing_one() -> None:
    client, _, deps = _build_client()
    foreign = _seed_analysis(deps, uuid4())
    answers = [
        client.get(f"/api/v1/analyses/{aid}/results", headers=AUTH) for aid in (foreign, uuid4())
    ]
    assert [answer.status_code for answer in answers] == [404, 404]
    assert answers[0].json() == answers[1].json()


def test_a_repeated_grant_adds_tokens_once() -> None:
    client, uid, deps = _admin_client(tokens_left=0)
    url = "/api/v1/admin/tokens/grant"
    body = {"user_id": str(uid), "amount": 25, "reason": " Support "}
    assert client.post(url, headers=AUTH, json=body).status_code == 400
    headers = _keyed()
    left = [client.post(url, headers=headers, json=body).json()["tokens_left"] for _ in range(2)]
    assert left == [25, 25]
    assert client.post(url, headers=_keyed(), json=body).json()["tokens_left"] == 50
    assert len(deps["admin_repo"].audit_log) == 2
    assert deps["admin_repo"].audit_log[0]["details"]["reason"] == "Support"
    assert client.post(url, headers=_keyed(), json={**body, "reason": "  "}).status_code == 422


@pytest.mark.parametrize(("code", "granted"), [("23505", False), ("23503", None)])
def test_only_a_used_key_counts_as_a_repeated_grant(code: str, granted: bool | None) -> None:
    transport = httpx.MockTransport(lambda _request: httpx.Response(409, json={"code": code}))
    store = SupabaseTokenStore(
        "https://db.example", "secret", client=httpx.Client(transport=transport)
    )
    grant = {"user_id": uuid4(), "amount": 5, "admin_id": uuid4(), "note": "n"}
    if granted is None:
        with pytest.raises(httpx.HTTPStatusError):
            store.grant_tokens(**grant, idempotency_key="k")
    else:
        assert store.grant_tokens(**grant, idempotency_key="k") is granted


def test_users_do_not_see_who_reviewed_their_payment() -> None:
    client, uid, deps = _build_client()
    row = deps["payment_repo"].create_request(
        user_id=uid, name="A", amount=2999, transaction_id="TX-1"
    )
    row["reviewed_by"] = str(uuid4())
    listed = client.get("/api/v1/payments/mine", headers=AUTH).json()
    fields = {"id", "status", "amount", "transaction_id", "created_at"}
    assert [entry.keys() for entry in listed] == [fields]


def test_the_seed_script_starts(monkeypatch: pytest.MonkeyPatch) -> None:
    emails = ",".join(f"admin{number}@example.com" for number in range(6))
    settings = Settings(_env_file=None, **TEST_ENV, ADMIN_SEED_EMAILS=emails)
    monkeypatch.setattr(seed_admins, "get_settings", lambda: settings)
    monkeypatch.setattr(seed_admins.getpass, "getpass", lambda _prompt: "a-long-password")
    monkeypatch.setattr(seed_admins, "_existing_admins", lambda *_args: 6)
    with pytest.raises(RuntimeError, match="already exist"):
        seed_admins.seed_admins()
