from typing import Any

import pandas as pd

from app.ml.formulas.errors import FormulaError
from app.ml.formulas.functions.math import to_number


def _norm_key(val: Any) -> Any:
    if isinstance(val, bool):
        return ("bool", val)
    if isinstance(val, int | float) and not isinstance(val, bool):
        return ("num", float(val))
    return ("str", str(val).strip())


def build_lookup_index(df: pd.DataFrame, col_idx: int) -> dict[Any, int]:
    """Build first-occurrence dictionary index for O(1) exact lookups."""
    col_vals = df.iloc[:, col_idx].tolist()
    index: dict[Any, int] = {}
    for row_i, val in enumerate(col_vals):
        key = _norm_key(val)
        if key not in index:
            index[key] = row_i
    return index


def fn_vlookup(
    args: list[Any], pos: int, *, index_cache: dict[tuple[int, int], Any] | None = None
) -> Any:
    if len(args) not in {3, 4}:
        raise FormulaError("#VALUE!", "VLOOKUP requires 3 or 4 arguments.", pos)
    key = _norm_key(args[0])
    table = args[1]
    if not isinstance(table, pd.DataFrame):
        raise FormulaError("#REF!", "VLOOKUP table must be a valid lookup table.", pos)
    col_idx = int(to_number(args[2], pos)) - 1
    if col_idx < 0 or col_idx >= table.shape[1]:
        raise FormulaError("#REF!", f"Column index {col_idx + 1} out of range.", pos)
    if len(args) == 4 and bool(args[3]):
        raise FormulaError("#VALUE!", "Only exact match (FALSE/0) is supported in Phase 1.", pos)

    idx_key = (id(table), -1)
    col_key = (id(table), col_idx)
    if index_cache is not None:
        if idx_key not in index_cache:
            index_cache[idx_key] = build_lookup_index(table, 0)
        if col_key not in index_cache:
            index_cache[col_key] = table.iloc[:, col_idx].tolist()
        mapping = index_cache[idx_key]
        col_values = index_cache[col_key]
    else:
        mapping = build_lookup_index(table, 0)
        col_values = table.iloc[:, col_idx].tolist()

    row_i = mapping.get(key)
    if row_i is None:
        raise FormulaError("#N/A", f"Lookup value '{args[0]}' not found.", pos)
    return col_values[row_i]


def fn_hlookup(args: list[Any], pos: int) -> Any:
    if len(args) not in {3, 4}:
        raise FormulaError("#VALUE!", "HLOOKUP requires 3 or 4 arguments.", pos)
    key = _norm_key(args[0])
    table = args[1]
    if not isinstance(table, pd.DataFrame):
        raise FormulaError("#REF!", "HLOOKUP table must be a valid lookup table.", pos)
    row_idx = int(to_number(args[2], pos)) - 1
    if row_idx < 0 or row_idx >= table.shape[0]:
        raise FormulaError("#REF!", f"Row index {row_idx + 1} out of range.", pos)
    if len(args) == 4 and bool(args[3]):
        raise FormulaError("#VALUE!", "Only exact match (FALSE/0) is supported in Phase 1.", pos)
    headers = [_norm_key(c) for c in table.columns]
    if key not in headers:
        raise FormulaError("#N/A", f"Lookup header '{args[0]}' not found.", pos)
    col_idx = headers.index(key)
    return table.iat[row_idx, col_idx]


def fn_xlookup(
    args: list[Any], pos: int, *, index_cache: dict[tuple[int, int], Any] | None = None
) -> Any:
    if len(args) < 3 or len(args) > 4:
        raise FormulaError("#VALUE!", "XLOOKUP requires 3 or 4 arguments.", pos)
    key = _norm_key(args[0])
    lookup_arr = args[1]
    return_arr = args[2]
    if isinstance(lookup_arr, pd.Series) and isinstance(return_arr, pd.Series):
        if len(lookup_arr) != len(return_arr):
            raise FormulaError("#VALUE!", "XLOOKUP arrays must have equal length.", pos)
        idx_key = (id(lookup_arr), -1)
        ret_key = (id(return_arr), -2)
        if index_cache is not None and idx_key in index_cache:
            mapping = index_cache[idx_key]
        else:
            mapping = {}
            for idx, v in enumerate(lookup_arr.tolist()):
                nk = _norm_key(v)
                if nk not in mapping:
                    mapping[nk] = idx
            if index_cache is not None:
                index_cache[idx_key] = mapping
        if index_cache is not None:
            if ret_key not in index_cache:
                index_cache[ret_key] = return_arr.tolist()
            ret_values = index_cache[ret_key]
        else:
            ret_values = return_arr.tolist()
        if key in mapping:
            return ret_values[mapping[key]]
    else:
        l_list = lookup_arr.tolist() if hasattr(lookup_arr, "tolist") else list(lookup_arr)
        r_list = return_arr.tolist() if hasattr(return_arr, "tolist") else list(return_arr)
        if len(l_list) != len(r_list):
            raise FormulaError("#VALUE!", "XLOOKUP arrays must have equal length.", pos)
        for lv, rv in zip(l_list, r_list, strict=True):
            if _norm_key(lv) == key:
                return rv
    if len(args) == 4:
        return args[3]
    raise FormulaError("#N/A", f"Lookup value '{args[0]}' not found.", pos)


def fn_index(args: list[Any], pos: int) -> Any:
    if len(args) not in {2, 3}:
        raise FormulaError("#VALUE!", "INDEX requires 2 or 3 arguments.", pos)
    target = args[0]
    row_num = int(to_number(args[1], pos))
    if row_num < 1:
        raise FormulaError("#REF!", "INDEX row number must be >= 1.", pos)
    if isinstance(target, pd.DataFrame):
        col_num = int(to_number(args[2], pos)) if len(args) == 3 else 1
        if row_num > target.shape[0] or col_num < 1 or col_num > target.shape[1]:
            raise FormulaError("#REF!", "INDEX out of bounds.", pos)
        return target.iat[row_num - 1, col_num - 1]
    seq = target.tolist() if hasattr(target, "tolist") else list(target)
    if row_num > len(seq):
        raise FormulaError("#REF!", "INDEX out of bounds.", pos)
    return seq[row_num - 1]


def fn_match(args: list[Any], pos: int) -> int:
    if len(args) not in {2, 3}:
        raise FormulaError("#VALUE!", "MATCH requires 2 or 3 arguments.", pos)
    if len(args) == 3 and int(to_number(args[2], pos)) != 0:
        raise FormulaError("#VALUE!", "Only exact match (0) is supported in Phase 1.", pos)
    key = _norm_key(args[0])
    arr = args[1]
    seq = arr.tolist() if hasattr(arr, "tolist") else list(arr)
    for idx, item in enumerate(seq):
        if _norm_key(item) == key:
            return idx + 1
    raise FormulaError("#N/A", f"Value '{args[0]}' not found in MATCH.", pos)


LOOKUP_FUNCTIONS = {
    "VLOOKUP": fn_vlookup,
    "HLOOKUP": fn_hlookup,
    "XLOOKUP": fn_xlookup,
    "INDEX": fn_index,
    "MATCH": fn_match,
}
