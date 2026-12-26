import time
from typing import Any, Self

import numpy as np

from app.ml.models.tree import DecisionTreeModel


class RandomForestModel:
    """Bootstrap random forest of histogram-binned CART trees with time-budget check."""

    def __init__(
        self,
        task: str = "regression",
        n_estimators: int = 100,
        max_depth: int = 8,
        min_samples_leaf: int = 5,
        max_bins: int = 256,
        seed: int = 42,
        time_budget_seconds: float | None = None,
    ) -> None:
        if task not in {"regression", "classification"}:
            raise ValueError(f"Unsupported task: {task}")
        self.task = task
        self.n_estimators = int(n_estimators)
        self.max_depth = int(max_depth)
        self.min_samples_leaf = int(min_samples_leaf)
        self.max_bins = int(max_bins)
        self.seed = int(seed)
        self.time_budget_seconds = time_budget_seconds

        self.trees_: list[DecisionTreeModel] = []
        self.classes_: np.ndarray = np.empty(0)
        self._is_fitted: bool = False

    def fit(self, X: np.ndarray, y: np.ndarray) -> Self:
        X_arr = np.asarray(X, dtype=np.float64)
        y_raw = np.asarray(y).ravel()
        if X_arr.ndim != 2 or X_arr.shape[0] == 0:
            raise ValueError("RandomForestModel requires a non-empty 2D feature array.")
        if len(y_raw) != X_arr.shape[0]:
            raise ValueError("X and y must have the same number of rows.")

        n, d = X_arr.shape
        if self.task == "classification":
            classes, y_target = np.unique(y_raw, return_inverse=True)
            self.classes_ = classes
            max_features = max(1, int(np.sqrt(d)))
        else:
            y_target = y_raw.astype(np.float64, copy=False)
            self.classes_ = np.empty(0)
            max_features = max(1, d // 3)

        rng = np.random.default_rng(self.seed)
        start = time.monotonic()
        self.trees_ = []

        for i in range(self.n_estimators):
            boot_idx = rng.integers(0, n, size=n)
            tree = DecisionTreeModel(
                task=self.task,
                max_depth=self.max_depth,
                min_samples_leaf=self.min_samples_leaf,
                max_bins=self.max_bins,
                max_features=max_features,
                seed=self.seed + i + 1,
            )
            if self.task == "classification":
                # Fit on integer indices, then align class probabilities to forest classes_.
                tree.fit(X_arr[boot_idx], y_target[boot_idx])
            else:
                tree.fit(X_arr[boot_idx], y_target[boot_idx])
            self.trees_.append(tree)

            if self.time_budget_seconds is not None and (
                time.monotonic() - start >= self.time_budget_seconds
            ):
                break

        self._is_fitted = True
        return self

    def predict_proba(self, X: np.ndarray) -> np.ndarray:
        if not self._is_fitted:
            raise RuntimeError("RandomForestModel must be fitted before calling predict.")
        if self.task != "classification":
            raise AttributeError("predict_proba is only available for classification forests.")
        X_arr = np.asarray(X, dtype=np.float64)
        n = len(X_arr)
        n_classes = len(self.classes_)
        accum = np.zeros((n, n_classes), dtype=np.float64)
        for tree in self.trees_:
            probs = tree.predict_proba(X_arr)
            if len(tree.classes_) == n_classes:
                accum += probs
            else:
                # Bootstrap sample may omit a rare class; scatter into full class columns.
                tree_cls_idx = tree.classes_.astype(np.intp)
                accum[:, tree_cls_idx] += probs
        accum /= len(self.trees_)
        return accum

    def predict(self, X: np.ndarray) -> np.ndarray:
        if not self._is_fitted:
            raise RuntimeError("RandomForestModel must be fitted before calling predict.")
        X_arr = np.asarray(X, dtype=np.float64)
        if self.task == "classification":
            return self.classes_[np.argmax(self.predict_proba(X_arr), axis=1)]
        preds = np.mean([tree.predict(X_arr) for tree in self.trees_], axis=0)
        return preds

    def to_state(self) -> tuple[dict[str, Any], dict[str, np.ndarray]]:
        if not self._is_fitted:
            raise RuntimeError("Cannot serialize an unfitted RandomForestModel.")
        classes_meta = [c.item() if isinstance(c, np.generic) else c for c in self.classes_]
        trees_meta: list[dict[str, Any]] = []
        arrays: dict[str, np.ndarray] = {}
        for idx, tree in enumerate(self.trees_):
            t_meta, t_arrays = tree.to_state()
            prefix = f"tree_{idx}__"
            for k, arr in t_arrays.items():
                arrays[f"{prefix}{k}"] = arr
            trees_meta.append({"meta": t_meta, "array_keys": list(t_arrays.keys())})
        meta = {
            "task": self.task,
            "n_estimators": self.n_estimators,
            "max_depth": self.max_depth,
            "min_samples_leaf": self.min_samples_leaf,
            "max_bins": self.max_bins,
            "seed": self.seed,
            "classes": classes_meta,
            "trees": trees_meta,
        }
        return meta, arrays

    @classmethod
    def from_state(cls, meta: dict[str, Any], arrays: dict[str, np.ndarray]) -> Self:
        obj = cls(
            task=str(meta["task"]),
            n_estimators=int(meta["n_estimators"]),
            max_depth=int(meta["max_depth"]),
            min_samples_leaf=int(meta["min_samples_leaf"]),
            max_bins=int(meta["max_bins"]),
            seed=int(meta["seed"]),
        )
        obj.classes_ = np.array(meta["classes"])
        trees: list[DecisionTreeModel] = []
        for idx, item in enumerate(meta["trees"]):
            prefix = f"tree_{idx}__"
            t_arrays = {k: arrays[f"{prefix}{k}"] for k in item["array_keys"]}
            trees.append(DecisionTreeModel.from_state(item["meta"], t_arrays))
        obj.trees_ = trees
        obj._is_fitted = True
        return obj
