import json
from pathlib import Path

import numpy as np
import pandas as pd
import pytest
from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer as SkSimpleImputer
from sklearn.metrics import (
    accuracy_score as sk_accuracy_score,
)
from sklearn.metrics import (
    confusion_matrix as sk_confusion_matrix,
)
from sklearn.metrics import (
    precision_score as sk_precision_score,
)
from sklearn.metrics import (
    r2_score as sk_r2_score,
)
from sklearn.metrics import (
    recall_score as sk_recall_score,
)
from sklearn.metrics import (
    root_mean_squared_error as sk_rmse,
)
from sklearn.model_selection import StratifiedKFold, StratifiedShuffleSplit
from sklearn.pipeline import Pipeline as SkPipeline
from sklearn.preprocessing import OneHotEncoder as SkOneHotEncoder
from sklearn.preprocessing import StandardScaler as SkStandardScaler

from app.ml.metrics import (
    accuracy_score,
    classification_metrics,
    confusion_matrix,
    precision_macro_score,
    r2_score,
    recall_macro_score,
    regression_metrics,
    rmse,
)
from app.ml.persist import (
    deserialize_pipeline,
    load_pipeline,
    save_pipeline,
    serialize_pipeline,
)
from app.ml.preprocess import (
    Encoder,
    Imputer,
    Pipeline,
    Scaler,
    UnknownCategoryError,
)
from app.ml.split import kfold_indices, train_test_split_indices


def test_imputer_matches_sklearn() -> None:
    df = pd.DataFrame(
        {
            "num1": [10.0, np.nan, 20.0, 30.0, 40.0],
            "num2": [1.0, 2.0, np.nan, 4.0, 5.0],
            "cat1": ["a", "b", None, "a", "c"],
        }
    )
    imp = Imputer(numeric_cols=["num1", "num2"], categorical_cols=["cat1"])
    out = imp.fit_transform(df)
    assert isinstance(out, pd.DataFrame)

    sk_num = SkSimpleImputer(strategy="median").fit_transform(df[["num1", "num2"]])
    sk_cat = SkSimpleImputer(strategy="most_frequent", missing_values=None).fit_transform(
        df[["cat1"]].astype(object)
    )

    np.testing.assert_allclose(out[["num1", "num2"]].to_numpy(), sk_num)
    assert out["cat1"].tolist() == sk_cat[:, 0].tolist()


def test_encoder_matches_sklearn() -> None:
    df = pd.DataFrame(
        {
            "num": [1.5, 2.5, 3.5, 4.5],
            "color": ["red", "blue", "green", "red"],
            "size": ["S", "M", "L", "M"],
        }
    )
    enc = Encoder(categorical_cols=["color", "size"])
    out = enc.fit_transform(df)

    sk_ct = ColumnTransformer(
        transformers=[
            ("num", "passthrough", ["num"]),
            ("cat", SkOneHotEncoder(sparse_output=False), ["color", "size"]),
        ]
    )
    sk_out = sk_ct.fit_transform(df)
    np.testing.assert_allclose(out, sk_out)


def test_encoder_boolean_and_string_true_identical() -> None:
    train_df = pd.DataFrame({"flag": [True, False, True, False]})
    enc = Encoder(categorical_cols=["flag"]).fit(train_df)

    pred_bool = enc.transform(pd.DataFrame({"flag": [True, False, np.bool_(True)]}))
    pred_str = enc.transform(pd.DataFrame({"flag": ["True", "False", " True "]}))
    np.testing.assert_array_equal(pred_bool, pred_str)

    # Fitting on strings and transforming booleans also matches.
    enc_from_str = Encoder(categorical_cols=["flag"]).fit(pd.DataFrame({"flag": ["True", "False"]}))
    np.testing.assert_array_equal(
        enc_from_str.transform(pd.DataFrame({"flag": [True, False]})),
        enc.transform(pd.DataFrame({"flag": ["True", "False"]})),
    )


def test_encoder_unknown_category_raises_clear_error() -> None:
    train_df = pd.DataFrame({"city": ["Lahore", "Karachi", "Islamabad"]})
    enc = Encoder(categorical_cols=["city"]).fit(train_df)

    with pytest.raises(UnknownCategoryError, match="Unknown category 'Quetta' in column 'city'"):
        enc.transform(pd.DataFrame({"city": ["Lahore", "Quetta"]}))


def test_scaler_matches_sklearn_including_constant_column() -> None:
    X = np.array(
        [
            [1.0, 5.0, 100.0],
            [2.0, 5.0, 200.0],
            [3.0, 5.0, 300.0],
            [4.0, 5.0, 400.0],
        ]
    )
    scaler = Scaler()
    out = scaler.fit_transform(X)
    sk_out = SkStandardScaler().fit_transform(X)
    np.testing.assert_allclose(out, sk_out, atol=1e-12)
    np.testing.assert_array_equal(out[:, 1], np.zeros(4))


def test_pipeline_matches_sklearn_and_persists(tmp_path: Path) -> None:
    train_df = pd.DataFrame(
        {
            "age": [25.0, np.nan, 35.0, 45.0, 55.0, 30.0],
            "const": [7.0, 7.0, 7.0, 7.0, 7.0, 7.0],
            "active": [True, False, "True", None, False, True],
            "tier": ["free", "pro", "free", "pro", "free", None],
        }
    )
    test_df = pd.DataFrame(
        {
            "age": [28.0, np.nan, 50.0],
            "const": [7.0, 7.0, 7.0],
            "active": ["True", False, True],
            "tier": ["pro", None, "free"],
        }
    )

    pipe = Pipeline(
        [
            (
                "imputer",
                Imputer(numeric_cols=["age", "const"], categorical_cols=["active", "tier"]),
            ),
            ("encoder", Encoder(categorical_cols=["active", "tier"])),
            ("scaler", Scaler()),
        ]
    )
    train_out = pipe.fit_transform(train_df)
    test_out = pipe.transform(test_df)

    # Build equivalent sklearn reference on normalized categoricals.
    def prep_for_sk(frame: pd.DataFrame) -> pd.DataFrame:
        copy = frame.copy()
        for col in ["active", "tier"]:
            copy[col] = copy[col].map(
                lambda v: np.nan if pd.isna(v) else ("True" if v is True else str(v).strip())
            )
        return copy

    sk_train = prep_for_sk(train_df)
    sk_test = prep_for_sk(test_df)
    sk_pipe = SkPipeline(
        [
            (
                "prep",
                ColumnTransformer(
                    [
                        ("num", SkSimpleImputer(strategy="median"), ["age", "const"]),
                        (
                            "cat",
                            SkPipeline(
                                [
                                    ("imp", SkSimpleImputer(strategy="most_frequent")),
                                    ("ohe", SkOneHotEncoder(sparse_output=False)),
                                ]
                            ),
                            ["active", "tier"],
                        ),
                    ]
                ),
            ),
            ("scaler", SkStandardScaler()),
        ]
    )
    sk_train_out = sk_pipe.fit_transform(sk_train)
    sk_test_out = sk_pipe.transform(sk_test)
    np.testing.assert_allclose(train_out, sk_train_out, atol=1e-12)
    np.testing.assert_allclose(test_out, sk_test_out, atol=1e-12)

    # Save and reload via disk and verify allow_pickle=False.
    base = tmp_path / "model" / "pipeline"
    json_path, npz_path = save_pipeline(pipe, base)
    assert json_path.exists() and npz_path.exists()
    with np.load(npz_path, allow_pickle=False) as archive:
        assert len(archive.files) > 0

    reloaded = load_pipeline(base)
    reloaded_out = reloaded.transform(test_df)
    np.testing.assert_array_equal(test_out, reloaded_out)

    # Also test in-memory bytes round-trip.
    j_bytes, n_bytes = serialize_pipeline(pipe)
    reloaded_mem = deserialize_pipeline(j_bytes, n_bytes)
    np.testing.assert_array_equal(test_out, reloaded_mem.transform(test_df))


def test_persist_rejects_bad_version_or_step() -> None:
    pipe = Pipeline([("scaler", Scaler())]).fit(np.array([[1.0, 2.0], [3.0, 4.0]]))
    j_bytes, n_bytes = serialize_pipeline(pipe)
    payload = json.loads(j_bytes.decode("utf-8"))

    bad_ver = dict(payload, format_version=99)
    with pytest.raises(ValueError, match="Unsupported pipeline format version"):
        deserialize_pipeline(json.dumps(bad_ver).encode("utf-8"), n_bytes)

    bad_step = json.loads(j_bytes.decode("utf-8"))
    bad_step["pipeline"]["steps"][0]["type"] = "EvilClass"
    with pytest.raises(ValueError, match="Unknown pipeline step type"):
        deserialize_pipeline(json.dumps(bad_step).encode("utf-8"), n_bytes)


def test_split_stratified_and_kfold_match_sklearn_properties() -> None:
    rng = np.random.default_rng(7)
    y = rng.choice(["A", "B", "C"], size=150, p=[0.5, 0.3, 0.2])

    tr_idx, te_idx = train_test_split_indices(len(y), test_size=0.2, stratify=y, seed=42)
    assert len(tr_idx) + len(te_idx) == len(y)
    assert len(np.intersect1d(tr_idx, te_idx)) == 0
    assert len(te_idx) == 30

    sk_sss = StratifiedShuffleSplit(n_splits=1, test_size=0.2, random_state=42)
    _, sk_te = next(sk_sss.split(np.zeros(len(y)), y))
    for cls in ["A", "B", "C"]:
        our_prop = float(np.mean(y[te_idx] == cls))
        sk_prop = float(np.mean(y[sk_te] == cls))
        assert abs(our_prop - sk_prop) <= 0.04

    folds = kfold_indices(len(y), n_splits=5, stratify=y, seed=42)
    sk_splitter = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    sk_folds = list(sk_splitter.split(np.zeros(len(y)), y))
    seen_val: list[int] = []
    for (tr, va), (sk_tr, sk_va) in zip(folds, sk_folds, strict=True):
        assert len(np.intersect1d(tr, va)) == 0
        assert len(tr) + len(va) == len(y)
        assert abs(len(va) - len(sk_va)) <= 1
        assert abs(len(tr) - len(sk_tr)) <= 1
        seen_val.extend(va.tolist())
    assert sorted(seen_val) == list(range(len(y)))


def test_regression_and_classification_metrics_match_sklearn() -> None:
    y_true_reg = np.array([3.0, -0.5, 2.0, 7.0, 4.2])
    y_pred_reg = np.array([2.5, 0.0, 2.0, 8.0, 4.0])
    assert abs(r2_score(y_true_reg, y_pred_reg) - sk_r2_score(y_true_reg, y_pred_reg)) < 1e-12
    assert abs(rmse(y_true_reg, y_pred_reg) - sk_rmse(y_true_reg, y_pred_reg)) < 1e-12
    reg_summary = regression_metrics(y_true_reg, y_pred_reg)
    assert abs(reg_summary["r2"] - sk_r2_score(y_true_reg, y_pred_reg)) < 1e-12
    assert abs(reg_summary["rmse"] - sk_rmse(y_true_reg, y_pred_reg)) < 1e-12

    # Constant target edge case
    const_y = np.array([5.0, 5.0, 5.0])
    assert r2_score(const_y, const_y) == sk_r2_score(const_y, const_y)

    # Classification with zero-division class ('c' never predicted)
    y_true_cls = np.array(["a", "b", "c", "a", "b", "c"])
    y_pred_cls = np.array(["a", "a", "b", "a", "b", "b"])
    acc_diff = abs(
        accuracy_score(y_true_cls, y_pred_cls) - sk_accuracy_score(y_true_cls, y_pred_cls)
    )
    assert acc_diff < 1e-12
    assert (
        abs(
            precision_macro_score(y_true_cls, y_pred_cls)
            - sk_precision_score(y_true_cls, y_pred_cls, average="macro", zero_division=0)
        )
        < 1e-12
    )
    assert (
        abs(
            recall_macro_score(y_true_cls, y_pred_cls)
            - sk_recall_score(y_true_cls, y_pred_cls, average="macro", zero_division=0)
        )
        < 1e-12
    )
    np.testing.assert_array_equal(
        confusion_matrix(y_true_cls, y_pred_cls),
        sk_confusion_matrix(y_true_cls, y_pred_cls),
    )

    cls_summary = classification_metrics(y_true_cls, y_pred_cls)
    assert cls_summary["labels"] == ["a", "b", "c"]
    assert cls_summary["confusion_matrix"] == sk_confusion_matrix(y_true_cls, y_pred_cls).tolist()
