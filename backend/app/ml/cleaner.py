import math
from dataclasses import dataclass
from typing import Any

import numpy as np
import pandas as pd

from app.core.errors import AppError
from app.ml.header import drop_empty_unnamed_columns, require_column_names
from app.ml.preprocess import normalize_category
from app.ml.profiler import (
    detect_column_types,
    flag_outliers,
    is_rupee_column,
    parse_amount_series,
    parse_amount_value,
)
from app.services.plans import get_limits, load_messages

FORMULA_STARTS = ("=", "+", "-", "@", "\t", "\r")


@dataclass(frozen=True)
class CleanResult:
    dataframe: pd.DataFrame
    columns: list[dict[str, Any]]
    cleaning_report: dict[str, Any]


def clean_dataframe(
    df: pd.DataFrame,
    *,
    min_usable_rows: int = 50,
    iqr_factor: float = 1.5,
) -> CleanResult:
    limits = get_limits()
    messages = load_messages()
    free_text_threshold = int(limits["free_text_unique_threshold"])
    small_dataset_rows = int(limits["small_dataset_rows"])

    cleaned = drop_empty_unnamed_columns(df).copy()
    raw_row_count = len(cleaned)
    column_types = detect_column_types(cleaned, free_text_unique_threshold=free_text_threshold)
    require_column_names(cleaned, column_types)

    units: dict[str, str] = {}
    for col, col_type in column_types.items():
        if col_type == "number":
            if is_rupee_column(cleaned[col]):
                units[col] = "Rs."
            if not pd.api.types.is_numeric_dtype(cleaned[col]):
                cleaned[col] = parse_amount_series(cleaned[col])
            cleaned[col] = pd.to_numeric(cleaned[col], errors="coerce").replace(
                [np.inf, -np.inf], np.nan
            )

    # Deduplicate using exact pandas comparison (Phase 4 benchmark winner v2_drop_duplicates).
    cleaned = cleaned.drop_duplicates(keep="first").reset_index(drop=True)
    duplicates_removed = raw_row_count - len(cleaned)

    usable_columns = [
        col for col, col_type in column_types.items() if col_type in {"number", "category"}
    ]
    if not usable_columns:
        spec = messages["file_errors"]["NO_USABLE_COLUMNS"]
        raise AppError(400, "NO_USABLE_COLUMNS", spec["message"], spec["fix"])

    if len(cleaned) < min_usable_rows:
        spec = messages["file_errors"]["TOO_FEW_ROWS"]
        raise AppError(
            400,
            "TOO_FEW_ROWS",
            spec["message"].format(row_count=len(cleaned), min_rows=min_usable_rows),
            spec["fix"],
        )

    if cleaned[usable_columns].notna().sum().max() < min_usable_rows:
        spec = messages["file_errors"]["NO_USABLE_LABEL"]
        raise AppError(400, "NO_USABLE_LABEL", spec["message"], spec["fix"])

    missing_numbers_filled = 0
    missing_categories_filled = 0
    dates_left_empty = 0
    outliers_flagged = 0
    excluded_free_text: list[str] = []
    columns_meta: list[dict[str, Any]] = []

    for col in cleaned.columns:
        col_type = column_types[col]
        missing_count = int(cleaned[col].isna().sum())
        col_outliers = 0
        filled_values = pd.factorize(cleaned[col])[1]

        if col_type == "number":
            missing_numbers_filled += missing_count
            values = cleaned[col].to_numpy(dtype=float)
            col_outliers = int(flag_outliers(values, iqr_factor=iqr_factor).sum())
            outliers_flagged += col_outliers
        elif col_type == "category":
            missing_categories_filled += missing_count
        elif col_type == "date":
            dates_left_empty += missing_count
        else:
            excluded_free_text.append(col)

        columns_meta.append(
            {
                "name": col,
                "type": col_type,
                "used": col_type != "free_text",
                "missing_count": missing_count,
                "outliers_count": col_outliers,
                "unique_count": len(filled_values),
                "unit": units.get(col),
                "values": (
                    sorted({normalize_category(v) for v in filled_values})
                    if col_type == "category"
                    else None
                ),
            }
        )

    warnings: list[str] = []
    if len(cleaned) < small_dataset_rows:
        warnings.append(messages["status"]["SMALL_DATASET"].format(row_count=len(cleaned)))

    # Keep missing values empty in the stored table so training data never leaks into test data.
    cleaning_report: dict[str, Any] = {
        "row_count": len(cleaned),
        "raw_row_count": raw_row_count,
        "duplicates_removed": duplicates_removed,
        "missing_numbers_filled": missing_numbers_filled,
        "missing_categories_filled": missing_categories_filled,
        "dates_left_empty": dates_left_empty,
        "outliers_flagged": outliers_flagged,
        "excluded_free_text": excluded_free_text,
        "warnings": warnings,
    }
    return CleanResult(dataframe=cleaned, columns=columns_meta, cleaning_report=cleaning_report)


def _as_plain_text(value: object) -> object:
    """Put a quote before text that a spreadsheet would run as a formula; amounts stay."""
    runs = isinstance(value, str) and value.startswith(FORMULA_STARTS)
    return f"'{value}" if runs and math.isnan(parse_amount_value(value)) else value


def escape_formulas(df: pd.DataFrame) -> pd.DataFrame:
    """Return the table with every name and text value safe to open in a spreadsheet."""
    escaped = df.rename(columns=_as_plain_text)
    for position, dtype in enumerate(escaped.dtypes):
        if pd.api.types.is_numeric_dtype(dtype):
            continue
        column = escaped.iloc[:, position]
        changed = {
            value: plain
            for value in column.unique()
            if (plain := _as_plain_text(value)) is not value
        }
        if changed:
            escaped.isetitem(position, column.replace(changed))
    return escaped


def dataframe_to_csv_bytes(df: pd.DataFrame) -> bytes:
    return df.to_csv(index=False).encode("utf-8")
