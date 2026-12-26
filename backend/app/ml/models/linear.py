from typing import Any, Self

import numpy as np


class LinearRegressionModel:
    """Ordinary least squares with a small ridge penalty on coefficients."""

    def __init__(self, ridge_alpha: float = 1e-6) -> None:
        self.ridge_alpha = float(ridge_alpha)
        self.coef_: np.ndarray = np.empty(0, dtype=np.float64)
        self.intercept_: float = 0.0
        self._is_fitted: bool = False

    def fit(self, X: np.ndarray, y: np.ndarray) -> Self:
        X_arr = np.asarray(X, dtype=np.float64)
        y_arr = np.asarray(y, dtype=np.float64).ravel()
        if X_arr.ndim != 2 or X_arr.shape[0] == 0:
            raise ValueError("LinearRegressionModel requires a non-empty 2D feature array.")
        if len(y_arr) != X_arr.shape[0]:
            raise ValueError("X and y must have the same number of rows.")

        n, d = X_arr.shape
        Xa = np.column_stack([X_arr, np.ones(n, dtype=np.float64)])
        gram = Xa.T @ Xa
        if self.ridge_alpha > 0.0:
            idx = np.arange(d)
            gram[idx, idx] += self.ridge_alpha
        rhs = Xa.T @ y_arr
        try:
            theta = np.linalg.solve(gram, rhs)
        except np.linalg.LinAlgError:
            theta, _, _, _ = np.linalg.lstsq(Xa, y_arr, rcond=None)

        self.coef_ = theta[:-1].astype(np.float64, copy=False)
        self.intercept_ = float(theta[-1])
        self._is_fitted = True
        return self

    def predict(self, X: np.ndarray) -> np.ndarray:
        if not self._is_fitted:
            raise RuntimeError("LinearRegressionModel must be fitted before calling predict.")
        X_arr = np.asarray(X, dtype=np.float64)
        return X_arr @ self.coef_ + self.intercept_

    def to_state(self) -> tuple[dict[str, Any], dict[str, np.ndarray]]:
        if not self._is_fitted:
            raise RuntimeError("Cannot serialize an unfitted LinearRegressionModel.")
        return (
            {"ridge_alpha": self.ridge_alpha},
            {
                "coef": self.coef_.astype(np.float64, copy=False),
                "intercept": np.array([self.intercept_], dtype=np.float64),
            },
        )

    @classmethod
    def from_state(cls, meta: dict[str, Any], arrays: dict[str, np.ndarray]) -> Self:
        obj = cls(ridge_alpha=float(meta["ridge_alpha"]))
        obj.coef_ = np.asarray(arrays["coef"], dtype=np.float64)
        obj.intercept_ = float(arrays["intercept"][0])
        obj._is_fitted = True
        return obj
