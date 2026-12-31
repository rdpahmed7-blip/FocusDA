import json
from functools import lru_cache
from pathlib import Path
from typing import Any

CHART_TYPES_PATH = Path(__file__).resolve().parents[4] / "shared" / "config" / "chart_types.json"


@lru_cache(maxsize=1)
def load_chart_config() -> dict[str, Any]:
    with CHART_TYPES_PATH.open("r", encoding="utf-8") as handle:
        return json.load(handle)


def resolve_chart_rule(
    columns: list[str],
    column_types: dict[str, str],
) -> tuple[str, str, list[str]]:
    """Return (rule_name, recommended_type, allowed_types) for the selected columns."""
    if not columns or len(columns) > 2:
        raise ValueError("Select 1 or 2 columns for a chart.")
    if len(set(columns)) != len(columns):
        raise ValueError("Select two different columns for a chart.")

    cfg = load_chart_config()
    rules = cfg["rules"]
    types = [column_types[c] for c in columns]

    for t in types:
        if t not in {"number", "category", "date"}:
            raise ValueError(f"Column type '{t}' cannot be charted.")

    if len(columns) == 1:
        rule_key = "one_numeric" if types[0] == "number" else "one_category"
        if types[0] == "date":
            raise ValueError("A date column must be paired with a numeric column.")
    else:
        t0, t1 = types
        if t0 == "number" and t1 == "number":
            rule_key = "two_numeric"
        elif t0 == "category" and t1 == "category":
            rule_key = "two_categories"
        elif "date" in types and "number" in types:
            rule_key = "date_and_numeric"
        elif "category" in types and "number" in types:
            rule_key = "category_and_numeric"
        else:
            raise ValueError("Date columns can only be paired with numeric columns.")

    rule = rules[rule_key]
    return rule_key, str(rule["recommended"]), list(rule["allowed"])


def default_chart_columns(column_types: dict[str, str]) -> list[str]:
    """Pick default chart columns, never using a date column as the default category axis."""
    cats = [c for c, t in column_types.items() if t == "category"]
    nums = [c for c, t in column_types.items() if t == "number"]
    if cats and nums:
        return [cats[0], nums[0]]
    if nums:
        return [nums[0]]
    if cats:
        return [cats[0]]
    raise ValueError("No numeric or category columns available for charting.")
