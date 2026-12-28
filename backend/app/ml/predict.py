from typing import Any

import numpy as np
import pandas as pd

from app.ml.formulas import evaluate_formula
from app.ml.preprocess import Pipeline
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


def _format_prediction(val: Any) -> Any:
    if isinstance(val, np.generic):
        return val.item()
    return val


def predict_single(
    pipeline: Pipeline,
    values: dict[str, Any],
    input_cols: list[str],
    *,
    ranges: list[dict[str, Any]] | None = None,
) -> tuple[Any, str | None]:
    """Run single-row prediction and return (prediction, range_label)."""
    row = {col: values.get(col) for col in input_cols}
    df = pd.DataFrame([row], columns=input_cols)
    pred = _format_prediction(pipeline.predict(df)[0])
    return pred, resolve_range_label(pred, ranges)


def predict_batch(
    pipeline: Pipeline,
    df: pd.DataFrame,
    input_cols: list[str],
    *,
    ranges: list[dict[str, Any]] | None = None,
) -> pd.DataFrame:
    """Run batch prediction on a DataFrame and append prediction columns."""
    preds = pipeline.predict(df[input_cols])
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
    formulas: dict[str, str] | None = None,
    lookup_tables: dict[str, pd.DataFrame] | None = None,
    ranges: list[dict[str, Any]] | None = None,
) -> list[dict[str, Any]]:
    """Evaluate scenario formulas first, then run pipeline predictions."""
    resolved_rows: list[dict[str, Any]] = []
    for scenario in scenarios:
        row = {col: scenario.get(col) for col in input_cols}
        if formulas:
            for target_col, expr in formulas.items():
                row[target_col] = evaluate_formula(
                    expr,
                    {**scenario, **row},
                    lookup_tables=lookup_tables,
                )
        resolved_rows.append(row)

    df = pd.DataFrame(resolved_rows, columns=input_cols)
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
