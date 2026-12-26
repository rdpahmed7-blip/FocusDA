from typing import Any, Self

import numpy as np


class DecisionTreeModel:
    """Histogram-binned CART decision tree for regression (variance) and classification (Gini)."""

    def __init__(
        self,
        task: str = "regression",
        max_depth: int = 8,
        min_samples_leaf: int = 5,
        max_bins: int = 256,
        max_features: int | None = None,
        seed: int = 42,
    ) -> None:
        if task not in {"regression", "classification"}:
            raise ValueError(f"Unsupported task: {task}")
        self.task = task
        self.max_depth = int(max_depth)
        self.min_samples_leaf = int(min_samples_leaf)
        self.max_bins = int(max_bins)
        self.max_features = max_features
        self.seed = int(seed)

        self.classes_: np.ndarray = np.empty(0)
        self.feature_: np.ndarray = np.empty(0, dtype=np.int32)
        self.threshold_: np.ndarray = np.empty(0, dtype=np.float64)
        self.left_: np.ndarray = np.empty(0, dtype=np.int32)
        self.right_: np.ndarray = np.empty(0, dtype=np.int32)
        self.value_: np.ndarray = np.empty(0, dtype=np.float64)
        self._is_fitted: bool = False

    def fit(self, X: np.ndarray, y: np.ndarray) -> Self:
        X_arr = np.asarray(X, dtype=np.float64)
        y_raw = np.asarray(y).ravel()
        if X_arr.ndim != 2 or X_arr.shape[0] == 0:
            raise ValueError("DecisionTreeModel requires a non-empty 2D feature array.")
        if len(y_raw) != X_arr.shape[0]:
            raise ValueError("X and y must have the same number of rows.")

        n, d = X_arr.shape
        if self.task == "classification":
            classes, y_target = np.unique(y_raw, return_inverse=True)
            self.classes_ = classes
            n_classes = len(classes)
        else:
            y_target = y_raw.astype(np.float64, copy=False)
            self.classes_ = np.empty(0)
            n_classes = 1

        # Pre-bin all features once using quantile thresholds (up to max_bins per feature).
        thresholds_list: list[np.ndarray] = []
        X_bin = np.empty((n, d), dtype=np.int32)
        q_probs = np.linspace(0.0, 1.0, self.max_bins + 1)[1:-1]
        for j in range(d):
            col = X_arr[:, j]
            edges = np.unique(np.quantile(col, q_probs))
            thresholds_list.append(edges)
            X_bin[:, j] = np.searchsorted(edges, col, side="right")

        rng = np.random.default_rng(self.seed)
        features_buf: list[int] = []
        thresholds_buf: list[float] = []
        left_buf: list[int] = []
        right_buf: list[int] = []
        values_buf: list[np.ndarray] = []

        def make_leaf(y_sub: np.ndarray) -> int:
            node_id = len(features_buf)
            features_buf.append(-1)
            thresholds_buf.append(0.0)
            left_buf.append(-1)
            right_buf.append(-1)
            if self.task == "classification":
                counts = np.bincount(y_sub, minlength=n_classes).astype(np.float64)
                values_buf.append(counts / max(1.0, float(counts.sum())))
            else:
                values_buf.append(np.array([float(np.mean(y_sub))], dtype=np.float64))
            return node_id

        def build(indices: np.ndarray, depth: int) -> int:
            y_sub = y_target[indices]
            n_sub = len(indices)

            if depth >= self.max_depth or n_sub < 2 * self.min_samples_leaf:
                return make_leaf(y_sub)

            if self.task == "classification":
                if np.all(y_sub == y_sub[0]):
                    return make_leaf(y_sub)
            elif float(np.var(y_sub)) <= 1e-12:
                return make_leaf(y_sub)

            feat_candidates = (
                np.arange(d)
                if self.max_features is None or self.max_features >= d
                else rng.choice(d, size=self.max_features, replace=False)
            )

            best_gain = -1.0
            best_feat = -1
            best_bin = -1

            if self.task == "regression":
                total_sum = float(y_sub.sum())
                parent_score = (total_sum * total_sum) / n_sub
                for j in feat_candidates:
                    edges = thresholds_list[j]
                    n_bins = len(edges) + 1
                    if n_bins <= 1:
                        continue
                    col_bins = X_bin[indices, j]
                    counts = np.bincount(col_bins, minlength=n_bins)
                    sums = np.bincount(col_bins, weights=y_sub, minlength=n_bins)
                    n_l = np.cumsum(counts[:-1])
                    n_r = n_sub - n_l
                    valid = (n_l >= self.min_samples_leaf) & (n_r >= self.min_samples_leaf)
                    if not valid.any():
                        continue
                    s_l = np.cumsum(sums[:-1])
                    s_r = total_sum - s_l
                    gains = np.full(n_bins - 1, -1.0, dtype=np.float64)
                    gains[valid] = (
                        (s_l[valid] ** 2) / n_l[valid]
                        + (s_r[valid] ** 2) / n_r[valid]
                        - parent_score
                    )
                    idx = int(np.argmax(gains))
                    if gains[idx] > best_gain and gains[idx] > 1e-12:
                        best_gain = float(gains[idx])
                        best_feat = int(j)
                        best_bin = idx
            else:
                parent_counts = np.bincount(y_sub, minlength=n_classes).astype(np.float64)
                parent_score = float(np.sum(parent_counts * parent_counts)) / n_sub
                for j in feat_candidates:
                    edges = thresholds_list[j]
                    n_bins = len(edges) + 1
                    if n_bins <= 1:
                        continue
                    col_bins = X_bin[indices, j]
                    hist = np.bincount(
                        col_bins * n_classes + y_sub, minlength=n_bins * n_classes
                    ).reshape(n_bins, n_classes)
                    c_l = np.cumsum(hist[:-1], axis=0)
                    c_r = parent_counts - c_l
                    n_l = c_l.sum(axis=1)
                    n_r = n_sub - n_l
                    valid = (n_l >= self.min_samples_leaf) & (n_r >= self.min_samples_leaf)
                    if not valid.any():
                        continue
                    gains = np.full(n_bins - 1, -1.0, dtype=np.float64)
                    score_l = np.sum(c_l[valid] ** 2, axis=1) / n_l[valid]
                    score_r = np.sum(c_r[valid] ** 2, axis=1) / n_r[valid]
                    gains[valid] = score_l + score_r - parent_score
                    idx = int(np.argmax(gains))
                    if gains[idx] > best_gain and gains[idx] > 1e-12:
                        best_gain = float(gains[idx])
                        best_feat = int(j)
                        best_bin = idx

            if best_feat == -1:
                return make_leaf(y_sub)

            thresh = float(thresholds_list[best_feat][best_bin])
            left_mask = X_bin[indices, best_feat] <= best_bin
            node_id = len(features_buf)
            features_buf.append(best_feat)
            thresholds_buf.append(thresh)
            left_buf.append(-1)
            right_buf.append(-1)
            values_buf.append(np.zeros(n_classes, dtype=np.float64))

            left_buf[node_id] = build(indices[left_mask], depth + 1)
            right_buf[node_id] = build(indices[~left_mask], depth + 1)
            return node_id

        build(np.arange(n, dtype=np.intp), 0)

        self.feature_ = np.array(features_buf, dtype=np.int32)
        self.threshold_ = np.array(thresholds_buf, dtype=np.float64)
        self.left_ = np.array(left_buf, dtype=np.int32)
        self.right_ = np.array(right_buf, dtype=np.int32)
        self.value_ = np.vstack(values_buf).astype(np.float64, copy=False)
        self._is_fitted = True
        return self

    def _traverse_nodes(self, X_arr: np.ndarray) -> np.ndarray:
        n = len(X_arr)
        node_idx = np.zeros(n, dtype=np.int32)
        while True:
            feat = self.feature_[node_idx]
            active = feat >= 0
            if not active.any():
                break
            act_nodes = node_idx[active]
            act_feats = feat[active]
            go_left = X_arr[active, act_feats] <= self.threshold_[act_nodes]
            node_idx[active] = np.where(go_left, self.left_[act_nodes], self.right_[act_nodes])
        return node_idx

    def predict_proba(self, X: np.ndarray) -> np.ndarray:
        if not self._is_fitted:
            raise RuntimeError("DecisionTreeModel must be fitted before calling predict.")
        if self.task != "classification":
            raise AttributeError("predict_proba is only available for classification trees.")
        X_arr = np.asarray(X, dtype=np.float64)
        node_idx = self._traverse_nodes(X_arr)
        return self.value_[node_idx]

    def predict(self, X: np.ndarray) -> np.ndarray:
        if not self._is_fitted:
            raise RuntimeError("DecisionTreeModel must be fitted before calling predict.")
        X_arr = np.asarray(X, dtype=np.float64)
        node_idx = self._traverse_nodes(X_arr)
        if self.task == "classification":
            return self.classes_[np.argmax(self.value_[node_idx], axis=1)]
        return self.value_[node_idx, 0]

    def to_state(self) -> tuple[dict[str, Any], dict[str, np.ndarray]]:
        if not self._is_fitted:
            raise RuntimeError("Cannot serialize an unfitted DecisionTreeModel.")
        classes_meta = [c.item() if isinstance(c, np.generic) else c for c in self.classes_]
        meta = {
            "task": self.task,
            "max_depth": self.max_depth,
            "min_samples_leaf": self.min_samples_leaf,
            "max_bins": self.max_bins,
            "max_features": self.max_features,
            "seed": self.seed,
            "classes": classes_meta,
        }
        arrays = {
            "feature": self.feature_,
            "threshold": self.threshold_,
            "left": self.left_,
            "right": self.right_,
            "value": self.value_,
        }
        return meta, arrays

    @classmethod
    def from_state(cls, meta: dict[str, Any], arrays: dict[str, np.ndarray]) -> Self:
        obj = cls(
            task=str(meta["task"]),
            max_depth=int(meta["max_depth"]),
            min_samples_leaf=int(meta["min_samples_leaf"]),
            max_bins=int(meta["max_bins"]),
            max_features=meta["max_features"],
            seed=int(meta["seed"]),
        )
        obj.classes_ = np.array(meta["classes"])
        obj.feature_ = np.asarray(arrays["feature"], dtype=np.int32)
        obj.threshold_ = np.asarray(arrays["threshold"], dtype=np.float64)
        obj.left_ = np.asarray(arrays["left"], dtype=np.int32)
        obj.right_ = np.asarray(arrays["right"], dtype=np.int32)
        obj.value_ = np.asarray(arrays["value"], dtype=np.float64)
        obj._is_fitted = True
        return obj
