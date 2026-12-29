import math

import numpy as np
import pandas as pd

RUPEE_PREFIXES = ("rs", "pkr")
TRANSLATE_TABLE = str.maketrans("", "", ", \t")
NUMERIC_RATIO_THRESHOLD = 0.8
DATE_RATIO_THRESHOLD = 0.8
DATE_PROBE_SIZE = 20
DATE_PROBE_THRESHOLD = 0.5


def parse_amount_value(value: object) -> float:
    if value is None or (isinstance(value, float) and math.isnan(value)):
        return math.nan
    text = str(value).strip()
    if not text:
        return math.nan
    neg = text.startswith("(") and text.endswith(")")
    if neg:
        text = text[1:-1].strip()
    lower = text.lower()
    if lower.startswith("rs."):
        text = text[3:]
    elif lower.startswith("rs"):
        text = text[2:]
    elif lower.startswith(("pkr", "usd")):
        text = text[3:]
    elif text.startswith("$"):
        text = text[1:]
    text = text.translate(TRANSLATE_TABLE)
    try:
        num = float(text)
    except ValueError:
        return math.nan
    if not math.isfinite(num):
        return math.nan
    return -num if neg else num


def parse_amount_series(series: pd.Series) -> pd.Series:
    # Winner of Phase 4 benchmark (v4_unique_translate).
    uniques = pd.unique(series.to_numpy())
    mapping = {val: parse_amount_value(val) for val in uniques}
    return series.map(mapping).astype(float)


def is_rupee_column(series: pd.Series) -> bool:
    """Tell whether most filled cells are written as rupee amounts, such as 'Rs. 12,000'."""
    if pd.api.types.is_numeric_dtype(series):
        return False
    codes, uniques = pd.factorize(series, use_na_sentinel=True)
    filled = codes[codes >= 0]
    if not len(filled):
        return False
    marked = np.array([str(u).strip().lower().startswith(RUPEE_PREFIXES) for u in uniques])
    return bool(marked[filled].sum() * 2 > len(filled))


def detect_column_types(
    df: pd.DataFrame,
    free_text_unique_threshold: int = 50,
) -> dict[str, str]:
    # Winner of Phase 4 benchmark (r2_sample_then_fact).
    result: dict[str, str] = {}
    for col in df.columns:
        series = df[col]
        if pd.api.types.is_bool_dtype(series):
            result[col] = "category"
        elif pd.api.types.is_numeric_dtype(series):
            result[col] = "number"
        elif pd.api.types.is_datetime64_any_dtype(series):
            result[col] = "date"
        else:
            codes, uniques = pd.factorize(series, use_na_sentinel=True)
            valid = codes >= 0
            total = int(valid.sum())
            if total == 0:
                result[col] = "category"
                continue
            weights = np.bincount(codes[valid], minlength=len(uniques))
            num_valid = np.fromiter(
                (not math.isnan(parse_amount_value(v)) for v in uniques),
                dtype=bool,
                count=len(uniques),
            )
            if (weights[num_valid].sum() / total) >= NUMERIC_RATIO_THRESHOLD:
                result[col] = "number"
                continue
            probe = uniques[: min(DATE_PROBE_SIZE, len(uniques))]
            probe_dates = pd.to_datetime(pd.Series(probe), errors="coerce", format="mixed")
            if float(probe_dates.notna().mean()) >= DATE_PROBE_THRESHOLD:
                parsed_dates = pd.to_datetime(pd.Series(uniques), errors="coerce", format="mixed")
                date_valid = parsed_dates.notna().to_numpy(dtype=bool)
                if (weights[date_valid].sum() / total) >= DATE_RATIO_THRESHOLD:
                    result[col] = "date"
                    continue
            result[col] = "free_text" if len(uniques) > free_text_unique_threshold else "category"
    return result


def flag_outliers(values: np.ndarray, iqr_factor: float = 1.5) -> np.ndarray:
    # Winner of Phase 4 benchmark (v3_nanquantile).
    finite_mask = np.isfinite(values)
    if int(finite_mask.sum()) < 4:
        return np.zeros(len(values), dtype=bool)
    q1, q3 = np.nanquantile(values[finite_mask], [0.25, 0.75])
    iqr = q3 - q1
    low = q1 - iqr_factor * iqr
    high = q3 + iqr_factor * iqr
    return finite_mask & ((values < low) | (values > high))
