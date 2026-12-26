from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.ensemble import (
    GradientBoostingClassifier,
    GradientBoostingRegressor,
    RandomForestClassifier,
    RandomForestRegressor,
)
from sklearn.linear_model import LinearRegression, LogisticRegression
from sklearn.neighbors import KNeighborsClassifier, KNeighborsRegressor
from sklearn.tree import DecisionTreeClassifier, DecisionTreeRegressor

from app.ml.metrics import accuracy_score, r2_score
from app.ml.models import (
    DecisionTreeModel,
    GradientBoostingModel,
    KNNModel,
    LinearRegressionModel,
    LogisticRegressionModel,
    RandomForestModel,
)
from app.ml.persist import load_pipeline, save_pipeline
from app.ml.preprocess import Pipeline, Scaler
from app.ml.trainer import detect_task, train_model


def _make_regression_data(
    n: int = 300, n_features: int = 9, seed: int = 42
) -> tuple[np.ndarray, np.ndarray]:
    rng = np.random.default_rng(seed)
    X = rng.normal(0.0, 1.0, size=(n, n_features))
    y = 3.0 * X[:, 0] - 2.0 * X[:, 1] + 0.5 * X[:, 2] ** 2 + 1.5 + rng.normal(0.0, 0.2, size=n)
    return X, y


def _make_classification_data(
    n: int = 300, n_classes: int = 3, seed: int = 42
) -> tuple[np.ndarray, np.ndarray]:
    rng = np.random.default_rng(seed)
    X = rng.normal(0.0, 1.0, size=(n, 5))
    W = rng.normal(0.0, 2.0, size=(5, n_classes))
    logits = X @ W
    y_idx = np.argmax(logits, axis=1)
    labels = np.array([f"cls_{i}" for i in range(n_classes)])
    return X, labels[y_idx]


def _assert_pipeline_roundtrip(tmp_path: Path, model: object, X: np.ndarray, y: np.ndarray) -> None:
    pipe = Pipeline([("scaler", Scaler()), ("model", model)]).fit(X, y)
    preds = pipe.predict(X[:20])
    base = tmp_path / "roundtrip"
    save_pipeline(pipe, base)
    reloaded = load_pipeline(base)
    np.testing.assert_array_equal(preds, reloaded.predict(X[:20]))


def test_linear_regression_matches_unpenalized_reference_and_persists(tmp_path: Path) -> None:
    X, y = _make_regression_data(250)
    X_tr, X_te = X[:200], X[200:]
    y_tr, y_te = y[:200], y[200:]

    model_zero = LinearRegressionModel(ridge_alpha=0.0).fit(X_tr, y_tr)
    sk_lin = LinearRegression().fit(X_tr, y_tr)
    np.testing.assert_allclose(model_zero.predict(X_te), sk_lin.predict(X_te), atol=1e-6)

    model = LinearRegressionModel(ridge_alpha=1e-6).fit(X_tr, y_tr)
    assert r2_score(y_te, model.predict(X_te)) > 0.90
    _assert_pipeline_roundtrip(tmp_path, LinearRegressionModel(), X_tr, y_tr)


def test_logistic_regression_matches_sklearn_and_persists(tmp_path: Path) -> None:
    X, y = _make_classification_data(300, n_classes=3)
    X_tr, X_te = X[:240], X[240:]
    y_tr, y_te = y[:240], y[240:]

    model = LogisticRegressionModel().fit(X_tr, y_tr)
    sk_log = LogisticRegression(max_iter=500).fit(X_tr, y_tr)
    our_acc = accuracy_score(y_te, model.predict(X_te))
    sk_acc = accuracy_score(y_te, sk_log.predict(X_te))
    assert our_acc > 0.85
    assert abs(our_acc - sk_acc) <= 0.02
    _assert_pipeline_roundtrip(tmp_path, LogisticRegressionModel(), X_tr, y_tr)


def test_decision_tree_matches_sklearn_and_is_reproducible(tmp_path: Path) -> None:
    Xr, yr = _make_regression_data(300)
    t1 = DecisionTreeModel(task="regression", max_depth=8, min_samples_leaf=5, seed=42).fit(
        Xr[:240], yr[:240]
    )
    t2 = DecisionTreeModel(task="regression", max_depth=8, min_samples_leaf=5, seed=42).fit(
        Xr[:240], yr[:240]
    )
    np.testing.assert_array_equal(t1.predict(Xr[240:]), t2.predict(Xr[240:]))

    sk_tr = DecisionTreeRegressor(max_depth=8, min_samples_leaf=5, random_state=42).fit(
        Xr[:240], yr[:240]
    )
    assert (
        abs(r2_score(yr[240:], t1.predict(Xr[240:])) - r2_score(yr[240:], sk_tr.predict(Xr[240:])))
        <= 0.05
    )

    Xc, yc = _make_classification_data(300, n_classes=3)
    tc = DecisionTreeModel(task="classification", max_depth=8, min_samples_leaf=5, seed=42).fit(
        Xc[:240], yc[:240]
    )
    sk_tc = DecisionTreeClassifier(max_depth=8, min_samples_leaf=5, random_state=42).fit(
        Xc[:240], yc[:240]
    )
    assert (
        abs(
            accuracy_score(yc[240:], tc.predict(Xc[240:]))
            - accuracy_score(yc[240:], sk_tc.predict(Xc[240:]))
        )
        <= 0.05
    )
    _assert_pipeline_roundtrip(
        tmp_path, DecisionTreeModel(task="classification", seed=42), Xc[:240], yc[:240]
    )


def test_random_forest_matches_sklearn_and_reproducible(tmp_path: Path) -> None:
    Xr, yr = _make_regression_data(300)
    rf1 = RandomForestModel(task="regression", n_estimators=40, seed=42).fit(Xr[:240], yr[:240])
    rf2 = RandomForestModel(task="regression", n_estimators=40, seed=42).fit(Xr[:240], yr[:240])
    np.testing.assert_array_equal(rf1.predict(Xr[240:]), rf2.predict(Xr[240:]))

    sk_rf_r = RandomForestRegressor(
        n_estimators=40,
        max_depth=8,
        min_samples_leaf=5,
        max_features=max(1, Xr.shape[1] // 3),
        random_state=42,
    ).fit(Xr[:240], yr[:240])
    assert r2_score(yr[240:], rf1.predict(Xr[240:])) > 0.70
    assert (
        abs(
            r2_score(yr[240:], rf1.predict(Xr[240:]))
            - r2_score(yr[240:], sk_rf_r.predict(Xr[240:]))
        )
        <= 0.05
    )

    Xc, yc = _make_classification_data(300, n_classes=3)
    rf_c = RandomForestModel(task="classification", n_estimators=40, seed=42).fit(
        Xc[:240], yc[:240]
    )
    sk_rf_c = RandomForestClassifier(
        n_estimators=40, max_depth=8, min_samples_leaf=5, random_state=42
    ).fit(Xc[:240], yc[:240])
    assert (
        abs(
            accuracy_score(yc[240:], rf_c.predict(Xc[240:]))
            - accuracy_score(yc[240:], sk_rf_c.predict(Xc[240:]))
        )
        <= 0.05
    )
    _assert_pipeline_roundtrip(
        tmp_path,
        RandomForestModel(task="classification", n_estimators=20, seed=42),
        Xc[:240],
        yc[:240],
    )


def test_knn_matches_sklearn_and_persists(tmp_path: Path) -> None:
    Xr, yr = _make_regression_data(200)
    knn_r = KNNModel(task="regression", k=5, chunk_size=16).fit(Xr[:160], yr[:160])
    sk_knn_r = KNeighborsRegressor(n_neighbors=5).fit(Xr[:160], yr[:160])
    np.testing.assert_allclose(knn_r.predict(Xr[160:]), sk_knn_r.predict(Xr[160:]), atol=1e-12)

    Xc, yc = _make_classification_data(200, n_classes=3)
    knn_c = KNNModel(task="classification", k=5, chunk_size=16).fit(Xc[:160], yc[:160])
    sk_knn_c = KNeighborsClassifier(n_neighbors=5).fit(Xc[:160], yc[:160])
    np.testing.assert_array_equal(knn_c.predict(Xc[160:]), sk_knn_c.predict(Xc[160:]))
    _assert_pipeline_roundtrip(tmp_path, KNNModel(task="classification", k=5), Xc[:160], yc[:160])


def test_gradient_boosting_accuracy_reproducibility_and_persist(tmp_path: Path) -> None:
    Xr, yr = _make_regression_data(300)
    gb1 = GradientBoostingModel(task="regression", n_estimators=60, seed=42).fit(Xr[:240], yr[:240])
    gb2 = GradientBoostingModel(task="regression", n_estimators=60, seed=42).fit(Xr[:240], yr[:240])
    np.testing.assert_array_equal(gb1.predict(Xr[240:]), gb2.predict(Xr[240:]))

    sk_gbr = GradientBoostingRegressor(n_estimators=60, max_depth=3, random_state=42).fit(
        Xr[:240], yr[:240]
    )
    assert r2_score(yr[240:], gb1.predict(Xr[240:])) > 0.85
    assert (
        abs(
            r2_score(yr[240:], gb1.predict(Xr[240:])) - r2_score(yr[240:], sk_gbr.predict(Xr[240:]))
        )
        <= 0.05
    )

    # Binary and multiclass classification
    for n_cls in (2, 3):
        Xc, yc = _make_classification_data(300, n_classes=n_cls)
        gbc = GradientBoostingModel(
            task="classification", n_estimators=100, learning_rate=0.2, seed=42
        ).fit(Xc[:240], yc[:240])
        sk_gbc = GradientBoostingClassifier(
            n_estimators=100, learning_rate=0.1, max_depth=3, random_state=42
        ).fit(Xc[:240], yc[:240])
        assert accuracy_score(yc[240:], gbc.predict(Xc[240:])) > 0.80
        assert (
            abs(
                accuracy_score(yc[240:], gbc.predict(Xc[240:]))
                - accuracy_score(yc[240:], sk_gbc.predict(Xc[240:]))
            )
            <= 0.05
        )
    _assert_pipeline_roundtrip(
        tmp_path,
        GradientBoostingModel(task="classification", n_estimators=20, seed=42),
        Xc[:240],
        yc[:240],
    )


def test_trainer_regression_and_classification_end_to_end(tmp_path: Path) -> None:
    rng = np.random.default_rng(42)
    n = 150
    x1 = rng.normal(10.0, 2.0, size=n)
    x2 = rng.uniform(0.0, 5.0, size=n)
    flag = rng.choice([True, False, "True", "False"], size=n)
    y_reg = 4.0 * x1 - 1.5 * x2 + np.where(np.isin(flag, [True, "True"]), 5.0, 0.0)
    y_reg[0] = np.nan  # Trainer must drop rows with missing label.
    x1[1] = np.nan

    df_reg = pd.DataFrame({"x1": x1, "x2": x2, "flag": flag, "target": y_reg})
    col_types = {"x1": "number", "x2": "number", "flag": "category", "target": "number"}

    assert detect_task(df_reg.dropna(subset=["target"]), "target", col_types) == "regression"

    res1 = train_model(
        df_reg,
        "target",
        ["x1", "x2", "flag"],
        col_types,
        forest_max_trees=20,
        seed=42,
    )
    res2 = train_model(
        df_reg,
        "target",
        ["x1", "x2", "flag"],
        col_types,
        forest_max_trees=20,
        seed=42,
    )
    assert res1.task == "regression"
    assert res1.row_count == n - 1
    assert set(res1.cv_scores.keys()) == {"linear", "tree", "knn", "forest", "gradient_boosting"}
    assert res1.cv_scores == res2.cv_scores
    assert res1.test_metrics["r2"] > 0.90

    sample = df_reg[["x1", "x2", "flag"]].iloc[:5].copy()
    save_pipeline(res1.pipeline, tmp_path / "reg_pipe")
    reloaded = load_pipeline(tmp_path / "reg_pipe")
    np.testing.assert_array_equal(res1.pipeline.predict(sample), reloaded.predict(sample))

    # Classification with numeric label <= 10 distinct values
    y_cls = np.where(x1 + x2 > 12.5, 1, 0)
    df_cls = pd.DataFrame({"x1": x1, "x2": x2, "flag": flag, "label": y_cls})
    cls_types = {"x1": "number", "x2": "number", "flag": "category", "label": "number"}
    assert detect_task(df_cls, "label", cls_types) == "classification"

    res_cls = train_model(
        df_cls,
        "label",
        ["x1", "x2", "flag"],
        cls_types,
        forest_max_trees=20,
        seed=42,
    )
    assert res_cls.task == "classification"
    assert res_cls.test_metrics["accuracy"] > 0.85
    assert set(res_cls.cv_scores.keys()) == {
        "logistic",
        "tree",
        "knn",
        "forest",
        "gradient_boosting",
    }

    # Time budget early stop leaves remaining models in skipped_models
    res_budget = train_model(
        df_cls,
        "label",
        ["x1", "x2", "flag"],
        cls_types,
        forest_max_trees=20,
        time_budget_seconds=0.0001,
        seed=42,
    )
    assert len(res_budget.cv_scores) >= 1
    assert len(res_budget.skipped_models) >= 1
