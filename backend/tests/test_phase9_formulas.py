import time
from datetime import UTC, datetime, timedelta
from uuid import uuid4

import numpy as np
import pandas as pd
import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app
from app.ml.cleaner import dataframe_to_csv_bytes
from app.ml.formulas import FormulaError, evaluate_formula, evaluate_formula_column
from app.ml.formulas.registry import allowed_function_names, load_formula_config
from tests.conftest import TEST_ENV
from tests.test_phase8_api import (
    _FakeAdminRepo,
    _FakeAnalysisRepo,
    _FakeAuthRepo,
    _FakePaymentRepo,
    _FakeReportRepo,
    _FakeStorage,
    _FakeTokenService,
    _FakeVerifier,
)


def _sample_lookups() -> dict[str, pd.DataFrame]:
    prices = pd.DataFrame(
        {
            "sku": ["A1", "B2", "C3"],
            "price": [10.0, 25.0, 50.0],
            "category": ["Basic", "Pro", "Enterprise"],
        }
    )
    metrics = pd.DataFrame(
        {
            "Jan": [100, 110],
            "Feb": [200, 220],
            "Mar": [300, 330],
        }
    )
    return {"prices": prices, "metrics": metrics}


def test_all_25_phase1_functions_normal_behavior() -> None:
    cfg = load_formula_config()
    expected = {name.upper() for group in cfg["functions"].values() for name in group}
    assert len(expected) == 25
    assert allowed_function_names() == expected

    lookups = _sample_lookups()
    row = {"x": 4, "y": 2, "blank": None, "arr": [10, 20, 30], "tags": ["a", "b", "a"]}

    # Lookup (5)
    assert evaluate_formula('VLOOKUP("B2", prices, 2, FALSE)', row, lookups) == 25.0
    assert evaluate_formula('HLOOKUP("Feb", metrics, 2, FALSE)', row, lookups) == 220
    assert evaluate_formula('XLOOKUP("C3", prices!sku, prices!price)', row, lookups) == 50.0
    assert evaluate_formula('XLOOKUP("ZZ", prices!sku, prices!price, -1)', row, lookups) == -1
    assert evaluate_formula("INDEX(prices, 2, 3)", row, lookups) == "Pro"
    assert evaluate_formula('MATCH("C3", prices!sku, 0)', row, lookups) == 3

    # Logic (7)
    assert evaluate_formula('IF(x > 3, "yes", "no")', row) == "yes"
    assert evaluate_formula('IFS(x < 0, "neg", x = 4, "four")', row) == "four"
    assert evaluate_formula("IFERROR(1 / 0, 99)", row) == 99.0
    assert evaluate_formula("AND(x > 0, y > 0)", row) is True
    assert evaluate_formula("OR(x < 0, y = 2)", row) is True
    assert evaluate_formula("NOT(FALSE)", row) is True
    assert evaluate_formula("ISBLANK(blank)", row) is True
    assert evaluate_formula("ISBLANK(x)", row) is False

    # Math (13)
    assert evaluate_formula("SUM(1, 2, x)", row) == 7.0
    assert evaluate_formula("AVERAGE(2, 4, 6)", row) == 4.0
    assert evaluate_formula("MIN(5, 2, 9)", row) == 2.0
    assert evaluate_formula("MAX(5, 2, 9)", row) == 9.0
    assert evaluate_formula("COUNT(1, 2, blank, 3)", row) == 3
    assert evaluate_formula('COUNTIF(tags, "a")', row) == 2
    assert evaluate_formula('SUMIF(tags, "a", arr)', row) == 40.0
    assert evaluate_formula('AVERAGEIF(tags, "a", arr)', row) == 20.0
    assert evaluate_formula("SUMPRODUCT(arr, [arr])", row) == 1400.0
    assert evaluate_formula("ROUND(3.14159, 2)", row) == 3.14
    assert evaluate_formula("ABS(-12.5)", row) == 12.5
    assert evaluate_formula("POWER(2, 5)", row) == 32.0
    assert evaluate_formula("MOD(17, 5)", row) == 2.0


def test_error_codes_and_exact_character_positions() -> None:
    lookups = _sample_lookups()

    # #DIV/0! at operator '/' (index 3) and MOD/POWER
    with pytest.raises(FormulaError) as div_exc:
        evaluate_formula("10 / 0")
    assert div_exc.value.code == "#DIV/0!"
    assert div_exc.value.position == 3

    with pytest.raises(FormulaError) as mod_exc:
        evaluate_formula("1 + MOD(5, 0)")
    assert mod_exc.value.code == "#DIV/0!"
    assert mod_exc.value.position == 4

    with pytest.raises(FormulaError) as pwr_exc:
        evaluate_formula("POWER(0, -1)")
    assert pwr_exc.value.code == "#DIV/0!"
    assert pwr_exc.value.position == 0

    # #N/A from VLOOKUP, HLOOKUP, XLOOKUP, MATCH, IFS
    with pytest.raises(FormulaError) as na_exc:
        evaluate_formula('1 + VLOOKUP("ZZ", prices, 2, FALSE)', {}, lookups)
    assert na_exc.value.code == "#N/A"
    assert na_exc.value.position == 4

    with pytest.raises(FormulaError) as ifs_exc:
        evaluate_formula('IFS(1 = 2, "a")')
    assert ifs_exc.value.code == "#N/A"
    assert ifs_exc.value.position == 0

    # #REF! from bad column/row index or unknown table
    with pytest.raises(FormulaError) as ref_exc:
        evaluate_formula('VLOOKUP("A1", prices, 9, FALSE)', {}, lookups)
    assert ref_exc.value.code == "#REF!"
    assert ref_exc.value.position == 0

    with pytest.raises(FormulaError) as ref_tbl:
        evaluate_formula("missing_tbl!col")
    assert ref_tbl.value.code == "#REF!"
    assert ref_tbl.value.position == 0

    # #NAME? from unknown function or identifier (including Phase 2 disallowed TODAY)
    with pytest.raises(FormulaError) as name_exc:
        evaluate_formula("=1 + TODAY()")
    assert name_exc.value.code == "#NAME?"
    assert name_exc.value.position == 5

    # #VALUE! from bad type or approximate match
    with pytest.raises(FormulaError) as val_exc:
        evaluate_formula('ROUND("abc", 2)')
    assert val_exc.value.code == "#VALUE!"
    assert val_exc.value.position == 0


def test_formula_limits_and_code_injection_rejected() -> None:
    limits = load_formula_config()["limits"]

    # max_length (500)
    too_long = "1+" * 251 + "1"
    with pytest.raises(FormulaError) as len_exc:
        evaluate_formula(too_long)
    assert len_exc.value.code == "#VALUE!"
    assert len_exc.value.position == int(limits["max_length"])

    # max_nesting_levels (20)
    deep = "(" * 22 + "1" + ")" * 22
    with pytest.raises(FormulaError) as nest_exc:
        evaluate_formula(deep)
    assert nest_exc.value.code == "#VALUE!"

    # max_calls (200)
    many_calls = "+".join(["ABS(1)"] * 201)
    with pytest.raises(FormulaError) as calls_exc:
        evaluate_formula(many_calls)
    assert calls_exc.value.code == "#VALUE!"

    # max_lookup_rows (50,000) in both single and column evaluation
    oversized = pd.DataFrame({"k": np.arange(50_001), "v": np.arange(50_001)})
    with pytest.raises(FormulaError) as tbl_exc:
        evaluate_formula("VLOOKUP(1, big, 2, FALSE)", {}, {"big": oversized})
    assert tbl_exc.value.code == "#REF!"

    with pytest.raises(FormulaError) as col_tbl_exc:
        evaluate_formula_column(
            "VLOOKUP(q, big, 2, FALSE)", pd.DataFrame({"q": [1]}), {"big": oversized}
        )
    assert col_tbl_exc.value.code == "#REF!"

    # Code injection attempts must all be rejected
    injections = [
        'eval("1+1")',
        'exec("import os")',
        '__import__("os").system("echo pwned")',
        'open("secret.txt")',
        'getattr(x, "__class__")',
        "x.__class__.__mro__",
        "os.system",
    ]
    for payload in injections:
        with pytest.raises(FormulaError) as inj_exc:
            evaluate_formula(payload, {"x": 1})
        assert inj_exc.value.code in {"#NAME?", "#VALUE!"}


def test_50k_lookup_column_evaluation_under_5_seconds() -> None:
    n = 50_000
    tbl = pd.DataFrame({"k": [f"K{i}" for i in range(n)], "v": np.arange(n, dtype=float)})
    df = pd.DataFrame({"q": [f"K{i % n}" for i in range(n)]})
    start = time.monotonic()
    res = evaluate_formula_column("VLOOKUP(q, tbl, 2, FALSE) + 1", df, {"tbl": tbl})
    elapsed = time.monotonic() - start
    assert elapsed < 5.0
    assert res[0] == 1.0
    assert res[-1] == 50_000.0


def test_validate_target_input_type_and_whatif_formula_error_400() -> None:
    uid = uuid4()
    app = create_app(Settings(**TEST_ENV))
    storage = _FakeStorage()
    analysis_repo = _FakeAnalysisRepo()
    token_service = _FakeTokenService(tokens_left=40)

    app.state.token_verifier = _FakeVerifier(uid)
    app.state.auth_repo = _FakeAuthRepo(uid)
    app.state.token_service = token_service
    app.state.storage_service = storage
    app.state.analysis_repo = analysis_repo
    app.state.payment_repo = _FakePaymentRepo()
    app.state.admin_repo = _FakeAdminRepo(uid)
    app.state.report_repo = _FakeReportRepo()
    app.state.outbox_service = None  # not used here

    rng = np.random.default_rng(42)
    x = rng.normal(10.0, 2.0, size=60)
    df = pd.DataFrame({"region": ["North", "South"] * 30, "spend": x, "revenue": 2.0 * x + 1.0})
    aid = uuid4()
    data_path = f"analyses/{uid}/{aid}/data.csv"
    storage.upload_bytes(data_path, dataframe_to_csv_bytes(df), "text/csv")
    analysis_repo.create_analysis(
        analysis_id=aid,
        user_id=uid,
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

    client = TestClient(app)
    headers = {"Authorization": "Bearer t"}

    # Validate compatible numeric formula for numeric input 'spend'
    ok_resp = client.post(
        f"/api/v1/analyses/{aid}/formulas/validate",
        headers=headers,
        json={"formula": "=spend * 1.1", "target_input": "spend"},
    )
    assert ok_resp.status_code == 200
    assert ok_resp.json()["valid"] is True
    assert ok_resp.json()["result_type"] == "number"

    # Validate incompatible string formula for numeric input 'spend'
    bad_type_resp = client.post(
        f"/api/v1/analyses/{aid}/formulas/validate",
        headers=headers,
        json={"formula": '="hello" & "world"', "target_input": "spend"},
    )
    assert bad_type_resp.status_code == 200
    assert bad_type_resp.json()["valid"] is False
    assert "#VALUE!" in bad_type_resp.json()["error"]

    # Train then trigger a FormulaError in what-if -> 400 FORMULA_ERROR + token refund
    train_resp = client.post(
        f"/api/v1/analyses/{aid}/train",
        headers={**headers, "Idempotency-Key": "train-p9"},
        json={"label": "revenue", "inputs": ["region", "spend"]},
    )
    assert train_resp.status_code == 200

    whatif_err = client.post(
        f"/api/v1/analyses/{aid}/predict/what-if",
        headers={**headers, "Idempotency-Key": "whatif-err"},
        json={
            "scenarios": [{"region": "North", "spend": 10.0}],
            "formulas": {"spend": "=10 / 0"},
        },
    )
    assert whatif_err.status_code == 400
    err_body = whatif_err.json()
    assert err_body["code"] == "FORMULA_ERROR"
    assert err_body["formula_error"] == "#DIV/0!"
    assert err_body["position"] == 4
    assert len(token_service.refunded) == 1
