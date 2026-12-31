import asyncio
import io
import json
import re
import time
import zipfile
from typing import Any
from uuid import uuid4

import httpx
import jwt
import pandas as pd
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi.testclient import TestClient
from jwt.algorithms import ECAlgorithm
from openpyxl import Workbook
from starlette.formparsers import MultiPartParser

from app.config import Settings
from app.core.auth import JwksTokenVerifier, SupabaseAuthRepository
from app.core.errors import AppError
from app.core.rate_limit import load_rate_limit_rules
from app.main import create_app
from app.ml.formulas import FormulaError
from app.ml.loader import load_dataframe
from app.ml.predict import predict_what_if
from tests.conftest import TEST_ENV
from tests.test_contact import MESSAGE, RecordingProvider, make_client
from tests.test_phase8_api import _build_client, _seed_analysis

PRODUCTION = {
    **TEST_ENV,
    "EMAIL_PROVIDER": "resend",
    "APP_CORS_ORIGINS": "https://focusda.example",
}
AUTH = {"Authorization": "Bearer t"}
KEYED = {**AUTH, "Idempotency-Key": "same-key"}
CSV = b"region,spend\n" + b"".join(b"North,%d\n" % number for number in range(80))


def _workbook(sheet_data: bytes) -> bytes:
    """Build a small workbook whose sheet holds the given raw rows."""
    source = io.BytesIO()
    book = Workbook()
    book.active.append(["a", "b"])
    book.save(source)
    target = io.BytesIO()
    with (
        zipfile.ZipFile(source) as original,
        zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED) as changed,
    ):
        for name in original.namelist():
            data = original.read(name)
            if name.endswith("sheet1.xml"):
                data = re.sub(
                    b"<sheetData>.*</sheetData>",
                    b"<sheetData>" + sheet_data + b"</sheetData>",
                    data,
                    flags=re.DOTALL,
                )
            changed.writestr(name, data)
    return target.getvalue()


def _load_error(filename: str, content: bytes) -> AppError:
    with pytest.raises(AppError) as caught:
        load_dataframe(filename, content, max_upload_mb=10, max_rows=100)
    return caught.value


def test_reading_a_workbook_stops_at_the_row_limit(monkeypatch: pytest.MonkeyPatch) -> None:
    content = _workbook(b"<row><c><v>1</v></c><c><v>1</v></c></row>" * 5000)
    lengths: list[int] = []
    read_excel = pd.read_excel

    def spy(*args: Any, **kwargs: Any):
        frame = read_excel(*args, **kwargs)
        lengths.append(len(frame))
        return frame

    monkeypatch.setattr("app.ml.loader.pd.read_excel", spy)
    error = _load_error("a.xlsx", content)
    assert error.code == "TOO_MANY_ROWS"
    assert "more than 100 rows" in error.message
    assert lengths == [101]


def test_a_workbook_that_unpacks_to_a_huge_size_is_refused_unread(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr("app.ml.loader.pd.read_excel", lambda *_a, **_k: pytest.fail("was read"))
    content = _workbook(b" " * (101 * 1024 * 1024))
    assert len(content) < 1024 * 1024
    assert _load_error("a.xlsx", content).code == "FILE_TOO_LARGE"


def test_too_many_columns_are_refused() -> None:
    header = ",".join(f"c{number}" for number in range(1001))
    error = _load_error("a.csv", f"{header}\n".encode())
    assert error.code == "TOO_MANY_COLUMNS"
    assert "1,001" in error.message


def test_a_used_key_buys_no_second_step() -> None:
    client, uid, deps = _build_client(tokens_left=40)
    analysis = f"/api/v1/analyses/{_seed_analysis(deps, uid)}"
    training = {"label": "revenue", "inputs": ["spend", "region"]}
    assert client.post(f"{analysis}/train", headers=KEYED, json=training).status_code == 200
    left = deps["token_service"].tokens_left

    values = {"spend": 10, "region": "North"}
    tries = [
        client.post(f"{analysis}/train", headers=KEYED, json=training),
        client.post(f"{analysis}/predict", headers=KEYED, json={"values": values}),
        client.post(f"{analysis}/predict/what-if", headers=KEYED, json={"scenarios": [values]}),
        client.post(f"{analysis}/predict/batch", headers=KEYED, files={"file": ("b.csv", CSV)}),
        client.post(
            f"{analysis}/lookup-tables",
            headers=KEYED,
            files={"file": ("b.csv", CSV)},
            data={"name": "prices"},
        ),
        client.post("/api/v1/analyses", headers=KEYED, files={"file": ("b.csv", CSV)}),
    ]
    # Training and uploads refuse the key; other predictions are charged like new ones.
    refused = "REQUEST_ALREADY_USED"
    assert [response.json().get("code") for response in (tries[0], *tries[4:])] == [refused] * 3
    assert [response.status_code for response in tries[1:4]] == [200] * 3
    assert deps["token_service"].tokens_left < left - 2
    # Nothing of the refused uploads stays behind.
    assert deps["analysis_repo"].lookups == []
    assert len(deps["analysis_repo"].analyses) == 1


def test_only_an_exact_repeat_of_a_prediction_is_free() -> None:
    client, uid, deps = _build_client(tokens_left=40)
    aid = _seed_analysis(deps, uid)
    analysis = f"/api/v1/analyses/{aid}"
    tokens = deps["token_service"]

    def train(key: str, inputs: list[str]) -> None:
        headers = {**AUTH, "Idempotency-Key": key}
        body = {"label": "revenue", "inputs": inputs}
        assert client.post(f"{analysis}/train", headers=headers, json=body).status_code == 200

    def cost(path: str, **sent: Any) -> tuple[int, bytes]:
        before = tokens.tokens_left
        response = client.post(f"{analysis}/{path}", headers=KEYED, **sent)
        assert response.status_code == 200
        return before - tokens.tokens_left, response.content

    train("t1", ["spend", "region"])
    values = {"spend": 10, "region": "North"}
    more = {**values, "spend": 12}
    what_if = {"scenarios": [values, more]}
    requests = [
        ("predict", {"json": {"values": values}}, {"json": {"values": more}}),
        ("predict/what-if", {"json": what_if}, {"json": {"scenarios": [more, more]}}),
        (
            "predict/batch",
            {"files": {"file": ("b.csv", CSV)}},
            {"files": {"file": ("b.csv", CSV + b"North,5\n")}},
        ),
    ]
    for path, sent, other in requests:
        price, answer = cost(path, **sent)
        assert price > 0
        assert cost(path, **sent) == (0, answer)
        assert cost(path, **other)[0] == price

    # A new lookup table or model can change the answer, so it is paid for again.
    deps["analysis_repo"].lookups.append(
        {"id": "l1", "analysis_id": str(aid), "name": "prices", "file_path": "prices.csv"}
    )
    deps["storage"].upload_bytes("prices.csv", b"a,b\n1,2\n", "text/csv")
    assert cost("predict/what-if", json=what_if)[0] > 0
    train("t2", ["spend"])
    assert cost("predict", json={"values": values})[0] > 0


def test_a_failed_repeat_pays_nothing_back(monkeypatch: pytest.MonkeyPatch) -> None:
    client, uid, deps = _build_client(tokens_left=40)
    analysis = f"/api/v1/analyses/{_seed_analysis(deps, uid)}"
    training = {"label": "revenue", "inputs": ["spend"]}
    client.post(f"{analysis}/train", headers=KEYED, json=training)
    sent = {"headers": KEYED, "json": {"values": {"spend": 10}}}
    assert client.post(f"{analysis}/predict", **sent).status_code == 200
    left = deps["token_service"].tokens_left

    def fail(*_args: Any, **_kwargs: Any) -> None:
        raise ValueError("broken")

    monkeypatch.setattr("app.api.predictions.predict_single", fail)
    assert client.post(f"{analysis}/predict", **sent).status_code == 400
    assert deps["token_service"].tokens_left == left


def test_a_file_is_read_only_after_the_login_check(monkeypatch: pytest.MonkeyPatch) -> None:
    client, _, _ = _build_client()
    monkeypatch.setattr(MultiPartParser, "parse", lambda _self: pytest.fail("file was read"))
    for path in ("", f"/{uuid4()}/lookup-tables", f"/{uuid4()}/predict/batch"):
        response = client.post(f"/api/v1/analyses{path}", files={"file": ("a.csv", CSV)})
        assert response.status_code == 401


def test_a_missing_file_is_explained() -> None:
    client, _, _ = _build_client()
    response = client.post("/api/v1/analyses", headers=KEYED, data={"file": "text"})
    assert response.status_code == 422
    assert response.json()["code"] == "VALIDATION_ERROR"


@pytest.mark.parametrize("known_size", [True, False])
def test_oversized_requests_are_refused(known_size: bool) -> None:
    client, _, _ = _build_client()
    body = b"x" * (1024 * 1024 + 1)
    response = client.post("/api/v1/contact", content=body if known_size else iter([body]))
    assert response.status_code == 413


def test_parallel_uploads_cannot_pass_the_daily_limit() -> None:
    client, _, _ = _build_client()

    async def upload_together() -> list[int]:
        transport = httpx.ASGITransport(app=client.app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as visitor:
            uploads = [
                visitor.post(
                    "/api/v1/analyses",
                    headers={**AUTH, "Idempotency-Key": f"key-{number}"},
                    files={"file": ("a.csv", CSV)},
                )
                for number in range(5)
            ]
            return [response.status_code for response in await asyncio.gather(*uploads)]

    assert sorted(asyncio.run(upload_together())) == [201, 409, 409, 409, 409]


def test_one_visitor_cannot_use_up_the_contact_form() -> None:
    provider = RecordingProvider()
    client = make_client(provider)
    limit = load_rate_limit_rules()["contact_visitor"].max_requests

    def send(number: int, address: str) -> int:
        body = {**MESSAGE, "email": f"visitor{number}@example.com"}
        headers = {"CF-Connecting-IP": address}
        return client.post("/api/v1/contact", json=body, headers=headers).status_code

    assert [send(number, "192.0.2.1") for number in range(limit + 1)] == [200] * limit + [429]
    assert send(99, "192.0.2.2") == 200


def test_the_contact_form_has_a_daily_total() -> None:
    rules = load_rate_limit_rules()
    client = make_client(RecordingProvider())
    limiter = client.app.state.rate_limiter
    for _ in range(rules["contact_daily"].max_requests):
        assert limiter.check("contact_daily", "all") is None
    assert client.post("/api/v1/contact", json=MESSAGE).status_code == 429


@pytest.mark.parametrize(
    ("bucket", "path", "body"),
    [
        ("chart", "chart", {"columns": ["spend"]}),
        ("formula_validate", "formulas/validate", {"formula": "=1+1"}),
    ],
)
def test_charts_and_formula_checks_are_limited(bucket: str, path: str, body: dict) -> None:
    client, uid, deps = _build_client()
    url = f"/api/v1/analyses/{_seed_analysis(deps, uid)}/{path}"
    limit = load_rate_limit_rules()[bucket].max_requests
    codes = [client.post(url, headers=AUTH, json=body).status_code for _ in range(limit + 1)]
    assert codes == [200] * limit + [429]


def test_all_formulas_share_one_time_limit(monkeypatch: pytest.MonkeyPatch) -> None:
    clock = iter(range(0, 1000, 2))
    monkeypatch.setattr("app.ml.predict.time.monotonic", lambda: next(clock))
    with pytest.raises(FormulaError, match="timed out"):
        predict_what_if(
            pipeline=None,
            scenarios=[{}],
            input_cols=[f"f{number}" for number in range(20)],
            column_types={},
            formulas={f"f{number}": "=1+1" for number in range(20)},
        )


def test_the_login_service_decides_whether_an_email_is_confirmed() -> None:
    answers = [{"email_confirmed_at": None}, {"email_confirmed_at": "2026-12-01T00:00:00Z"}]
    transport = httpx.MockTransport(lambda _request: httpx.Response(200, json=answers.pop(0)))
    repo = SupabaseAuthRepository(
        "https://db.example", "public", "secret", client=httpx.Client(transport=transport)
    )
    user_id = uuid4()
    # The third answer comes from memory, because only two were available.
    assert [repo.is_email_confirmed(user_id) for _ in range(3)] == [False, True, True]


@pytest.mark.parametrize(("environment", "status"), [("production", 404), ("development", 200)])
def test_the_route_list_is_hidden_in_production(environment: str, status: int) -> None:
    client = TestClient(
        create_app(Settings(_env_file=None, **{**PRODUCTION, "APP_ENV": environment}))
    )
    for path in ("/docs", "/redoc", "/openapi.json"):
        assert client.get(path).status_code == status


def test_tokens_with_made_up_keys_cause_no_requests(monkeypatch: pytest.MonkeyPatch) -> None:
    key = ec.generate_private_key(ec.SECP256R1())
    public = {**ECAlgorithm.to_jwk(key.public_key(), as_dict=True), "kid": "real", "use": "sig"}
    fetches: list[str] = []

    def open_url(_self: Any, request: Any, **_kwargs: Any) -> io.BytesIO:
        fetches.append(request.full_url)
        return io.BytesIO(json.dumps({"keys": [public]}).encode())

    monkeypatch.setattr("urllib.request.OpenerDirector.open", open_url)
    verifier = JwksTokenVerifier("https://db.example/jwks", "issuer")
    claims = {"sub": "a", "iss": "issuer", "aud": "authenticated", "exp": time.time() + 60}

    def token(key_id: str) -> str:
        return jwt.encode(claims, key, "ES256", headers={"kid": key_id})

    assert verifier.verify(token("real"))["sub"] == "a"
    for number in range(20):
        with pytest.raises(AppError):
            verifier.verify(token(f"made-up-{number}"))
    assert len(fetches) == 1
