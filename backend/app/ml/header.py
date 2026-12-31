import re

import numpy as np
import pandas as pd

from app.core.errors import AppError
from app.ml.preprocess import normalize_category
from app.ml.profiler import parse_amount_value
from app.services.plans import load_messages

# pandas gives a column without a name this one, counted from 0.
UNNAMED = re.compile(r"Unnamed: (\d+)")
YEARS = range(1900, 2101)
MIN_SERIES_LENGTH = 3


def drop_empty_unnamed_columns(df: pd.DataFrame) -> pd.DataFrame:
    """Drop the columns without name and data that spreadsheets often save beside the table."""
    unnamed = np.array([UNNAMED.fullmatch(name) is not None for name in df.columns], dtype=bool)
    return df.loc[:, ~(unnamed & df.isna().all().to_numpy())]


def _is_number_series(numbers: list[float]) -> bool:
    """Tell whether numbers are likely names, such as years or the days 1, 2, 3."""
    if all(number in YEARS for number in numbers):
        return True
    steps = np.diff(numbers)
    return len(numbers) >= MIN_SERIES_LENGTH and steps[0] != 0 and bool((steps == steps[0]).all())


def _first_row_is_data(df: pd.DataFrame, column_types: dict[str, str]) -> bool:
    """Tell whether the names look like one more row of the data below them."""
    numbers: list[float] = []
    like_data = 0
    like_names = 0
    for name, column_type in column_types.items():
        values = df[name].dropna()
        if values.empty or column_type == "free_text":
            continue
        if column_type == "category":
            if name in {normalize_category(value) for value in pd.unique(values)}:
                like_data += 1
            else:
                like_names += 1
        elif column_type == "date":
            if pd.isna(pd.to_datetime(pd.Series([name]), errors="coerce", format="mixed")[0]):
                return False
            like_data += 1
        else:
            number = parse_amount_value(name)
            # Words above numbers can only be names.
            if np.isnan(number):
                return False
            numbers.append(number)
    if numbers and not _is_number_series(numbers):
        like_data += len(numbers)
    return like_data > like_names


def require_column_names(df: pd.DataFrame, column_types: dict[str, str]) -> None:
    messages = load_messages()["file_errors"]
    unnamed = [int(match[1]) + 1 for match in map(UNNAMED.fullmatch, df.columns) if match]
    if unnamed and len(unnamed) < len(df.columns):
        spec = messages["COLUMN_NAME_MISSING"]
        raise AppError(
            400,
            "COLUMN_NAME_MISSING",
            spec["message"].format(positions=", ".join(map(str, unnamed))),
            spec["fix"],
        )
    if unnamed or _first_row_is_data(df, column_types):
        spec = messages["NO_COLUMN_NAMES"]
        raise AppError(400, "NO_COLUMN_NAMES", spec["message"], spec["fix"])
