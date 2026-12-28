from typing import Any

import numpy as np
import pandas as pd

from app.ml.trainer import TrainResult


def generate_insights(
    df: pd.DataFrame,
    column_types: dict[str, str],
    cleaning_report: dict[str, Any] | None = None,
    train_result: TrainResult | None = None,
) -> list[dict[str, Any]]:
    """Generate structured, data-grounded insights from the dataset and model results."""
    insights: list[dict[str, Any]] = []
    n_rows = len(df)
    n_cols = len(df.columns)

    insights.append(
        {
            "category": "overview",
            "title": "Dataset Size",
            "summary": f"{n_rows} rows across {n_cols} columns.",
            "evidence": {"row_count": n_rows, "column_count": n_cols},
        }
    )

    if cleaning_report is not None:
        dups = int(cleaning_report.get("duplicates_removed", 0))
        outliers = int(cleaning_report.get("outliers_flagged", 0))
        if dups > 0 or outliers > 0:
            insights.append(
                {
                    "category": "data_quality",
                    "title": "Cleaning Summary",
                    "summary": (
                        f"Removed {dups} duplicate rows and flagged {outliers} outlier values."
                    ),
                    "evidence": {"duplicates_removed": dups, "outliers_flagged": outliers},
                }
            )

    numeric_cols = [c for c in df.columns if column_types.get(c) == "number"]
    for col in numeric_cols:
        vals = pd.to_numeric(df[col], errors="coerce").dropna().to_numpy(dtype=np.float64)
        if len(vals) == 0:
            continue
        mean_v = float(np.mean(vals))
        med_v = float(np.median(vals))
        min_v = float(np.min(vals))
        max_v = float(np.max(vals))
        insights.append(
            {
                "category": "numeric",
                "title": f"Distribution of {col}",
                "summary": (
                    f"{col} averages {mean_v:.2f} (median {med_v:.2f}, "
                    f"range {min_v:.2f} to {max_v:.2f})."
                ),
                "evidence": {
                    "column": col,
                    "mean": mean_v,
                    "median": med_v,
                    "min": min_v,
                    "max": max_v,
                },
            }
        )

    if len(numeric_cols) >= 2 and n_rows >= 3:
        num_df = df[numeric_cols].apply(pd.to_numeric, errors="coerce")
        corr = num_df.corr()
        best_pair: tuple[str, str, float] | None = None
        for i in range(len(numeric_cols)):
            for j in range(i + 1, len(numeric_cols)):
                c1, c2 = numeric_cols[i], numeric_cols[j]
                val = corr.loc[c1, c2]
                if pd.notna(val) and (best_pair is None or abs(float(val)) > abs(best_pair[2])):
                    best_pair = (c1, c2, float(val))
        if best_pair is not None and abs(best_pair[2]) >= 0.3:
            c1, c2, r_val = best_pair
            direction = "positive" if r_val > 0 else "negative"
            insights.append(
                {
                    "category": "correlation",
                    "title": f"Relationship: {c1} and {c2}",
                    "summary": f"{c1} and {c2} show a {direction} correlation (r = {r_val:.2f}).",
                    "evidence": {"col_a": c1, "col_b": c2, "pearson_r": r_val},
                }
            )

    cat_cols = [c for c in df.columns if column_types.get(c) == "category"]
    for col in cat_cols:
        non_null = df[col].dropna()
        if len(non_null) == 0:
            continue
        counts = non_null.astype(str).value_counts()
        top_name = str(counts.index[0])
        top_count = int(counts.iloc[0])
        total = int(counts.sum())
        top_pct = (top_count / total) * 100.0
        min_pct = (int(counts.iloc[-1]) / total) * 100.0
        insights.append(
            {
                "category": "category",
                "title": f"Top Category in {col}",
                "summary": (
                    f"'{top_name}' is most frequent in {col} "
                    f"({top_count} of {total} rows, {top_pct:.1f}%)."
                ),
                "evidence": {
                    "column": col,
                    "top_value": top_name,
                    "top_count": top_count,
                    "total": total,
                    "top_pct": top_pct,
                    "min_pct": min_pct,
                },
            }
        )

    if train_result is not None:
        if train_result.task == "regression":
            metric_text = (
                f"R² = {train_result.test_metrics['r2']:.3f}, "
                f"RMSE = {train_result.test_metrics['rmse']:.3f}"
            )
        else:
            metric_text = (
                f"Accuracy = {train_result.test_metrics['accuracy']:.3f}, "
                f"Macro Precision = {train_result.test_metrics['precision_macro']:.3f}"
            )
        insights.append(
            {
                "category": "model",
                "title": f"Best Model: {train_result.best_model_name}",
                "summary": (
                    f"Selected {train_result.best_model_name} for "
                    f"{train_result.task} ({metric_text})."
                ),
                "evidence": {
                    "task": train_result.task,
                    "best_model": train_result.best_model_name,
                    "test_metrics": train_result.test_metrics,
                    "skipped_models": train_result.skipped_models,
                },
            }
        )

    return insights
