import json
from collections.abc import Callable
from functools import lru_cache
from pathlib import Path
from typing import Any

from app.ml.formulas.errors import FormulaError
from app.ml.formulas.functions.logic import LOGIC_FUNCTIONS
from app.ml.formulas.functions.lookup import LOOKUP_FUNCTIONS
from app.ml.formulas.functions.math import MATH_FUNCTIONS

FORMULA_CONFIG_PATH = (
    Path(__file__).resolve().parents[4] / "shared" / "config" / "formula_functions.json"
)


@lru_cache(maxsize=1)
def load_formula_config() -> dict[str, Any]:
    with FORMULA_CONFIG_PATH.open("r", encoding="utf-8") as handle:
        return json.load(handle)


@lru_cache(maxsize=1)
def allowed_function_names() -> frozenset[str]:
    cfg = load_formula_config()
    names: set[str] = set()
    for group in cfg["functions"].values():
        names.update(str(n).upper() for n in group)
    return frozenset(names)


FUNCTION_IMPL: dict[str, Callable[..., Any]] = {
    **MATH_FUNCTIONS,
    **LOGIC_FUNCTIONS,
    **LOOKUP_FUNCTIONS,
}


def resolve_function(name: str, pos: int) -> Callable[..., Any] | None:
    """Return function implementation or None for special-form IFERROR; raise #NAME? if unknown."""
    upper = name.upper()
    if upper not in allowed_function_names():
        raise FormulaError("#NAME?", f"Unknown or unsupported function '{name}'.", pos)
    if upper == "IFERROR":
        return None
    if upper not in FUNCTION_IMPL:
        raise FormulaError("#NAME?", f"Function '{name}' is not implemented.", pos)
    return FUNCTION_IMPL[upper]
