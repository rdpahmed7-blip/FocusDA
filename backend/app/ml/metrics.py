from typing import Any

import numpy as np
import pandas as pd


def _validate_pair(y_true: Any, y_pred: Any) -> tuple[np.ndarray, np.ndarray]:
    yt = np.asarray(y_true)
    yp = np.asarray(y_pred)
    if yt.shape != yp.shape:
        raise ValueError(f"Shape mismatch: y_true {yt.shape} vs y_pred {yp.shape}.")
    if yt.size == 0:
        raise ValueError("Inputs must not be empty.")
    return yt, yp


def r2_score(y_true: Any, y_pred: Any) -> float:
    """Compute coefficient of determination R^2."""
    yt, yp = _validate_pair(y_true, y_pred)
    yt_f = yt.astype(np.float64, copy=False)
    yp_f = yp.astype(np.float64, copy=False)
    diff = yt_f - yp_f
    ss_res = float(np.dot(diff, diff))
    centered = yt_f - np.mean(yt_f)
    ss_tot = float(np.dot(centered, centered))
    if ss_tot == 0.0:
        return 1.0 if ss_res == 0.0 else 0.0
    return float(1.0 - ss_res / ss_tot)


def rmse(y_true: Any, y_pred: Any) -> float:
    """Compute root mean squared error."""
    yt, yp = _validate_pair(y_true, y_pred)
    diff = yt.astype(np.float64, copy=False) - yp.astype(np.float64, copy=False)
    return float(np.sqrt(np.dot(diff, diff) / yt.size))


def regression_metrics(y_true: Any, y_pred: Any) -> dict[str, float]:
    """Return R^2 and RMSE for regression evaluation."""
    return {
        "r2": r2_score(y_true, y_pred),
        "rmse": rmse(y_true, y_pred),
    }


def _confusion_matrix_with_labels(
    y_true: Any,
    y_pred: Any,
    labels: list[Any] | None = None,
) -> tuple[np.ndarray, list[Any]]:
    yt, yp = _validate_pair(y_true, y_pred)
    n = len(yt)
    if labels is None:
        both = np.concatenate([yt, yp])
        codes, uniques = pd.factorize(both, sort=True)
        yt_idx = codes[:n]
        yp_idx = codes[n:]
        k = len(uniques)
        cm = np.bincount(yt_idx * k + yp_idx, minlength=k * k).reshape(k, k)
        return cm, uniques.tolist()

    label_list = list(labels)
    k = len(label_list)
    mapping = {lbl: idx for idx, lbl in enumerate(label_list)}
    yt_idx = np.array([mapping.get(v, -1) for v in yt], dtype=np.intp)
    yp_idx = np.array([mapping.get(v, -1) for v in yp], dtype=np.intp)
    valid = (yt_idx >= 0) & (yp_idx >= 0)
    cm = np.bincount(yt_idx[valid] * k + yp_idx[valid], minlength=k * k).reshape(k, k)
    return cm, label_list


def confusion_matrix(
    y_true: Any,
    y_pred: Any,
    labels: list[Any] | None = None,
) -> np.ndarray:
    """Compute confusion matrix C where C[i, j] is true class i predicted as j."""
    cm, _ = _confusion_matrix_with_labels(y_true, y_pred, labels=labels)
    return cm


def accuracy_score(y_true: Any, y_pred: Any) -> float:
    """Compute classification accuracy."""
    yt, yp = _validate_pair(y_true, y_pred)
    return float(np.mean(yt == yp))


def _macro_precision_recall_from_cm(cm: np.ndarray) -> tuple[float, float]:
    k = cm.shape[0]
    tp = np.diag(cm)
    pred_sum = cm.sum(axis=0)
    true_sum = cm.sum(axis=1)
    prec = np.divide(tp, pred_sum, out=np.zeros(k, dtype=np.float64), where=pred_sum > 0)
    rec = np.divide(tp, true_sum, out=np.zeros(k, dtype=np.float64), where=true_sum > 0)
    return float(np.mean(prec)), float(np.mean(rec))


def precision_macro_score(y_true: Any, y_pred: Any) -> float:
    """Compute unweighted mean of per-class precision."""
    cm, _ = _confusion_matrix_with_labels(y_true, y_pred)
    prec, _ = _macro_precision_recall_from_cm(cm)
    return prec


def recall_macro_score(y_true: Any, y_pred: Any) -> float:
    """Compute unweighted mean of per-class recall."""
    cm, _ = _confusion_matrix_with_labels(y_true, y_pred)
    _, rec = _macro_precision_recall_from_cm(cm)
    return rec


def classification_metrics(y_true: Any, y_pred: Any) -> dict[str, Any]:
    """Return accuracy, macro precision, macro recall, confusion matrix, and labels."""
    cm, labels = _confusion_matrix_with_labels(y_true, y_pred)
    acc = float(np.trace(cm) / cm.sum())
    prec, rec = _macro_precision_recall_from_cm(cm)
    return {
        "accuracy": acc,
        "precision_macro": prec,
        "recall_macro": rec,
        "confusion_matrix": cm.tolist(),
        "labels": labels,
    }
