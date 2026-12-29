from typing import Any

import numpy as np
import pandas as pd

from app.ml.charts.rules import load_chart_config, resolve_chart_rule


def _aggregate_category_numeric(
    cat_series: pd.Series,
    num_series: pd.Series | None,
    *,
    max_items: int,
    top_items: int,
    other_label: str,
) -> list[tuple[str, float]]:
    """Aggregate sum (for numbers) or count (for categories), grouping tail into Other."""
    codes, uniques = pd.factorize(cat_series, use_na_sentinel=True)
    valid = codes >= 0
    if not valid.any():
        return []

    if num_series is None:
        counts = np.bincount(codes[valid], minlength=len(uniques)).astype(np.float64)
    else:
        vals = pd.to_numeric(num_series, errors="coerce").to_numpy(dtype=np.float64, copy=False)
        finite = valid & np.isfinite(vals)
        if not finite.any():
            return []
        counts = np.bincount(codes[finite], weights=vals[finite], minlength=len(uniques))

    ordered = sorted(
        ((str(u), float(v)) for u, v in zip(uniques.tolist(), counts.tolist(), strict=True)),
        key=lambda kv: (-kv[1], kv[0]),
    )
    if len(ordered) > max_items:
        head = ordered[:top_items]
        other_sum = sum(v for _, v in ordered[top_items:])
        head.append((other_label, float(other_sum)))
        return head
    return ordered


def _limit_categories(
    series: pd.Series,
    *,
    max_items: int,
    top_items: int,
    other_label: str,
) -> tuple[pd.Series, list[str]]:
    codes, uniques = pd.factorize(series, use_na_sentinel=True)
    valid = codes >= 0
    counts = np.bincount(codes[valid], minlength=len(uniques))
    ordered = sorted(
        ((str(u), int(c)) for u, c in zip(uniques.tolist(), counts.tolist(), strict=True)),
        key=lambda kv: (-kv[1], kv[0]),
    )
    if len(ordered) <= max_items:
        labels = [k for k, _ in ordered]
        return series.astype(str), labels
    keep = {k for k, _ in ordered[:top_items]}
    mapped = series.astype(str).where(series.astype(str).isin(keep), other_label)
    labels = [k for k, _ in ordered[:top_items]] + [other_label]
    return mapped, labels


def _describe(
    rule_key: str, chosen_type: str, columns: list[str], granularity: str, y_col: str
) -> dict[str, str]:
    """Name the chart and its axes from the columns it shows."""
    x_col = next((c for c in columns if c != y_col), columns[0])
    if rule_key == "one_numeric":
        title = f"Distribution of {x_col}"
        axes = ("", x_col) if chosen_type == "box" else (x_col, "Rows")
    elif rule_key == "one_category":
        title, axes = f"Rows by {x_col}", (x_col, "Rows")
    elif rule_key == "two_categories":
        x_col, series_col = columns[1], columns[0]
        title = f"{series_col} by {x_col}"
        axes = (x_col, "Share of rows (%)" if chosen_type == "stacked_column_100" else "Rows")
    elif rule_key == "date_and_numeric":
        title, axes = f"{y_col} by {granularity}", (f"{x_col} (by {granularity})", y_col)
    else:
        title, axes = f"{y_col} by {x_col}", (x_col, y_col)
    return {"title": title, "x_title": axes[0], "y_title": axes[1]}


def _sort_items(
    items: list[tuple[str, float]], order: str, other_label: str
) -> list[tuple[str, float]]:
    """Order the bars; the grouped tail always stays last."""
    if order == "desc":
        return items
    tail = [item for item in items if item[0] == other_label]
    return [item for item in reversed(items) if item[0] != other_label] + tail


def build_chart_spec(
    df: pd.DataFrame,
    columns: list[str],
    column_types: dict[str, str],
    chart_type: str | None = None,
    options: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Build a backend chart specification matching shared/config/chart_types.json."""
    cfg = load_chart_config()
    grouping = cfg["grouping"]
    opts_cfg = cfg["options"]
    max_cats = int(grouping["max_categories"])
    top_cats = int(grouping["top_categories"])
    donut_max = int(grouping["donut_max_slices"])
    donut_top = int(grouping["donut_top_slices"])
    other_label = str(grouping["other_label"])

    rule_key, recommended, allowed = resolve_chart_rule(columns, column_types)
    chosen_type = chart_type if chart_type is not None else recommended
    if chosen_type not in cfg["types"]:
        raise ValueError(f"Unsupported chart type: '{chosen_type}'.")
    if chosen_type not in allowed:
        raise ValueError(
            f"Chart type '{chosen_type}' is not allowed for {rule_key}; allowed: {allowed}."
        )

    opts = dict(options or {})
    fmt = opts.get("format", "number")
    if fmt not in opts_cfg["formats"]:
        raise ValueError(f"Unsupported format: '{fmt}'.")
    decimals = int(opts.get("decimals", 2))
    if decimals not in opts_cfg["decimals"]:
        raise ValueError(f"Unsupported decimals: {decimals}.")
    legend_pos = opts.get("legend_position", "top")
    if legend_pos not in opts_cfg["legend_positions"]:
        raise ValueError(f"Unsupported legend position: '{legend_pos}'.")
    sort_order = opts.get("sort", "desc")
    if sort_order not in opts_cfg["sorts"]:
        raise ValueError(f"Unsupported sort: '{sort_order}'.")
    granularity = str(opts.get("granularity", "month"))
    if granularity not in grouping["date_granularities"]:
        raise ValueError(f"Unsupported date granularity: '{granularity}'.")
    y_col = columns[-1]

    traces: list[dict[str, Any]] = []

    if rule_key == "one_numeric":
        col = columns[0]
        vals = pd.to_numeric(df[col], errors="coerce").dropna().to_numpy(dtype=np.float64)
        if chosen_type == "histogram":
            counts, edges = np.histogram(vals, bins=min(20, max(5, int(np.sqrt(len(vals))))))
            traces.append(
                {
                    "type": "histogram",
                    "name": col,
                    "bins": [float(e) for e in edges],
                    "counts": [int(c) for c in counts],
                }
            )
        else:
            traces.append({"type": "box", "name": col, "y": [float(v) for v in vals]})

    elif rule_key == "one_category":
        col = columns[0]
        is_donut = chosen_type == "donut"
        items = _aggregate_category_numeric(
            df[col],
            None,
            max_items=donut_max if is_donut else max_cats,
            top_items=donut_top if is_donut else top_cats,
            other_label=other_label,
        )
        items = _sort_items(items, sort_order, other_label)
        labels = [k for k, _ in items]
        values = [v for _, v in items]
        traces.append({"type": chosen_type, "labels": labels, "values": values})

    elif rule_key == "two_numeric":
        x_col = columns[0]
        pair = df[[x_col, y_col]].apply(pd.to_numeric, errors="coerce").dropna()
        x_vals = pair[x_col].to_numpy(dtype=np.float64)
        y_vals = pair[y_col].to_numpy(dtype=np.float64)
        trace: dict[str, Any] = {
            "type": "scatter",
            "x": [float(v) for v in x_vals],
            "y": [float(v) for v in y_vals],
        }
        if opts.get("trendline") and len(x_vals) >= 2 and np.std(x_vals) > 0:
            slope, intercept = np.polyfit(x_vals, y_vals, 1)
            x_line = [float(np.min(x_vals)), float(np.max(x_vals))]
            y_line = [float(slope * x_line[0] + intercept), float(slope * x_line[1] + intercept)]
            trace["trendline"] = {"x": x_line, "y": y_line, "slope": float(slope)}
        traces.append(trace)

    elif rule_key == "category_and_numeric":
        cat_col = columns[0] if column_types[columns[0]] == "category" else columns[1]
        num_col = y_col = columns[1] if cat_col == columns[0] else columns[0]
        if chosen_type == "box":
            limited, labels = _limit_categories(
                df[cat_col], max_items=max_cats, top_items=top_cats, other_label=other_label
            )
            for lbl in labels:
                mask = limited == lbl
                vals = pd.to_numeric(df.loc[mask, num_col], errors="coerce").dropna()
                traces.append(
                    {"type": "box", "name": lbl, "y": [float(v) for v in vals.to_numpy()]}
                )
        else:
            is_donut = chosen_type == "donut"
            items = _aggregate_category_numeric(
                df[cat_col],
                df[num_col],
                max_items=donut_max if is_donut else max_cats,
                top_items=donut_top if is_donut else top_cats,
                other_label=other_label,
            )
            items = _sort_items(items, sort_order, other_label)
            labels = [k for k, _ in items]
            values = [v for _, v in items]
            traces.append({"type": chosen_type, "labels": labels, "values": values})

    elif rule_key == "two_categories":
        c1, c2 = columns
        s1, l1 = _limit_categories(
            df[c1], max_items=max_cats, top_items=top_cats, other_label=other_label
        )
        s2, l2 = _limit_categories(
            df[c2], max_items=max_cats, top_items=top_cats, other_label=other_label
        )
        ct = pd.crosstab(s1, s2).reindex(index=l1, columns=l2, fill_value=0)
        if chosen_type == "stacked_column_100":
            col_sums = ct.sum(axis=0).replace(0, 1)
            ct = ct.div(col_sums, axis=1) * 100.0
        for row_lbl in l1:
            traces.append(
                {
                    "type": chosen_type,
                    "name": row_lbl,
                    "x": l2,
                    "y": [float(ct.loc[row_lbl, col_lbl]) for col_lbl in l2],
                }
            )

    elif rule_key == "date_and_numeric":
        date_col = columns[0] if column_types[columns[0]] == "date" else columns[1]
        num_col = y_col = columns[1] if date_col == columns[0] else columns[0]
        dates = pd.to_datetime(df[date_col], errors="coerce")
        nums = pd.to_numeric(df[num_col], errors="coerce")
        valid = dates.notna() & nums.notna()
        fmt_map = {"day": "%Y-%m-%d", "month": "%Y-%m", "year": "%Y"}
        buckets = dates[valid].dt.strftime(fmt_map[granularity])
        items = _aggregate_category_numeric(
            buckets, nums[valid], max_items=10_000, top_items=10_000, other_label=other_label
        )
        items_sorted = sorted(items, key=lambda kv: kv[0])
        traces.append(
            {
                "type": chosen_type,
                "x": [k for k, _ in items_sorted],
                "y": [v for _, v in items_sorted],
            }
        )

    return {
        "type": chosen_type,
        "recommended": recommended,
        "allowed": allowed,
        "columns": list(columns),
        **_describe(rule_key, chosen_type, columns, granularity, y_col),
        "traces": traces,
        "options": {
            **opts,
            "format": fmt,
            "decimals": decimals,
            "legend_position": legend_pos,
            "sort": sort_order,
            "granularity": granularity,
        },
    }
