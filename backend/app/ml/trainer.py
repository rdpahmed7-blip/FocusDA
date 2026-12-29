import time
from collections.abc import Callable
from dataclasses import dataclass, field
from typing import Any, Literal

import numpy as np
import pandas as pd

from app.ml.metrics import (
    accuracy_score,
    classification_metrics,
    r2_score,
    regression_metrics,
)
from app.ml.models import (
    DecisionTreeModel,
    KNNModel,
    LinearRegressionModel,
    LogisticRegressionModel,
    RandomForestModel,
)
from app.ml.preprocess import Encoder, Imputer, Pipeline, Scaler, normalize_category
from app.ml.split import kfold_indices, train_test_split_indices
from app.services.plans import get_limits, load_messages

TaskType = Literal["classification", "regression"]
ACTUAL_VS_PREDICTED_POINTS = 200


@dataclass(frozen=True)
class TrainResult:
    task: TaskType
    best_model_name: str
    cv_scores: dict[str, float]
    test_metrics: dict[str, Any]
    skipped_models: list[str]
    pipeline: Pipeline
    row_count: int
    warnings: list[str] = field(default_factory=list)
    actual_vs_predicted: list[list[float]] = field(default_factory=list)


def quality_warnings(task: TaskType, y: np.ndarray) -> list[str]:
    """Return the on-screen warnings for small data and unbalanced classes."""
    limits = get_limits()
    messages = load_messages()["status"]
    warnings: list[str] = []
    if len(y) < int(limits["small_dataset_rows"]):
        warnings.append(messages["SMALL_DATASET"].format(row_count=len(y)))
    if task == "classification":
        counts = np.unique(y, return_counts=True)[1]
        if counts.min() / len(y) < float(limits["unbalanced_class_ratio"]):
            warnings.append(messages["UNBALANCED_CLASSES"])
    return warnings


def detect_task(
    df: pd.DataFrame,
    label_col: str,
    column_types: dict[str, str],
) -> TaskType:
    """Classify if label is category or number with <= 10 distinct values, else regress."""
    col_type = column_types[label_col]
    if col_type == "category":
        return "classification"
    if col_type == "number":
        n_unique = int(df[label_col].dropna().nunique())
        max_classes = int(get_limits()["classification_max_unique_numeric"])
        return "classification" if n_unique <= max_classes else "regression"
    raise ValueError(f"Column '{label_col}' of type '{col_type}' cannot be used as a label.")


def _build_pipeline(
    model_name: str,
    task: TaskType,
    numeric_cols: list[str],
    categorical_cols: list[str],
    *,
    seed: int,
    tree_max_depth: int,
    forest_max_trees: int,
    remaining_budget: float | None,
    known_categories: dict[str, set[str]],
) -> Pipeline:
    steps: list[tuple[str, Any]] = [
        ("imputer", Imputer(numeric_cols=numeric_cols, categorical_cols=categorical_cols)),
        ("encoder", Encoder(categorical_cols, known_categories)),
    ]
    needs_scaler = model_name in {"linear", "logistic", "knn"}
    if needs_scaler:
        steps.append(("scaler", Scaler()))

    factories: dict[str, Callable[[], Any]] = {
        "linear": lambda: LinearRegressionModel(),
        "logistic": lambda: LogisticRegressionModel(),
        "tree": lambda: DecisionTreeModel(task=task, max_depth=tree_max_depth, seed=seed),
        "knn": lambda: KNNModel(task=task),
        "forest": lambda: RandomForestModel(
            task=task,
            n_estimators=forest_max_trees,
            max_depth=tree_max_depth,
            seed=seed,
            time_budget_seconds=remaining_budget,
        ),
    }
    steps.append(("model", factories[model_name]()))
    return Pipeline(steps)


def train_model(
    df: pd.DataFrame,
    label_col: str,
    input_cols: list[str],
    column_types: dict[str, str],
    *,
    test_size: float = 0.2,
    cv_folds: int = 5,
    seed: int = 42,
    time_budget_seconds: float = 60.0,
    tree_max_depth: int = 8,
    forest_max_trees: int = 100,
) -> TrainResult:
    """Run 80/20 split, 5-fold CV, winner refit, and single test-set evaluation."""
    if label_col in input_cols:
        raise ValueError("Label column cannot be included in input columns.")
    for col in [label_col, *input_cols]:
        if col not in column_types:
            raise ValueError(f"Unknown column: '{col}'.")
        if column_types[col] in {"date", "free_text"}:
            raise ValueError(f"Column '{col}' of type '{column_types[col]}' cannot be used.")

    valid_df = df.loc[df[label_col].notna(), [*input_cols, label_col]].reset_index(drop=True)
    if len(valid_df) < 10:
        raise ValueError("At least 10 rows with a non-missing label are required to train.")

    task = detect_task(valid_df, label_col, column_types)
    numeric_cols = [c for c in input_cols if column_types[c] == "number"]
    categorical_cols = [c for c in input_cols if column_types[c] == "category"]

    X_df = valid_df[input_cols]
    # Only the list of possible values is shared, never statistics: without it a value that
    # appears in one fold alone would stop the whole training run.
    known_categories = {
        col: {normalize_category(v) for v in X_df[col].dropna().unique()}
        for col in categorical_cols
    }
    if task == "classification":
        y = np.array([normalize_category(v) for v in valid_df[label_col].tolist()])
    else:
        y = valid_df[label_col].to_numpy(dtype=np.float64)

    stratify_arr = y if task == "classification" else None
    train_idx, test_idx = train_test_split_indices(
        len(valid_df), test_size=test_size, stratify=stratify_arr, seed=seed
    )
    X_train_df = X_df.iloc[train_idx].reset_index(drop=True)
    y_train = y[train_idx]
    X_test_df = X_df.iloc[test_idx].reset_index(drop=True)
    y_test = y[test_idx]

    folds = kfold_indices(
        len(X_train_df),
        n_splits=min(cv_folds, len(X_train_df)),
        stratify=y_train if task == "classification" else None,
        seed=seed,
    )

    model_order = (
        ["logistic", "tree", "knn", "forest"]
        if task == "classification"
        else ["linear", "tree", "knn", "forest"]
    )
    scorer = accuracy_score if task == "classification" else r2_score

    start = time.monotonic()
    cv_scores: dict[str, float] = {}
    skipped_models: list[str] = []

    for idx, model_name in enumerate(model_order):
        elapsed = time.monotonic() - start
        if idx > 0 and elapsed >= time_budget_seconds:
            skipped_models.extend(model_order[idx:])
            break

        fold_scores: list[float] = []
        for tr_f, va_f in folds:
            rem = max(0.1, time_budget_seconds - (time.monotonic() - start))
            pipe = _build_pipeline(
                model_name,
                task,
                numeric_cols,
                categorical_cols,
                seed=seed,
                tree_max_depth=tree_max_depth,
                forest_max_trees=forest_max_trees,
                remaining_budget=rem,
                known_categories=known_categories,
            )
            pipe.fit(X_train_df.iloc[tr_f].reset_index(drop=True), y_train[tr_f])
            preds = pipe.predict(X_train_df.iloc[va_f].reset_index(drop=True))
            fold_scores.append(scorer(y_train[va_f], preds))

        cv_scores[model_name] = float(np.mean(fold_scores))

    best_model_name = max(cv_scores.items(), key=lambda kv: kv[1])[0]
    winner_pipeline = _build_pipeline(
        best_model_name,
        task,
        numeric_cols,
        categorical_cols,
        seed=seed,
        tree_max_depth=tree_max_depth,
        forest_max_trees=forest_max_trees,
        remaining_budget=None,
        known_categories=known_categories,
    )
    winner_pipeline.fit(X_train_df, y_train)
    test_preds = winner_pipeline.predict(X_test_df)
    test_metrics = (
        classification_metrics(y_test, test_preds)
        if task == "classification"
        else regression_metrics(y_test, test_preds)
    )

    return TrainResult(
        task=task,
        best_model_name=best_model_name,
        cv_scores=cv_scores,
        test_metrics=test_metrics,
        skipped_models=skipped_models,
        pipeline=winner_pipeline,
        row_count=len(valid_df),
        warnings=quality_warnings(task, y),
        actual_vs_predicted=(
            np.column_stack([y_test, test_preds])[:ACTUAL_VS_PREDICTED_POINTS].tolist()
            if task == "regression"
            else []
        ),
    )
