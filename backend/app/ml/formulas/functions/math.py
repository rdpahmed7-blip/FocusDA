from typing import Any

import numpy as np
import pandas as pd

from app.ml.formulas.errors import FormulaError


def is_blank_value(val: Any) -> bool:
    if val is None or val is pd.NA or val is pd.NaT:
        return True
    if isinstance(val, float | np.floating) and np.isnan(val):
        return True
    return isinstance(val, str) and val == ""


def to_number(val: Any, pos: int) -> float:
    if isinstance(val, bool | np.bool_):
        return 1.0 if bool(val) else 0.0
    if isinstance(val, int | float | np.integer | np.floating):
        num = float(val)
        if not np.isfinite(num):
            raise FormulaError("#VALUE!", "Non-finite number.", pos)
        return num
    if isinstance(val, str):
        text = val.strip()
        if not text:
            return 0.0
        try:
            num = float(text)
        except ValueError as exc:
            raise FormulaError("#VALUE!", f"Cannot convert '{val}' to number.", pos) from exc
        if not np.isfinite(num):
            raise FormulaError("#VALUE!", "Non-finite number.", pos)
        return num
    if val is None:
        return 0.0
    raise FormulaError("#VALUE!", f"Expected number, got {type(val).__name__}.", pos)


def to_bool(val: Any, pos: int) -> bool:
    if isinstance(val, bool | np.bool_):
        return bool(val)
    if isinstance(val, int | float | np.integer | np.floating):
        return float(val) != 0.0
    if isinstance(val, str):
        upper = val.strip().upper()
        if upper == "TRUE":
            return True
        if upper == "FALSE":
            return False
    raise FormulaError("#VALUE!", f"Cannot convert '{val}' to boolean.", pos)


def flatten_numeric_args(args: list[Any], pos: int) -> list[float]:
    nums: list[float] = []
    for item in args:
        if isinstance(item, list | tuple | np.ndarray | pd.Series):
            seq = item.tolist() if hasattr(item, "tolist") else item
            for elem in seq:
                if (not is_blank_value(elem) and not isinstance(elem, bool | str)) or isinstance(
                    elem, int | float | np.integer | np.floating
                ):
                    nums.append(to_number(elem, pos))
        elif not is_blank_value(item):
            nums.append(to_number(item, pos))
    return nums


def _matches_criteria(val: Any, criteria: Any) -> bool:
    if isinstance(criteria, str):
        crit = criteria.strip()
        for op in ("<>", "<=", ">=", "=", "<", ">"):
            if crit.startswith(op):
                rhs_str = crit[len(op) :].strip()
                try:
                    lhs_num = float(val)
                    rhs_num = float(rhs_str)
                    if op == "=":
                        return lhs_num == rhs_num
                    if op == "<>":
                        return lhs_num != rhs_num
                    if op == "<":
                        return lhs_num < rhs_num
                    if op == "<=":
                        return lhs_num <= rhs_num
                    if op == ">":
                        return lhs_num > rhs_num
                    return lhs_num >= rhs_num
                except (TypeError, ValueError):
                    lhs_s = "" if is_blank_value(val) else str(val)
                    if op == "=":
                        return lhs_s.casefold() == rhs_str.casefold()
                    if op == "<>":
                        return lhs_s.casefold() != rhs_str.casefold()
                    return False
        if is_blank_value(val):
            return crit == ""
        return str(val).casefold() == crit.casefold()
    if is_blank_value(val):
        return is_blank_value(criteria)
    try:
        return float(val) == float(criteria)
    except (TypeError, ValueError):
        return str(val) == str(criteria)


def _as_list(val: Any) -> list[Any]:
    if isinstance(val, list | tuple):
        return list(val)
    if isinstance(val, np.ndarray | pd.Series):
        return val.tolist()
    return [val]


def fn_sum(args: list[Any], pos: int) -> float:
    return float(sum(flatten_numeric_args(args, pos)))


def fn_average(args: list[Any], pos: int) -> float:
    nums = flatten_numeric_args(args, pos)
    if not nums:
        raise FormulaError("#DIV/0!", "AVERAGE has no numeric values.", pos)
    return float(sum(nums) / len(nums))


def fn_min(args: list[Any], pos: int) -> float:
    nums = flatten_numeric_args(args, pos)
    return float(min(nums)) if nums else 0.0


def fn_max(args: list[Any], pos: int) -> float:
    nums = flatten_numeric_args(args, pos)
    return float(max(nums)) if nums else 0.0


def fn_count(args: list[Any], pos: int) -> int:
    count = 0
    for item in args:
        if isinstance(item, list | tuple | np.ndarray | pd.Series):
            seq = item.tolist() if hasattr(item, "tolist") else item
            for elem in seq:
                if (
                    isinstance(elem, int | float | np.integer | np.floating)
                    and not isinstance(elem, bool | np.bool_)
                    and np.isfinite(float(elem))
                ):
                    count += 1
        elif (
            isinstance(item, int | float | np.integer | np.floating)
            and not isinstance(item, bool | np.bool_)
            and np.isfinite(float(item))
        ):
            count += 1
    return count


def fn_countif(args: list[Any], pos: int) -> int:
    if len(args) != 2:
        raise FormulaError("#VALUE!", "COUNTIF requires 2 arguments.", pos)
    vals = _as_list(args[0])
    return sum(1 for v in vals if _matches_criteria(v, args[1]))


def fn_sumif(args: list[Any], pos: int) -> float:
    if len(args) not in {2, 3}:
        raise FormulaError("#VALUE!", "SUMIF requires 2 or 3 arguments.", pos)
    crit_range = _as_list(args[0])
    criteria = args[1]
    sum_range = _as_list(args[2]) if len(args) == 3 else crit_range
    if len(crit_range) != len(sum_range):
        raise FormulaError("#VALUE!", "SUMIF ranges must have equal length.", pos)
    total = 0.0
    for c_val, s_val in zip(crit_range, sum_range, strict=True):
        if _matches_criteria(c_val, criteria) and not is_blank_value(s_val):
            total += to_number(s_val, pos)
    return total


def fn_averageif(args: list[Any], pos: int) -> float:
    if len(args) not in {2, 3}:
        raise FormulaError("#VALUE!", "AVERAGEIF requires 2 or 3 arguments.", pos)
    crit_range = _as_list(args[0])
    criteria = args[1]
    avg_range = _as_list(args[2]) if len(args) == 3 else crit_range
    if len(crit_range) != len(avg_range):
        raise FormulaError("#VALUE!", "AVERAGEIF ranges must have equal length.", pos)
    matched = [
        to_number(a_val, pos)
        for c_val, a_val in zip(crit_range, avg_range, strict=True)
        if _matches_criteria(c_val, criteria) and not is_blank_value(a_val)
    ]
    if not matched:
        raise FormulaError("#DIV/0!", "AVERAGEIF matched zero numeric values.", pos)
    return float(sum(matched) / len(matched))


def fn_sumproduct(args: list[Any], pos: int) -> float:
    if not args:
        raise FormulaError("#VALUE!", "SUMPRODUCT requires at least 1 argument.", pos)
    arrays = [np.array([to_number(v, pos) for v in _as_list(a)], dtype=np.float64) for a in args]
    length = len(arrays[0])
    if any(len(a) != length for a in arrays):
        raise FormulaError("#VALUE!", "SUMPRODUCT arrays must have equal length.", pos)
    prod = np.ones(length, dtype=np.float64)
    for arr in arrays:
        prod *= arr
    return float(np.sum(prod))


def fn_round(args: list[Any], pos: int) -> float:
    if len(args) != 2:
        raise FormulaError("#VALUE!", "ROUND requires 2 arguments.", pos)
    num = to_number(args[0], pos)
    digits = int(to_number(args[1], pos))
    return float(round(num, digits))


def fn_abs(args: list[Any], pos: int) -> float:
    if len(args) != 1:
        raise FormulaError("#VALUE!", "ABS requires 1 argument.", pos)
    return float(abs(to_number(args[0], pos)))


def power(base: float, exp: float, pos: int) -> float:
    if base == 0.0 and exp < 0.0:
        raise FormulaError("#DIV/0!", "Zero raised to a negative power.", pos)
    try:
        result = base**exp
    except OverflowError as exc:
        raise FormulaError("#VALUE!", "The result is too large.", pos) from exc
    if isinstance(result, complex):
        raise FormulaError("#VALUE!", "Root of a negative number.", pos)
    return result


def fn_power(args: list[Any], pos: int) -> float:
    if len(args) != 2:
        raise FormulaError("#VALUE!", "POWER requires 2 arguments.", pos)
    return power(to_number(args[0], pos), to_number(args[1], pos), pos)


def fn_mod(args: list[Any], pos: int) -> float:
    if len(args) != 2:
        raise FormulaError("#VALUE!", "MOD requires 2 arguments.", pos)
    num = to_number(args[0], pos)
    div = to_number(args[1], pos)
    if div == 0.0:
        raise FormulaError("#DIV/0!", "Modulo by zero.", pos)
    return float(num % div)


MATH_FUNCTIONS = {
    "SUM": fn_sum,
    "AVERAGE": fn_average,
    "MIN": fn_min,
    "MAX": fn_max,
    "COUNT": fn_count,
    "COUNTIF": fn_countif,
    "SUMIF": fn_sumif,
    "AVERAGEIF": fn_averageif,
    "SUMPRODUCT": fn_sumproduct,
    "ROUND": fn_round,
    "ABS": fn_abs,
    "POWER": fn_power,
    "MOD": fn_mod,
}
