from typing import Any

from app.ml.formulas.errors import FormulaError
from app.ml.formulas.functions.math import is_blank_value, to_bool


def fn_if(args: list[Any], pos: int) -> Any:
    if len(args) not in {2, 3}:
        raise FormulaError("#VALUE!", "IF requires 2 or 3 arguments.", pos)
    cond = to_bool(args[0], pos)
    if cond:
        return args[1]
    return args[2] if len(args) == 3 else False


def fn_ifs(args: list[Any], pos: int) -> Any:
    if len(args) < 2 or len(args) % 2 != 0:
        raise FormulaError("#VALUE!", "IFS requires pairs of (condition, value).", pos)
    for i in range(0, len(args), 2):
        if to_bool(args[i], pos):
            return args[i + 1]
    raise FormulaError("#N/A", "No condition matched in IFS.", pos)


def fn_and(args: list[Any], pos: int) -> bool:
    if not args:
        raise FormulaError("#VALUE!", "AND requires at least 1 argument.", pos)
    return all(to_bool(a, pos) for a in args)


def fn_or(args: list[Any], pos: int) -> bool:
    if not args:
        raise FormulaError("#VALUE!", "OR requires at least 1 argument.", pos)
    return any(to_bool(a, pos) for a in args)


def fn_not(args: list[Any], pos: int) -> bool:
    if len(args) != 1:
        raise FormulaError("#VALUE!", "NOT requires 1 argument.", pos)
    return not to_bool(args[0], pos)


def fn_isblank(args: list[Any], pos: int) -> bool:
    if len(args) != 1:
        raise FormulaError("#VALUE!", "ISBLANK requires 1 argument.", pos)
    return is_blank_value(args[0])


LOGIC_FUNCTIONS = {
    "IF": fn_if,
    "IFS": fn_ifs,
    "AND": fn_and,
    "OR": fn_or,
    "NOT": fn_not,
    "ISBLANK": fn_isblank,
}
