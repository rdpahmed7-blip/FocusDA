import time

import numpy as np
import pandas as pd
import pytest

from app.ml.charts import (
    build_chart_spec,
    default_chart_columns,
    load_chart_config,
    resolve_chart_rule,
)
from app.ml.formulas import (
    FormulaError,
    evaluate_formula,
    evaluate_formula_column,
)
from app.ml.insights import generate_insights
from app.ml.trainer import train_model
from app.services.reports import render_report


def test_formula_blocks_division_by_zero_and_bad_syntax() -> None:
    with pytest.raises(FormulaError) as exc_div:
        evaluate_formula("10 / (2 - 2)")
    assert exc_div.value.code == "#DIV/0!"
    assert exc_div.value.position == 3

    with pytest.raises(FormulaError) as exc_mod:
        evaluate_formula("MOD(10, 0)")
    assert exc_mod.value.code == "#DIV/0!"

    for bad in ("", "1 +", "(1 + 2", "SUM(1, )", "1 2"):
        with pytest.raises(FormulaError) as exc_syn:
            evaluate_formula(bad)
        assert exc_syn.value.code == "#VALUE!"

    with pytest.raises(FormulaError) as exc_len:
        evaluate_formula("1+" * 260)
    assert exc_len.value.code == "#VALUE!"


def test_formula_blocks_injection_and_phase2_functions() -> None:
    for blocked in ('__import__("os")', 'eval("1+1")', "TODAY()", 'CONCAT("a", "b")'):
        with pytest.raises(FormulaError) as exc:
            evaluate_formula(blocked)
        assert exc.value.code in {"#NAME?", "#VALUE!"}


def test_formula_phase1_functions_and_lookup() -> None:
    tbl = pd.DataFrame({"sku": ["A1", "B2", "C3"], "price": [100.0, 250.0, 400.0]})
    row = {"qty": 3, "code": "B2", "empty": None}
    lookups = {"prices": tbl}

    assert evaluate_formula("VLOOKUP(code, prices, 2, FALSE) * qty", row, lookups) == 750.0
    assert evaluate_formula("XLOOKUP(code, prices!sku, prices!price, 0)", row, lookups) == 250.0
    assert evaluate_formula('HLOOKUP("price", prices, 2, FALSE)', row, lookups) == 250.0
    assert evaluate_formula("INDEX(prices, 3, 2)", row, lookups) == 400.0
    assert evaluate_formula('MATCH("C3", prices!sku, 0)', row, lookups) == 3

    assert evaluate_formula('IF(qty > 2, "high", "low")', row) == "high"
    assert evaluate_formula('IFS(qty = 1, "one", qty = 3, "three")', row) == "three"
    assert evaluate_formula("IFERROR(1 / 0, 99)", row) == 99.0
    assert evaluate_formula("AND(qty > 0, NOT(ISBLANK(code)), ISBLANK(empty))", row) is True
    assert evaluate_formula("OR(qty = 0, qty = 3)", row) is True

    assert evaluate_formula("ROUND(AVERAGE(10, 20, 31), 1)") == 20.3
    assert evaluate_formula('SUM(1, 2, 3) + MIN(5, 2) + MAX(1, 4) + COUNT(1, "x", 2)') == 14.0
    assert evaluate_formula("ABS(-7) + POWER(2, 3) + MOD(10, 3)") == 16.0
    assert evaluate_formula('COUNTIF(prices!price, ">=250")', lookup_tables=lookups) == 2
    assert (
        evaluate_formula('SUMIF(prices!price, ">=250", prices!price)', lookup_tables=lookups)
        == 650.0
    )
    assert (
        evaluate_formula('AVERAGEIF(prices!price, ">=250", prices!price)', lookup_tables=lookups)
        == 325.0
    )
    assert (
        evaluate_formula("SUMPRODUCT(prices!price, prices!price)", lookup_tables=lookups)
        == 232500.0
    )

    with pytest.raises(FormulaError) as exc_na:
        evaluate_formula('VLOOKUP("MISSING", prices, 2, FALSE)', row, lookups)
    assert exc_na.value.code == "#N/A"


def test_formula_50k_row_lookup_within_5_seconds() -> None:
    n = 50_000
    tbl = pd.DataFrame({"k": [f"K{i}" for i in range(n)], "v": np.arange(n, dtype=float)})
    df = pd.DataFrame({"q": [f"K{i % n}" for i in range(n)]})
    start = time.monotonic()
    res = evaluate_formula_column("VLOOKUP(q, tbl, 2, FALSE) + 1", df, {"tbl": tbl})
    elapsed = time.monotonic() - start
    assert len(res) == n
    assert res[0] == 1.0 and res[10] == 11.0
    assert elapsed < 5.0


def test_charts_match_chart_types_json_and_grouping_rules() -> None:
    cfg = load_chart_config()
    col_types = {
        "cat": "category",
        "cat2": "category",
        "num": "number",
        "num2": "number",
        "dt": "date",
    }

    checks = [
        (["num"], "one_numeric"),
        (["cat"], "one_category"),
        (["num", "num2"], "two_numeric"),
        (["cat", "num"], "category_and_numeric"),
        (["cat", "cat2"], "two_categories"),
        (["dt", "num"], "date_and_numeric"),
    ]
    for cols, expected_rule in checks:
        rule_key, rec, allowed = resolve_chart_rule(cols, col_types)
        assert rule_key == expected_rule
        assert rec == cfg["rules"][expected_rule]["recommended"]
        assert allowed == cfg["rules"][expected_rule]["allowed"]

    # Date column is never the default category axis
    assert default_chart_columns({"dt": "date", "num": "number"}) == ["num"]

    # >12 categories -> top 11 + Other; donut >6 -> top 5 + Other
    df_many = pd.DataFrame(
        {
            "cat": [f"C{i}" for i in range(20)],
            "cat2": ["X" if i % 2 == 0 else "Y" for i in range(20)],
            "num": np.arange(1, 21, dtype=float),
        }
    )
    bar_spec = build_chart_spec(df_many, ["cat", "num"], {"cat": "category", "num": "number"})
    assert len(bar_spec["traces"][0]["labels"]) == 12
    assert bar_spec["traces"][0]["labels"][-1] == "Other"

    donut_spec = build_chart_spec(
        df_many, ["cat", "num"], {"cat": "category", "num": "number"}, chart_type="donut"
    )
    assert len(donut_spec["traces"][0]["labels"]) == 6
    assert donut_spec["traces"][0]["labels"][-1] == "Other"

    # 100% stacked column sums to 100 per x category
    stacked_spec = build_chart_spec(
        df_many,
        ["cat", "cat2"],
        {"cat": "category", "cat2": "category"},
        chart_type="stacked_column_100",
    )
    y_sums = np.sum([tr["y"] for tr in stacked_spec["traces"]], axis=0)
    np.testing.assert_allclose(y_sums, np.array([100.0, 100.0]))


def test_insights_grounded_in_data_and_report_text_is_complete() -> None:
    rng = np.random.default_rng(42)
    n = 120
    x1 = rng.normal(50.0, 10.0, size=n)
    x2 = 2.0 * x1 + rng.normal(0.0, 1.0, size=n)
    region = rng.choice(["North", "South", "East"], size=n, p=[0.6, 0.25, 0.15])
    df = pd.DataFrame({"x1": x1, "x2": x2, "region": region, "sales": 3.0 * x1 + 5.0})
    col_types = {"x1": "number", "x2": "number", "region": "category", "sales": "number"}
    cleaning_report = {"duplicates_removed": 2, "outliers_flagged": 1}

    train_res = train_model(
        df, "sales", ["x1", "x2", "region"], col_types, forest_max_trees=15, seed=42
    )
    insights = generate_insights(
        df, col_types, cleaning_report=cleaning_report, train_result=train_res
    )

    categories = {item["category"] for item in insights}
    assert {"overview", "data_quality", "numeric", "correlation", "category", "model"} <= categories

    overview = next(i for i in insights if i["category"] == "overview")
    assert overview["evidence"]["row_count"] == n

    corr_item = next(i for i in insights if i["category"] == "correlation")
    assert corr_item["evidence"]["pearson_r"] > 0.9

    text = render_report(
        "Sales <Report>", insights, cleaning_report=cleaning_report, train_result=train_res
    )
    assert text.startswith("Sales <Report>\n==============")
    assert "Duplicate rows removed: 2" in text
    assert "R-squared:" in text
    assert insights[0]["title"] in text


def test_chart_titles_axes_and_sort() -> None:
    df = pd.DataFrame(
        {
            "region": ["North", "South", "North", "East"],
            "sales": [10.0, 5.0, 10.0, 1.0],
            "day": pd.to_datetime(["2026-01-01", "2026-01-15", "2026-02-01", "2026-02-03"]),
        }
    )
    types = {"region": "category", "sales": "number", "day": "date"}
    spec = build_chart_spec(df, ["region", "sales"], types, options={"sort": "asc"})
    assert (spec["title"], spec["x_title"], spec["y_title"]) == (
        "sales by region",
        "region",
        "sales",
    )
    assert spec["traces"][0]["labels"] == ["East", "South", "North"]

    dated = build_chart_spec(df, ["day", "sales"], types, options={"granularity": "month"})
    assert dated["title"] == "sales by month"
    assert dated["x_title"] == "day (by month)"
    assert dated["traces"][0] == {
        "type": "line",
        "x": ["2026-01", "2026-02"],
        "y": [15.0, 11.0],
    }
    with pytest.raises(ValueError):
        build_chart_spec(df, ["region", "sales"], types, options={"sort": "random"})
