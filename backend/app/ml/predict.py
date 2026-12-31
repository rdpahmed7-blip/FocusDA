import time
from typing import Any

import numpy as np
import pandas as pd

from app.ml.formulas import FormulaError, evaluate_formula, load_formula_config
from app.ml.preprocess import Pipeline
from app.ml.profiler import parse_amount_series
from app.services.plans import load_messages


def resolve_range_label(
    value: Any,
    ranges: list[dict[str, Any]] | None,
) -> str | None:
    """Return matching range label for a numeric prediction, or 'Outside defined ranges'."""
    if not ranges:
        return None
    try:
        num = float(value)
    except (TypeError, ValueError):
        return None
    for item in ranges:
        low = item.get("min")
        high = item.get("max")
        low_ok = low is None or num >= float(low)
        high_ok = high is None or num <= float(high)
        if low_ok and high_ok:
            return str(item["label"])
    return str(load_messages()["ui"]["outside_defined_ranges"])


def prepare_inputs(
    df: pd.DataFrame,
    input_cols: list[str],
    column_types: dict[str, str],
) -> pd.DataFrame:
    """Select the model inputs and read amounts the same way the upload step does."""
    missing = [col for col in input_cols if col not in df.columns]
    if missing:
        raise ValueError(f"Missing input columns: {', '.join(missing)}.")
    prepared = df[input_cols].copy()
    for col in input_cols:
        if column_types.get(col) != "number" or pd.api.types.is_numeric_dtype(prepared[col]):
            continue
        raw = prepared[col]
        parsed = parse_amount_series(raw)
        unreadable = parsed.isna() & raw.notna() & (raw.astype(str).str.strip() != "")
        if unreadable.any():
            raise ValueError(f"Column '{col}' must contain numbers.")
        prepared[col] = parsed
    return prepared


def _format_prediction(val: Any) -> Any:
    if isinstance(val, np.generic):
        return val.item()
    return val


def predict_single(
    pipeline: Pipeline,
    values: dict[str, Any],
    input_cols: list[str],
    *,
    column_types: dict[str, str],
    ranges: list[dict[str, Any]] | None = None,
) -> tuple[Any, str | None]:
    """Run single-row prediction and return (prediction, range_label)."""
    row = {col: values.get(col) for col in input_cols}
    df = prepare_inputs(pd.DataFrame([row], columns=input_cols), input_cols, column_types)
    pred = _format_prediction(pipeline.predict(df)[0])
    return pred, resolve_range_label(pred, ranges)


def predict_batch(
    pipeline: Pipeline,
    df: pd.DataFrame,
    input_cols: list[str],
    *,
    column_types: dict[str, str],
    ranges: list[dict[str, Any]] | None = None,
) -> pd.DataFrame:
    """Run batch prediction on a DataFrame and append prediction columns."""
    preds = pipeline.predict(prepare_inputs(df, input_cols, column_types))
    out = df.copy()
    out["prediction"] = [_format_prediction(p) for p in preds]
    if ranges:
        out["range_label"] = [resolve_range_label(p, ranges) for p in out["prediction"]]
    return out


def predict_what_if(
    pipeline: Pipeline,
    scenarios: list[dict[str, Any]],
    input_cols: list[str],
    *,
    column_types: dict[str, str],
    formulas: dict[str, str] | None = None,
    lookup_tables: dict[str, pd.DataFrame] | None = None,
    ranges: list[dict[str, Any]] | None = None,
) -> list[dict[str, Any]]:
    """Evaluate scenario formulas first, then run pipeline predictions."""
    formulas = formulas or {}
    unknown = [target for target in formulas if target not in input_cols]
    if unknown:
        raise ValueError(f"Formulas can only fill model inputs, not: {', '.join(unknown)}.")
    limits = load_formula_config()["limits"]
    text_left = int(limits["max_result_text_length"])
    resolved_rows: list[dict[str, Any]] = []
    # One time limit for all formulas together: a request may hold any number of them.
    deadline = time.monotonic() + float(limits["timeout_seconds"])
    for scenario in scenarios:
        row = {col: scenario.get(col) for col in input_cols}
        for target_col, expr in formulas.items():
            result = evaluate_formula(
                expr,
                {**scenario, **row},
                lookup_tables=lookup_tables,
                timeout_seconds=deadline - time.monotonic(),
            )
            # Every result stays in memory until the last scenario is ready.
            if isinstance(result, str):
                text_left -= len(result)
                if text_left < 0:
                    raise FormulaError("#VALUE!", "The formula results are too long.")
            row[target_col] = result
        resolved_rows.append(row)

    df = prepare_inputs(pd.DataFrame(resolved_rows, columns=input_cols), input_cols, column_types)
    preds = pipeline.predict(df)
    results: list[dict[str, Any]] = []
    for row, pred in zip(resolved_rows, preds, strict=True):
        val = _format_prediction(pred)
        results.append(
            {
                "values": row,
                "prediction": val,
                "range_label": resolve_range_label(val, ranges),
            }
        )
    return results
