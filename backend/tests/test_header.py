import io

import numpy as np
import pandas as pd
import pytest

from app.core.errors import AppError
from app.ml.cleaner import clean_dataframe
from app.ml.loader import load_dataframe
from tests.test_phase8_api import _build_client

ROWS = 80
RNG = np.random.default_rng(1)
REGION = RNG.choice(["North", "South"], ROWS)
SHIPPED = RNG.choice(["Yes", "No"], ROWS)
SPEND = RNG.integers(100, 900, ROWS)
SALES = RNG.normal(3000, 400, ROWS).round(2)
DATES = pd.date_range("2024-01-05", periods=ROWS).strftime("%Y-%m-%d")
PEOPLE = [f"Customer {number}" for number in range(ROWS)]
AMOUNTS = [f"Rs. {number:,}" for number in SPEND * 10]


def _file(kind: str, header: list[str] | None, *columns) -> bytes:
    frame = pd.DataFrame(dict(enumerate(columns)))
    if header is not None:
        frame.columns = header
    if kind == "csv":
        return frame.to_csv(index=False, header=header is not None).encode()
    buffer = io.BytesIO()
    frame.to_excel(buffer, index=False, header=header is not None)
    return buffer.getvalue()


def _upload(kind: str, content: bytes) -> list[str]:
    frame = load_dataframe(f"a.{kind}", content, max_upload_mb=10, max_rows=50000)
    return [column["name"] for column in clean_dataframe(frame).columns]


@pytest.mark.parametrize("kind", ["csv", "xlsx"])
@pytest.mark.parametrize(
    "columns",
    [
        (REGION, SPEND, SALES),
        (PEOPLE, SPEND, SALES),
        (DATES, REGION, AMOUNTS),
        (REGION, SHIPPED),
        (SPEND, SALES),
        (REGION, RNG.integers(2019, 2025, ROWS)),
    ],
    ids=["mixed", "unique names", "dates and amounts", "words only", "numbers only", "years"],
)
def test_files_without_column_names_are_refused(kind: str, columns: tuple) -> None:
    with pytest.raises(AppError) as caught:
        _upload(kind, _file(kind, None, *columns))
    assert caught.value.code == "NO_COLUMN_NAMES"


@pytest.mark.parametrize("kind", ["csv", "xlsx"])
@pytest.mark.parametrize(
    ("header", "columns"),
    [
        (["region", "spend", "sales"], (REGION, SPEND, SALES)),
        (["Yes", "spend"], (SHIPPED, SPEND)),
        (["region", "shipped", "customer"], (REGION, SHIPPED, PEOPLE)),
        (["region", "2023", "2024"], (REGION, SPEND, SALES)),
        (["2021", "2022", "2024"], (SPEND, SALES, SPEND)),
        (["region", "1", "2", "3"], (REGION, SPEND, SALES, SPEND)),
        (["region", "2024-01-01", "2024-02-01"], (REGION, SPEND, SALES)),
        (["customer", "region"], (PEOPLE, REGION)),
        (["date", "amount"], (DATES, AMOUNTS)),
    ],
)
def test_real_column_names_are_accepted(kind: str, header: list[str], columns: tuple) -> None:
    assert _upload(kind, _file(kind, header, *columns)) == header


@pytest.mark.parametrize("kind", ["csv", "xlsx"])
def test_columns_without_a_name_are_listed(kind: str) -> None:
    with pytest.raises(AppError) as caught:
        _upload(kind, _file(kind, ["region", "", "sales"], REGION, SPEND, SALES))
    assert caught.value.code == "COLUMN_NAME_MISSING"
    assert "column: 2." in caught.value.message

    with pytest.raises(AppError) as caught:
        _upload(kind, _file(kind, ["", ""], REGION, SPEND))
    assert caught.value.code == "NO_COLUMN_NAMES"


@pytest.mark.parametrize("kind", ["csv", "xlsx"])
def test_empty_columns_without_a_name_are_ignored(kind: str) -> None:
    empty = [None] * ROWS
    content = _file(kind, ["region", "sales", "", " "], REGION, SALES, empty, empty)
    assert _upload(kind, content) == ["region", "sales"]


def test_a_refused_file_costs_nothing() -> None:
    client, _, deps = _build_client()
    response = client.post(
        "/api/v1/analyses",
        headers={"Authorization": "Bearer t", "Idempotency-Key": "no-names"},
        files={"file": ("a.csv", _file("csv", None, REGION, SPEND, SALES))},
    )
    assert (response.status_code, response.json()["code"]) == (400, "NO_COLUMN_NAMES")
    assert deps["token_service"].consumed == []
    assert deps["analysis_repo"].analyses == {}
