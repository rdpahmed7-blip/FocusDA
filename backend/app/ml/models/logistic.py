from typing import Any, Self

import numpy as np


def _to_json_classes(classes: np.ndarray) -> list[Any]:
    return [c.item() if isinstance(c, np.generic) else c for c in classes]


class LogisticRegressionModel:
    """Multiclass softmax logistic regression trained with L2-penalized batch GD."""

    def __init__(
        self,
        l2: float = 1e-4,
        lr: float = 0.5,
        max_iter: int = 500,
        tol: float = 1e-6,
    ) -> None:
        self.l2 = float(l2)
        self.lr = float(lr)
        self.max_iter = int(max_iter)
        self.tol = float(tol)
        self.classes_: np.ndarray = np.empty(0)
        self.weights_: np.ndarray = np.empty(0, dtype=np.float64)
        self.bias_: np.ndarray = np.empty(0, dtype=np.float64)
        self._is_fitted: bool = False

    def fit(self, X: np.ndarray, y: np.ndarray) -> Self:
        X_arr = np.asarray(X, dtype=np.float64)
        y_arr = np.asarray(y).ravel()
        if X_arr.ndim != 2 or X_arr.shape[0] == 0:
            raise ValueError("LogisticRegressionModel requires a non-empty 2D feature array.")
        if len(y_arr) != X_arr.shape[0]:
            raise ValueError("X and y must have the same number of rows.")

        classes, y_idx = np.unique(y_arr, return_inverse=True)
        n, d = X_arr.shape
        k = len(classes)
        self.classes_ = classes

        W = np.zeros((d, k), dtype=np.float64)
        b = np.zeros(k, dtype=np.float64)
        if k == 1:
            self.weights_ = W
            self.bias_ = b
            self._is_fitted = True
            return self

        Y_oh = np.eye(k, dtype=np.float64)[y_idx]
        inv_n = 1.0 / n
        Xt = np.ascontiguousarray(X_arr.T)
        logits = np.empty((n, k), dtype=np.float64)

        for _ in range(self.max_iter):
            np.matmul(X_arr, W, out=logits)
            logits += b
            logits -= logits.max(axis=1, keepdims=True)
            np.exp(logits, out=logits)
            logits /= logits.sum(axis=1, keepdims=True)
            logits -= Y_oh
            logits *= inv_n

            grad_W = Xt @ logits
            grad_W += self.l2 * W
            grad_b = logits.sum(axis=0)

            W -= self.lr * grad_W
            b -= self.lr * grad_b

            if np.max(np.abs(grad_W)) < self.tol and np.max(np.abs(grad_b)) < self.tol:
                break

        self.weights_ = W
        self.bias_ = b
        self._is_fitted = True
        return self

    def predict_proba(self, X: np.ndarray) -> np.ndarray:
        if not self._is_fitted:
            raise RuntimeError("LogisticRegressionModel must be fitted before calling predict.")
        X_arr = np.asarray(X, dtype=np.float64)
        if len(self.classes_) == 1:
            return np.ones((len(X_arr), 1), dtype=np.float64)
        logits = X_arr @ self.weights_ + self.bias_
        logits -= logits.max(axis=1, keepdims=True)
        exp_l = np.exp(logits)
        return exp_l / exp_l.sum(axis=1, keepdims=True)

    def predict(self, X: np.ndarray) -> np.ndarray:
        probs = self.predict_proba(X)
        return self.classes_[np.argmax(probs, axis=1)]

    def to_state(self) -> tuple[dict[str, Any], dict[str, np.ndarray]]:
        if not self._is_fitted:
            raise RuntimeError("Cannot serialize an unfitted LogisticRegressionModel.")
        return (
            {
                "l2": self.l2,
                "lr": self.lr,
                "max_iter": self.max_iter,
                "tol": self.tol,
                "classes": _to_json_classes(self.classes_),
            },
            {
                "weights": self.weights_.astype(np.float64, copy=False),
                "bias": self.bias_.astype(np.float64, copy=False),
            },
        )

    @classmethod
    def from_state(cls, meta: dict[str, Any], arrays: dict[str, np.ndarray]) -> Self:
        obj = cls(
            l2=float(meta["l2"]),
            lr=float(meta["lr"]),
            max_iter=int(meta["max_iter"]),
            tol=float(meta["tol"]),
        )
        obj.classes_ = np.array(meta["classes"])
        obj.weights_ = np.asarray(arrays["weights"], dtype=np.float64)
        obj.bias_ = np.asarray(arrays["bias"], dtype=np.float64)
        obj._is_fitted = True
        return obj
