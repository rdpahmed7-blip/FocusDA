import time
from typing import Any, Self

import numpy as np

from app.ml.models.tree import DecisionTreeModel


def _sigmoid(x: np.ndarray) -> np.ndarray:
    clipped = np.clip(x, -30.0, 30.0)
    return 1.0 / (1.0 + np.exp(-clipped))


def _softmax(logits: np.ndarray) -> np.ndarray:
    shifted = logits - logits.max(axis=1, keepdims=True)
    exp_l = np.exp(shifted)
    return exp_l / exp_l.sum(axis=1, keepdims=True)


class GradientBoostingModel:
    """Gradient boosted regression trees for regression and classification."""

    def __init__(
        self,
        task: str = "regression",
        n_estimators: int = 100,
        learning_rate: float = 0.1,
        max_depth: int = 3,
        min_samples_leaf: int = 5,
        max_bins: int = 256,
        seed: int = 42,
        time_budget_seconds: float | None = None,
    ) -> None:
        if task not in {"regression", "classification"}:
            raise ValueError(f"Unsupported task: {task}")
        self.task = task
        self.n_estimators = int(n_estimators)
        self.learning_rate = float(learning_rate)
        self.max_depth = int(max_depth)
        self.min_samples_leaf = int(min_samples_leaf)
        self.max_bins = int(max_bins)
        self.seed = int(seed)
        self.time_budget_seconds = time_budget_seconds

        self.classes_: np.ndarray = np.empty(0)
        self.init_score_: np.ndarray = np.empty(0, dtype=np.float64)
        self.stages_: list[list[DecisionTreeModel]] = []
        self._is_fitted: bool = False

    def fit(self, X: np.ndarray, y: np.ndarray) -> Self:
        X_arr = np.asarray(X, dtype=np.float64)
        y_raw = np.asarray(y).ravel()
        if X_arr.ndim != 2 or X_arr.shape[0] == 0:
            raise ValueError("GradientBoostingModel requires a non-empty 2D feature array.")
        if len(y_raw) != X_arr.shape[0]:
            raise ValueError("X and y must have the same number of rows.")

        n = len(X_arr)
        start = time.monotonic()
        self.stages_ = []

        if self.task == "regression":
            y_f = y_raw.astype(np.float64, copy=False)
            self.classes_ = np.empty(0)
            init_val = float(np.mean(y_f))
            self.init_score_ = np.array([init_val], dtype=np.float64)
            pred = np.full(n, init_val, dtype=np.float64)
            for i in range(self.n_estimators):
                residual = y_f - pred
                tree = DecisionTreeModel(
                    task="regression",
                    max_depth=self.max_depth,
                    min_samples_leaf=self.min_samples_leaf,
                    max_bins=self.max_bins,
                    seed=self.seed + i + 1,
                ).fit(X_arr, residual)
                pred += self.learning_rate * tree.predict(X_arr)
                self.stages_.append([tree])
                if self.time_budget_seconds is not None and (
                    time.monotonic() - start >= self.time_budget_seconds
                ):
                    break
        else:
            classes, y_idx = np.unique(y_raw, return_inverse=True)
            self.classes_ = classes
            k = len(classes)
            if k == 1:
                self.init_score_ = np.zeros(1, dtype=np.float64)
                self._is_fitted = True
                return self

            if k == 2:
                p = float(np.clip(np.mean(y_idx), 1e-6, 1.0 - 1e-6))
                init_logit = float(np.log(p / (1.0 - p)))
                self.init_score_ = np.array([init_logit], dtype=np.float64)
                raw_score = np.full(n, init_logit, dtype=np.float64)
                y_bin = y_idx.astype(np.float64)
                for i in range(self.n_estimators):
                    prob = _sigmoid(raw_score)
                    residual = y_bin - prob
                    tree = DecisionTreeModel(
                        task="regression",
                        max_depth=self.max_depth,
                        min_samples_leaf=self.min_samples_leaf,
                        max_bins=self.max_bins,
                        seed=self.seed + i + 1,
                    ).fit(X_arr, residual)
                    raw_score += self.learning_rate * tree.predict(X_arr)
                    self.stages_.append([tree])
                    if self.time_budget_seconds is not None and (
                        time.monotonic() - start >= self.time_budget_seconds
                    ):
                        break
            else:
                self.init_score_ = np.zeros(k, dtype=np.float64)
                raw_scores = np.zeros((n, k), dtype=np.float64)
                Y_oh = np.eye(k, dtype=np.float64)[y_idx]
                for i in range(self.n_estimators):
                    probs = _softmax(raw_scores)
                    stage_trees: list[DecisionTreeModel] = []
                    for c in range(k):
                        residual = Y_oh[:, c] - probs[:, c]
                        tree = DecisionTreeModel(
                            task="regression",
                            max_depth=self.max_depth,
                            min_samples_leaf=self.min_samples_leaf,
                            max_bins=self.max_bins,
                            seed=self.seed + i * k + c + 1,
                        ).fit(X_arr, residual)
                        raw_scores[:, c] += self.learning_rate * tree.predict(X_arr)
                        stage_trees.append(tree)
                    self.stages_.append(stage_trees)
                    if self.time_budget_seconds is not None and (
                        time.monotonic() - start >= self.time_budget_seconds
                    ):
                        break

        self._is_fitted = True
        return self

    def predict_proba(self, X: np.ndarray) -> np.ndarray:
        if not self._is_fitted:
            raise RuntimeError("GradientBoostingModel must be fitted before calling predict.")
        if self.task != "classification":
            raise AttributeError("predict_proba is only available for classification.")
        X_arr = np.asarray(X, dtype=np.float64)
        n = len(X_arr)
        k = len(self.classes_)
        if k == 1:
            return np.ones((n, 1), dtype=np.float64)
        if k == 2:
            raw = np.full(n, float(self.init_score_[0]), dtype=np.float64)
            for stage in self.stages_:
                raw += self.learning_rate * stage[0].predict(X_arr)
            p1 = _sigmoid(raw)
            return np.column_stack([1.0 - p1, p1])

        raw_scores = np.broadcast_to(self.init_score_, (n, k)).copy()
        for stage in self.stages_:
            for c, tree in enumerate(stage):
                raw_scores[:, c] += self.learning_rate * tree.predict(X_arr)
        return _softmax(raw_scores)

    def predict(self, X: np.ndarray) -> np.ndarray:
        if not self._is_fitted:
            raise RuntimeError("GradientBoostingModel must be fitted before calling predict.")
        X_arr = np.asarray(X, dtype=np.float64)
        if self.task == "classification":
            return self.classes_[np.argmax(self.predict_proba(X_arr), axis=1)]
        pred = np.full(len(X_arr), float(self.init_score_[0]), dtype=np.float64)
        for stage in self.stages_:
            pred += self.learning_rate * stage[0].predict(X_arr)
        return pred

    def to_state(self) -> tuple[dict[str, Any], dict[str, np.ndarray]]:
        if not self._is_fitted:
            raise RuntimeError("Cannot serialize an unfitted GradientBoostingModel.")
        classes_meta = [c.item() if isinstance(c, np.generic) else c for c in self.classes_]
        stages_meta: list[list[dict[str, Any]]] = []
        arrays: dict[str, np.ndarray] = {"init_score": self.init_score_}
        for s_idx, stage in enumerate(self.stages_):
            stage_meta: list[dict[str, Any]] = []
            for t_idx, tree in enumerate(stage):
                t_meta, t_arrays = tree.to_state()
                prefix = f"s{s_idx}_t{t_idx}__"
                for key, arr in t_arrays.items():
                    arrays[f"{prefix}{key}"] = arr
                stage_meta.append({"meta": t_meta, "array_keys": list(t_arrays.keys())})
            stages_meta.append(stage_meta)

        meta = {
            "task": self.task,
            "n_estimators": self.n_estimators,
            "learning_rate": self.learning_rate,
            "max_depth": self.max_depth,
            "min_samples_leaf": self.min_samples_leaf,
            "max_bins": self.max_bins,
            "seed": self.seed,
            "classes": classes_meta,
            "stages": stages_meta,
        }
        return meta, arrays

    @classmethod
    def from_state(cls, meta: dict[str, Any], arrays: dict[str, np.ndarray]) -> Self:
        obj = cls(
            task=str(meta["task"]),
            n_estimators=int(meta["n_estimators"]),
            learning_rate=float(meta["learning_rate"]),
            max_depth=int(meta["max_depth"]),
            min_samples_leaf=int(meta["min_samples_leaf"]),
            max_bins=int(meta["max_bins"]),
            seed=int(meta["seed"]),
        )
        obj.classes_ = np.array(meta["classes"])
        obj.init_score_ = np.asarray(arrays["init_score"], dtype=np.float64)
        stages: list[list[DecisionTreeModel]] = []
        for s_idx, stage_meta in enumerate(meta["stages"]):
            stage_trees: list[DecisionTreeModel] = []
            for t_idx, item in enumerate(stage_meta):
                prefix = f"s{s_idx}_t{t_idx}__"
                t_arrays = {key: arrays[f"{prefix}{key}"] for key in item["array_keys"]}
                stage_trees.append(DecisionTreeModel.from_state(item["meta"], t_arrays))
            stages.append(stage_trees)
        obj.stages_ = stages
        obj._is_fitted = True
        return obj
