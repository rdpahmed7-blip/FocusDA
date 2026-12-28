from typing import Any, Self

import numpy as np


class KNNModel:
    """K-Nearest Neighbors using chunked Euclidean distance to stay within memory limits."""

    def __init__(self, task: str = "regression", k: int = 5, chunk_size: int = 32) -> None:
        if task not in {"regression", "classification"}:
            raise ValueError(f"Unsupported task: {task}")
        self.task = task
        self.k = int(k)
        self.chunk_size = int(chunk_size)

        self.X_train_: np.ndarray = np.empty((0, 0), dtype=np.float64)
        self.y_train_: np.ndarray = np.empty(0, dtype=np.float64)
        self.classes_: np.ndarray = np.empty(0)
        self._train_norms: np.ndarray = np.empty(0, dtype=np.float64)
        self._is_fitted: bool = False

    def fit(self, X: np.ndarray, y: np.ndarray) -> Self:
        X_arr = np.asarray(X, dtype=np.float64)
        y_raw = np.asarray(y).ravel()
        if X_arr.ndim != 2 or X_arr.shape[0] == 0:
            raise ValueError("KNNModel requires a non-empty 2D feature array.")
        if len(y_raw) != X_arr.shape[0]:
            raise ValueError("X and y must have the same number of rows.")

        self.X_train_ = np.ascontiguousarray(X_arr)
        self._train_norms = np.sum(self.X_train_ * self.X_train_, axis=1)
        if self.task == "classification":
            classes, y_idx = np.unique(y_raw, return_inverse=True)
            self.classes_ = classes
            self.y_train_ = y_idx.astype(np.int64)
        else:
            self.classes_ = np.empty(0)
            self.y_train_ = y_raw.astype(np.float64, copy=True)

        self._is_fitted = True
        return self

    def predict(self, X: np.ndarray) -> np.ndarray:
        if not self._is_fitted:
            raise RuntimeError("KNNModel must be fitted before calling predict.")
        X_arr = np.asarray(X, dtype=np.float64)
        m = len(X_arr)
        k_eff = min(self.k, len(self.X_train_))
        Xt = self.X_train_.T

        if self.task == "classification":
            out_idx = np.empty(m, dtype=np.int64)
            n_classes = len(self.classes_)
            for start in range(0, m, self.chunk_size):
                end = min(start + self.chunk_size, m)
                q_blk = X_arr[start:end]
                q_norm = np.sum(q_blk * q_blk, axis=1, keepdims=True)
                dists = q_norm + self._train_norms[None, :] - 2.0 * (q_blk @ Xt)
                nn_idx = np.argpartition(dists, k_eff - 1, axis=1)[:, :k_eff]
                nn_labels = self.y_train_[nn_idx]
                for row_i in range(end - start):
                    counts = np.bincount(nn_labels[row_i], minlength=n_classes)
                    out_idx[start + row_i] = int(np.argmax(counts))
            return self.classes_[out_idx]

        out = np.empty(m, dtype=np.float64)
        for start in range(0, m, self.chunk_size):
            end = min(start + self.chunk_size, m)
            q_blk = X_arr[start:end]
            q_norm = np.sum(q_blk * q_blk, axis=1, keepdims=True)
            dists = q_norm + self._train_norms[None, :] - 2.0 * (q_blk @ Xt)
            nn_idx = np.argpartition(dists, k_eff - 1, axis=1)[:, :k_eff]
            out[start:end] = np.mean(self.y_train_[nn_idx], axis=1)
        return out

    def to_state(self) -> tuple[dict[str, Any], dict[str, np.ndarray]]:
        if not self._is_fitted:
            raise RuntimeError("Cannot serialize an unfitted KNNModel.")
        classes_meta = [c.item() if isinstance(c, np.generic) else c for c in self.classes_]
        meta = {
            "task": self.task,
            "k": self.k,
            "chunk_size": self.chunk_size,
            "classes": classes_meta,
        }
        arrays = {
            "X_train": self.X_train_,
            "y_train": self.y_train_,
        }
        return meta, arrays

    @classmethod
    def from_state(cls, meta: dict[str, Any], arrays: dict[str, np.ndarray]) -> Self:
        obj = cls(
            task=str(meta["task"]),
            k=int(meta["k"]),
            chunk_size=int(meta["chunk_size"]),
        )
        obj.classes_ = np.array(meta["classes"])
        obj.X_train_ = np.ascontiguousarray(arrays["X_train"], dtype=np.float64)
        obj._train_norms = np.sum(obj.X_train_ * obj.X_train_, axis=1)
        y_dtype = np.int64 if obj.task == "classification" else np.float64
        obj.y_train_ = np.asarray(arrays["y_train"], dtype=y_dtype)
        obj._is_fitted = True
        return obj
