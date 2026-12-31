import time
from collections.abc import Iterable
from typing import Any

import numpy as np
import pandas as pd

from app.ml.formulas.errors import FormulaError
from app.ml.formulas.functions.math import is_blank_value, power, to_bool, to_number
from app.ml.formulas.parser import (
    ASTNode,
    BinOpNode,
    BoolNode,
    CallNode,
    IdentNode,
    NumberNode,
    StringNode,
    UnaryOpNode,
    parse_tokens,
)
from app.ml.formulas.registry import load_formula_config, resolve_function
from app.ml.formulas.tokenizer import tokenize


def _compare_values(op: str, left: Any, right: Any, pos: int) -> bool:
    if is_blank_value(left) and is_blank_value(right):
        return op in {"=", "<=", ">="}
    if isinstance(left, bool) or isinstance(right, bool):
        l_b = to_bool(left, pos)
        r_b = to_bool(right, pos)
        if op == "=":
            return l_b == r_b
        if op == "<>":
            return l_b != r_b
    try:
        l_n = to_number(left, pos)
        r_n = to_number(right, pos)
        if op == "=":
            return l_n == r_n
        if op == "<>":
            return l_n != r_n
        if op == "<":
            return l_n < r_n
        if op == "<=":
            return l_n <= r_n
        if op == ">":
            return l_n > r_n
        return l_n >= r_n
    except FormulaError:
        l_s = "" if is_blank_value(left) else str(left).casefold()
        r_s = "" if is_blank_value(right) else str(right).casefold()
        if op == "=":
            return l_s == r_s
        if op == "<>":
            return l_s != r_s
        if op == "<":
            return l_s < r_s
        if op == "<=":
            return l_s <= r_s
        if op == ">":
            return l_s > r_s
        return l_s >= r_s


def _eval_node(
    node: ASTNode,
    env: dict[str, Any],
    lookups: dict[str, pd.DataFrame],
    index_cache: dict[tuple[int, int], dict[Any, int]],
    deadline: float,
) -> Any:
    if time.monotonic() > deadline:
        raise FormulaError("#VALUE!", "Formula evaluation timed out.", node.position)

    if isinstance(node, NumberNode | StringNode | BoolNode):
        return node.value

    if isinstance(node, IdentNode):
        name = node.name
        if "!" in name:
            table_name, col_name = name.split("!", 1)
            if table_name not in lookups:
                raise FormulaError("#REF!", f"Unknown lookup table '{table_name}'.", node.position)
            tbl = lookups[table_name]
            if col_name not in tbl.columns:
                raise FormulaError(
                    "#REF!",
                    f"Unknown column '{col_name}' in table '{table_name}'.",
                    node.position,
                )
            return tbl[col_name]
        if name in env:
            return env[name]
        if name in lookups:
            return lookups[name]
        raise FormulaError("#NAME?", f"Unknown identifier '{name}'.", node.position)

    if isinstance(node, UnaryOpNode):
        val = to_number(
            _eval_node(node.operand, env, lookups, index_cache, deadline), node.position
        )
        return val if node.op == "+" else -val

    if isinstance(node, BinOpNode):
        left = _eval_node(node.left, env, lookups, index_cache, deadline)
        right = _eval_node(node.right, env, lookups, index_cache, deadline)
        op = node.op
        if op == "&":
            l_str = "" if is_blank_value(left) else str(left)
            r_str = "" if is_blank_value(right) else str(right)
            limit = int(load_formula_config()["limits"]["max_text_length"])
            if len(l_str) + len(r_str) > limit:
                raise FormulaError("#VALUE!", f"Text exceeds {limit} characters.", node.position)
            return l_str + r_str
        if op in {"=", "<>", "<", "<=", ">", ">="}:
            return _compare_values(op, left, right, node.position)
        l_num = to_number(left, node.position)
        r_num = to_number(right, node.position)
        if op == "+":
            return l_num + r_num
        if op == "-":
            return l_num - r_num
        if op == "*":
            return l_num * r_num
        if op == "/":
            if r_num == 0.0:
                raise FormulaError("#DIV/0!", "Division by zero.", node.position)
            return l_num / r_num
        if op == "^":
            return power(l_num, r_num, node.position)
        raise FormulaError("#VALUE!", f"Unsupported operator '{op}'.", node.position)

    if isinstance(node, CallNode):
        if node.name == "IFERROR":
            if len(node.args) != 2:
                raise FormulaError("#VALUE!", "IFERROR requires 2 arguments.", node.position)
            try:
                return _eval_node(node.args[0], env, lookups, index_cache, deadline)
            except FormulaError:
                return _eval_node(node.args[1], env, lookups, index_cache, deadline)

        if node.name == "IF":
            if len(node.args) not in {2, 3}:
                raise FormulaError("#VALUE!", "IF requires 2 or 3 arguments.", node.position)
            cond = to_bool(
                _eval_node(node.args[0], env, lookups, index_cache, deadline), node.position
            )
            if cond:
                return _eval_node(node.args[1], env, lookups, index_cache, deadline)
            if len(node.args) == 3:
                return _eval_node(node.args[2], env, lookups, index_cache, deadline)
            return False

        fn = resolve_function(node.name, node.position)
        assert fn is not None
        eval_args = [_eval_node(arg, env, lookups, index_cache, deadline) for arg in node.args]
        try:
            if node.name in {"VLOOKUP", "XLOOKUP"}:
                return fn(eval_args, node.position, index_cache=index_cache)
            return fn(eval_args, node.position)
        except (ArithmeticError, TypeError, ValueError) as exc:
            raise FormulaError(
                "#VALUE!", f"{node.name} cannot use these values.", node.position
            ) from exc

    raise FormulaError("#VALUE!", "Invalid AST node.", 0)


def _single_value(value: Any) -> Any:
    """Refuse a result that is no cell value: a table, a column or an endless number."""
    if isinstance(value, pd.DataFrame | pd.Series | np.ndarray):
        raise FormulaError("#VALUE!", "The formula must return one value.")
    if is_blank_value(value):
        return None
    if isinstance(value, float | np.floating) and np.isinf(value):
        raise FormulaError("#VALUE!", "The result is too large.")
    return value


def compile_formula(formula: str) -> ASTNode:
    """Tokenize and parse a formula string while enforcing configured limits."""
    limits = load_formula_config()["limits"]
    tokens = tokenize(formula, max_length=int(limits["max_length"]))
    ast = parse_tokens(
        tokens,
        max_nesting_levels=int(limits["max_nesting_levels"]),
        max_calls=int(limits["max_calls"]),
    )
    _validate_ast_names(ast)
    return ast


def _validate_ast_names(node: ASTNode) -> None:
    if isinstance(node, UnaryOpNode):
        _validate_ast_names(node.operand)
    elif isinstance(node, BinOpNode):
        _validate_ast_names(node.left)
        _validate_ast_names(node.right)
    elif isinstance(node, CallNode):
        resolve_function(node.name, node.position)
        for arg in node.args:
            _validate_ast_names(arg)


def _validate_lookups(lookups: dict[str, pd.DataFrame], max_lookup: int) -> None:
    for tbl_name, tbl in lookups.items():
        if len(tbl) > max_lookup:
            raise FormulaError("#REF!", f"Lookup table '{tbl_name}' exceeds {max_lookup} rows.", 0)


def _referenced_idents(node: ASTNode, out: set[str]) -> None:
    if isinstance(node, IdentNode):
        out.add(node.name.split("!", 1)[0])
    elif isinstance(node, UnaryOpNode):
        _referenced_idents(node.operand, out)
    elif isinstance(node, BinOpNode):
        _referenced_idents(node.left, out)
        _referenced_idents(node.right, out)
    elif isinstance(node, CallNode):
        for arg in node.args:
            _referenced_idents(arg, out)


def referenced_names(formulas: Iterable[str]) -> set[str]:
    """Return the column and lookup table names that the formulas read."""
    names: set[str] = set()
    for formula in formulas:
        _referenced_idents(compile_formula(formula), names)
    return names


def evaluate_formula(
    formula: str,
    row: dict[str, Any] | None = None,
    lookup_tables: dict[str, pd.DataFrame] | None = None,
    *,
    timeout_seconds: float | None = None,
) -> Any:
    """Evaluate a formula for a single row without using eval or exec."""
    limits = load_formula_config()["limits"]
    budget = float(timeout_seconds if timeout_seconds is not None else limits["timeout_seconds"])
    ast = compile_formula(formula)
    lookups = lookup_tables or {}
    _validate_lookups(lookups, int(limits["max_lookup_rows"]))
    index_cache: dict[tuple[int, int], Any] = {}
    deadline = time.monotonic() + budget
    return _single_value(_eval_node(ast, row or {}, lookups, index_cache, deadline))


def evaluate_formula_column(
    formula: str,
    df: pd.DataFrame,
    lookup_tables: dict[str, pd.DataFrame] | None = None,
    *,
    timeout_seconds: float | None = None,
) -> list[Any]:
    """Evaluate a formula across every row of a DataFrame with shared lookup index cache."""
    limits = load_formula_config()["limits"]
    budget = float(timeout_seconds if timeout_seconds is not None else limits["timeout_seconds"])
    ast = compile_formula(formula)
    lookups = lookup_tables or {}
    _validate_lookups(lookups, int(limits["max_lookup_rows"]))
    index_cache: dict[tuple[int, int], Any] = {}
    deadline = time.monotonic() + budget

    refs: set[str] = set()
    _referenced_idents(ast, refs)
    cols = [c for c in df.columns if str(c) in refs]
    if not cols:
        const_val = _eval_node(ast, {}, lookups, index_cache, deadline)
        return [const_val] * len(df)

    col_names = [str(c) for c in cols]
    col_lists = [df[c].tolist() for c in cols]
    row_env: dict[str, Any] = {}
    results: list[Any] = []
    for row_vals in zip(*col_lists, strict=True):
        for name, val in zip(col_names, row_vals, strict=True):
            row_env[name] = val
        results.append(_eval_node(ast, row_env, lookups, index_cache, deadline))
    return results
