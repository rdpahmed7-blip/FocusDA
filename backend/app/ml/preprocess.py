from typing import Any, Self

import numpy as np
import pandas as pd


class UnknownCategoryError(ValueError):
    """Raised when transform sees a category not present during fit."""


def normalize_category(value: Any) -> str:
    """Normalize booleans, numbers, and strings consistently at fit and predict."""
    if isinstance(value, bool | np.bool_):
        return "True" if bool(value) else "False"
    if isinstance(value, int | np.integer):
        return str(int(value))
    if isinstance(value, float | np.floating):
        if float(value).is_integer():
            return str(int(value))
        return str(float(value))
    return str(value).strip()


def _validate_2d_array(arr: np.ndarray, name: str) -> np.ndarray:
    if arr.ndim != 2:
        raise ValueError(f"{name} expects a 2D array, got {arr.ndim}D.")
    return arr


class Imputer:
    """Imputes numeric columns with median and categorical columns with mode."""

    def __init__(
        self,
        numeric_cols: list[str] | None = None,
        categorical_cols: list[str] | None = None,
    ) -> None:
        self.numeric_cols = list(numeric_cols) if numeric_cols is not None else None
        self.categorical_cols = list(categorical_cols) if categorical_cols is not None else None
        self.numeric_cols_: list[str] = []
        self.categorical_cols_: list[str] = []
        self.medians_: np.ndarray = np.empty(0, dtype=np.float64)
        self.modes_: list[str] = []
        self._input_mode: str = "dataframe"
        self._is_fitted: bool = False

    def fit(self, X: pd.DataFrame | np.ndarray, y: Any = None) -> Self:
        if isinstance(X, pd.DataFrame):
            self._input_mode = "dataframe"
            if self.numeric_cols is None and self.categorical_cols is None:
                self.numeric_cols_ = [
                    str(c)
                    for c in X.columns
                    if pd.api.types.is_numeric_dtype(X[c]) and not pd.api.types.is_bool_dtype(X[c])
                ]
                self.categorical_cols_ = [
                    str(c) for c in X.columns if str(c) not in self.numeric_cols_
                ]
            else:
                self.numeric_cols_ = list(self.numeric_cols or [])
                self.categorical_cols_ = list(self.categorical_cols or [])

            if self.numeric_cols_:
                num_arr = X[self.numeric_cols_].to_numpy(dtype=np.float64, copy=False)
                medians = np.nanmedian(num_arr, axis=0)
                self.medians_ = np.where(np.isnan(medians), 0.0, medians)
            else:
                self.medians_ = np.empty(0, dtype=np.float64)

            modes: list[str] = []
            for col in self.categorical_cols_:
                modes.append(self._fit_mode(X[col]))
            self.modes_ = modes
        else:
            arr = _validate_2d_array(np.asarray(X), "Imputer")
            self._input_mode = "ndarray"
            n_cols = arr.shape[1]
            if np.issubdtype(arr.dtype, np.number) and not np.issubdtype(arr.dtype, np.bool_):
                self.numeric_cols_ = [f"col_{i}" for i in range(n_cols)]
                self.categorical_cols_ = []
                num_arr = arr.astype(np.float64, copy=False)
                medians = np.nanmedian(num_arr, axis=0)
                self.medians_ = np.where(np.isnan(medians), 0.0, medians)
                self.modes_ = []
            else:
                self.numeric_cols_ = []
                self.categorical_cols_ = [f"col_{i}" for i in range(n_cols)]
                self.medians_ = np.empty(0, dtype=np.float64)
                self.modes_ = [self._fit_mode(pd.Series(arr[:, j])) for j in range(n_cols)]

        self._is_fitted = True
        return self

    @staticmethod
    def _fit_mode(series: pd.Series) -> str:
        codes, uniques = pd.factorize(series, use_na_sentinel=True)
        valid = codes >= 0
        if not valid.any():
            return ""
        counts = np.bincount(codes[valid], minlength=len(uniques))
        agg: dict[str, int] = {}
        for u, c in zip(uniques, counts, strict=True):
            key = normalize_category(u)
            agg[key] = agg.get(key, 0) + int(c)
        return min(agg.items(), key=lambda kv: (-kv[1], kv[0]))[0]

    def transform(self, X: pd.DataFrame | np.ndarray) -> pd.DataFrame | np.ndarray:
        if not self._is_fitted:
            raise RuntimeError("Imputer must be fitted before calling transform.")

        if isinstance(X, pd.DataFrame):
            out = X.copy()
            if self.numeric_cols_:
                num_arr = out[self.numeric_cols_].to_numpy(dtype=np.float64, copy=True)
                nan_rows, nan_cols = np.where(np.isnan(num_arr))
                if len(nan_rows):
                    num_arr[nan_rows, nan_cols] = self.medians_[nan_cols]
                for idx, col in enumerate(self.numeric_cols_):
                    out[col] = num_arr[:, idx]

            for idx, col in enumerate(self.categorical_cols_):
                out[col] = self._transform_cat_series(out[col], self.modes_[idx])
            return out

        arr = _validate_2d_array(np.asarray(X), "Imputer")
        if self.numeric_cols_:
            num_arr = arr.astype(np.float64, copy=True)
            nan_rows, nan_cols = np.where(np.isnan(num_arr))
            if len(nan_rows):
                num_arr[nan_rows, nan_cols] = self.medians_[nan_cols]
            return num_arr

        cat_out = np.empty(arr.shape, dtype=object)
        for j in range(arr.shape[1]):
            cat_out[:, j] = self._transform_cat_series(pd.Series(arr[:, j]), self.modes_[j])
        return cat_out

    @staticmethod
    def _transform_cat_series(series: pd.Series, mode: str) -> np.ndarray:
        codes, uniques = pd.factorize(series, use_na_sentinel=True)
        valid = codes >= 0
        norm_uniques = [normalize_category(u) for u in uniques]
        lookup = np.array(norm_uniques + [mode], dtype=object)
        mapped_codes = np.where(valid, codes, len(norm_uniques))
        return lookup[mapped_codes]

    def fit_transform(
        self, X: pd.DataFrame | np.ndarray, y: Any = None
    ) -> pd.DataFrame | np.ndarray:
        return self.fit(X, y).transform(X)

    def to_state(self) -> tuple[dict[str, Any], dict[str, np.ndarray]]:
        if not self._is_fitted:
            raise RuntimeError("Cannot serialize an unfitted Imputer.")
        meta = {
            "numeric_cols": self.numeric_cols_,
            "categorical_cols": self.categorical_cols_,
            "modes": self.modes_,
            "input_mode": self._input_mode,
        }
        arrays = {"medians": self.medians_.astype(np.float64, copy=False)}
        return meta, arrays

    @classmethod
    def from_state(cls, meta: dict[str, Any], arrays: dict[str, np.ndarray]) -> Self:
        obj = cls(
            numeric_cols=list(meta["numeric_cols"]),
            categorical_cols=list(meta["categorical_cols"]),
        )
        obj.numeric_cols_ = list(meta["numeric_cols"])
        obj.categorical_cols_ = list(meta["categorical_cols"])
        obj.modes_ = [str(m) for m in meta["modes"]]
        obj.medians_ = np.asarray(arrays["medians"], dtype=np.float64)
        obj._input_mode = str(meta.get("input_mode", "dataframe"))
        obj._is_fitted = True
        return obj


class Encoder:
    """One-hot encoder with consistent boolean/text normalization and strict unknown handling."""

    def __init__(
        self,
        categorical_cols: list[str] | None = None,
        known_categories: dict[str, set[str]] | None = None,
    ) -> None:
        self.categorical_cols = list(categorical_cols) if categorical_cols is not None else None
        self.known_categories = known_categories or {}
        self.categorical_cols_: list[str] = []
        self.passthrough_cols_: list[str] = []
        self.categories_: list[list[str]] = []
        self._input_mode: str = "dataframe"
        self._is_fitted: bool = False

    def fit(self, X: pd.DataFrame | np.ndarray, y: Any = None) -> Self:
        if isinstance(X, pd.DataFrame):
            self._input_mode = "dataframe"
            if self.categorical_cols is None:
                self.categorical_cols_ = [
                    str(c)
                    for c in X.columns
                    if pd.api.types.is_bool_dtype(X[c]) or not pd.api.types.is_numeric_dtype(X[c])
                ]
            else:
                self.categorical_cols_ = list(self.categorical_cols)
            cat_set = set(self.categorical_cols_)
            self.passthrough_cols_ = [str(c) for c in X.columns if str(c) not in cat_set]

            categories: list[list[str]] = []
            for col in self.categorical_cols_:
                fitted = self._fit_column(X[col], col)
                categories.append(sorted(self.known_categories.get(col, set()).union(fitted)))
            self.categories_ = categories
        else:
            arr = _validate_2d_array(np.asarray(X), "Encoder")
            self._input_mode = "ndarray"
            self.categorical_cols_ = [f"col_{i}" for i in range(arr.shape[1])]
            self.passthrough_cols_ = []
            self.categories_ = [
                self._fit_column(pd.Series(arr[:, j]), self.categorical_cols_[j])
                for j in range(arr.shape[1])
            ]

        self._is_fitted = True
        return self

    @staticmethod
    def _fit_column(series: pd.Series, col_name: str) -> list[str]:
        codes, uniques = pd.factorize(series, use_na_sentinel=True)
        if (codes < 0).any():
            raise ValueError(
                f"Column '{col_name}' contains missing values. Impute before encoding."
            )
        norm_uniques = {normalize_category(u) for u in uniques}
        return sorted(norm_uniques)

    def transform(self, X: pd.DataFrame | np.ndarray) -> np.ndarray:
        if not self._is_fitted:
            raise RuntimeError("Encoder must be fitted before calling transform.")

        if isinstance(X, pd.DataFrame):
            n = len(X)
            passthrough_block = (
                X[self.passthrough_cols_].to_numpy(dtype=np.float64, copy=False)
                if self.passthrough_cols_
                else None
            )
            cat_series_list = [(col, X[col]) for col in self.categorical_cols_]
        else:
            arr = _validate_2d_array(np.asarray(X), "Encoder")
            if arr.shape[1] != len(self.categorical_cols_):
                raise ValueError(
                    f"Expected {len(self.categorical_cols_)} columns, got {arr.shape[1]}."
                )
            n = arr.shape[0]
            passthrough_block = None
            cat_series_list = [
                (col, pd.Series(arr[:, j])) for j, col in enumerate(self.categorical_cols_)
            ]

        total_cat_cols = sum(len(cats) for cats in self.categories_)
        n_pass = passthrough_block.shape[1] if passthrough_block is not None else 0
        out = np.zeros((n, n_pass + total_cat_cols), dtype=np.float64)
        if passthrough_block is not None:
            out[:, :n_pass] = passthrough_block

        if total_cat_cols == 0 or n == 0:
            return out

        row_idx = np.arange(n)
        offset = n_pass
        for (col_name, series), cats in zip(cat_series_list, self.categories_, strict=True):
            codes, uniques = pd.factorize(series, use_na_sentinel=True)
            if (codes < 0).any():
                raise UnknownCategoryError(
                    f"Column '{col_name}' contains a missing value during transform."
                )
            cat_to_idx = {c: i for i, c in enumerate(cats)}
            remap = np.empty(len(uniques), dtype=np.intp)
            for idx_u, raw_val in enumerate(uniques):
                norm_val = normalize_category(raw_val)
                if norm_val not in cat_to_idx:
                    raise UnknownCategoryError(
                        f"Unknown category '{norm_val}' in column '{col_name}'."
                    )
                remap[idx_u] = cat_to_idx[norm_val]
            mapped = remap[codes]
            out[row_idx, offset + mapped] = 1.0
            offset += len(cats)

        return out

    def fit_transform(self, X: pd.DataFrame | np.ndarray, y: Any = None) -> np.ndarray:
        return self.fit(X, y).transform(X)

    def to_state(self) -> tuple[dict[str, Any], dict[str, np.ndarray]]:
        if not self._is_fitted:
            raise RuntimeError("Cannot serialize an unfitted Encoder.")
        meta = {
            "categorical_cols": self.categorical_cols_,
            "passthrough_cols": self.passthrough_cols_,
            "categories": self.categories_,
            "input_mode": self._input_mode,
        }
        return meta, {}

    @classmethod
    def from_state(cls, meta: dict[str, Any], arrays: dict[str, np.ndarray]) -> Self:
        obj = cls(categorical_cols=list(meta["categorical_cols"]))
        obj.categorical_cols_ = list(meta["categorical_cols"])
        obj.passthrough_cols_ = list(meta["passthrough_cols"])
        obj.categories_ = [[str(v) for v in col_cats] for col_cats in meta["categories"]]
        obj._input_mode = str(meta.get("input_mode", "dataframe"))
        obj._is_fitted = True
        return obj


class Scaler:
    """Standardizes features to zero mean and unit variance; constant columns become 0."""

    def __init__(self) -> None:
        self.mean_: np.ndarray = np.empty(0, dtype=np.float64)
        self.scale_: np.ndarray = np.empty(0, dtype=np.float64)
        self._is_fitted: bool = False

    def fit(self, X: pd.DataFrame | np.ndarray, y: Any = None) -> Self:
        arr = _validate_2d_array(np.asarray(X, dtype=np.float64), "Scaler")
        if arr.shape[0] == 0:
            raise ValueError("Scaler cannot fit on an empty array.")
        mean = arr.mean(axis=0)
        diff = arr - mean
        scale = np.sqrt(np.mean(diff * diff, axis=0))
        # Constant columns produce 0.0 after centering because scale is set to 1.0.
        scale[scale == 0.0] = 1.0
        self.mean_ = mean
        self.scale_ = scale
        self._is_fitted = True
        return self

    def transform(self, X: pd.DataFrame | np.ndarray) -> np.ndarray:
        if not self._is_fitted:
            raise RuntimeError("Scaler must be fitted before calling transform.")
        arr = _validate_2d_array(np.asarray(X, dtype=np.float64), "Scaler")
        if arr.shape[1] != len(self.mean_):
            raise ValueError(f"Expected {len(self.mean_)} features, got {arr.shape[1]}.")
        out = arr - self.mean_
        out /= self.scale_
        return out

    def fit_transform(self, X: pd.DataFrame | np.ndarray, y: Any = None) -> np.ndarray:
        return self.fit(X, y).transform(X)

    def to_state(self) -> tuple[dict[str, Any], dict[str, np.ndarray]]:
        if not self._is_fitted:
            raise RuntimeError("Cannot serialize an unfitted Scaler.")
        return {}, {
            "mean": self.mean_.astype(np.float64, copy=False),
            "scale": self.scale_.astype(np.float64, copy=False),
        }

    @classmethod
    def from_state(cls, meta: dict[str, Any], arrays: dict[str, np.ndarray]) -> Self:
        obj = cls()
        obj.mean_ = np.asarray(arrays["mean"], dtype=np.float64)
        obj.scale_ = np.asarray(arrays["scale"], dtype=np.float64)
        obj._is_fitted = True
        return obj


STEP_REGISTRY: dict[str, type[Any]] = {
    "Imputer": Imputer,
    "Encoder": Encoder,
    "Scaler": Scaler,
}


def register_pipeline_step(name: str, cls: type[Any]) -> None:
    """Register an estimator or transformer class for safe Pipeline deserialization."""
    STEP_REGISTRY[name] = cls


class Pipeline:
    """Chains transformers and an optional final estimator with state serialization."""

    def __init__(self, steps: list[tuple[str, Any]]) -> None:
        if not steps:
            raise ValueError("Pipeline requires at least one step.")
        self.steps = steps

    def fit(self, X: Any, y: Any = None) -> Self:
        current = X
        for _, step in self.steps[:-1]:
            current = step.fit_transform(current, y)
        last_step = self.steps[-1][1]
        if hasattr(last_step, "predict") and not hasattr(last_step, "transform"):
            last_step.fit(current, y)
        else:
            last_step.fit(current, y)
        return self

    def transform(self, X: Any) -> Any:
        current = X
        for _, step in self.steps:
            if hasattr(step, "transform"):
                current = step.transform(current)
        return current

    def fit_transform(self, X: Any, y: Any = None) -> Any:
        current = X
        for _, step in self.steps:
            current = step.fit_transform(current, y)
        return current

    def predict(self, X: Any) -> np.ndarray:
        last_step = self.steps[-1][1]
        if not hasattr(last_step, "predict"):
            raise AttributeError("Final pipeline step does not implement predict.")
        current = X
        for _, step in self.steps[:-1]:
            current = step.transform(current)
        return last_step.predict(current)

    def to_state(self) -> tuple[dict[str, Any], dict[str, np.ndarray]]:
        steps_meta: list[dict[str, Any]] = []
        all_arrays: dict[str, np.ndarray] = {}
        for idx, (name, step) in enumerate(self.steps):
            step_type = type(step).__name__
            if step_type not in STEP_REGISTRY:
                raise ValueError(f"Unregistered pipeline step type: {step_type}")
            step_meta, step_arrays = step.to_state()
            prefix = f"step_{idx}__"
            for key, arr in step_arrays.items():
                if arr.dtype == object:
                    raise ValueError(
                        f"Step '{name}' produced an object array '{key}', "
                        "which is disallowed under allow_pickle=False."
                    )
                all_arrays[f"{prefix}{key}"] = arr
            steps_meta.append(
                {
                    "name": name,
                    "type": step_type,
                    "meta": step_meta,
                    "array_keys": list(step_arrays.keys()),
                }
            )
        return {"steps": steps_meta}, all_arrays

    @classmethod
    def from_state(cls, meta: dict[str, Any], arrays: dict[str, np.ndarray]) -> Self:
        reconstructed: list[tuple[str, Any]] = []
        for idx, item in enumerate(meta["steps"]):
            step_type = item["type"]
            if step_type not in STEP_REGISTRY:
                raise ValueError(f"Unknown pipeline step type: {step_type}")
            prefix = f"step_{idx}__"
            step_arrays = {key: arrays[f"{prefix}{key}"] for key in item["array_keys"]}
            step_cls = STEP_REGISTRY[step_type]
            step_obj = step_cls.from_state(item["meta"], step_arrays)
            reconstructed.append((str(item["name"]), step_obj))
        return cls(reconstructed)
