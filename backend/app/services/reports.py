import html
import json
from typing import Any, Literal

from app.ml.trainer import TrainResult

ReportFormat = Literal["markdown", "html", "json"]


def export_report(
    title: str,
    insights: list[dict[str, Any]],
    *,
    cleaning_report: dict[str, Any] | None = None,
    train_result: TrainResult | None = None,
    fmt: ReportFormat = "markdown",
) -> str:
    """Export insights, cleaning summary, and model metrics as markdown, html, or json."""
    if fmt not in {"markdown", "html", "json"}:
        raise ValueError(f"Unsupported report format: '{fmt}'.")

    payload: dict[str, Any] = {
        "title": title,
        "insights": insights,
        "cleaning_report": cleaning_report,
        "model": (
            {
                "task": train_result.task,
                "best_model_name": train_result.best_model_name,
                "cv_scores": train_result.cv_scores,
                "test_metrics": train_result.test_metrics,
                "skipped_models": train_result.skipped_models,
            }
            if train_result is not None
            else None
        ),
    }

    if fmt == "json":
        return json.dumps(payload, indent=2, sort_keys=True)

    if fmt == "markdown":
        lines = [f"# {title}", "", "## Key Insights", ""]
        for item in insights:
            lines.append(f"- **{item['title']}**: {item['summary']}")
        if train_result is not None:
            lines.extend(
                [
                    "",
                    "## Model Evaluation",
                    "",
                    f"- **Task**: {train_result.task}",
                    f"- **Best Model**: {train_result.best_model_name}",
                ]
            )
            for k, v in train_result.test_metrics.items():
                if k not in {"confusion_matrix", "labels"}:
                    val_str = f"{v:.4f}" if isinstance(v, float) else str(v)
                    lines.append(f"- **{k}**: {val_str}")
        return "\n".join(lines) + "\n"

    # HTML export with escaping to prevent XSS from dataset values.
    parts = [
        "<!DOCTYPE html>",
        "<html><head><meta charset='utf-8'>",
        f"<title>{html.escape(title)}</title>",
        "</head><body>",
        f"<h1>{html.escape(title)}</h1>",
        "<h2>Key Insights</h2><ul>",
    ]
    for item in insights:
        parts.append(
            f"<li><strong>{html.escape(str(item['title']))}</strong>: "
            f"{html.escape(str(item['summary']))}</li>"
        )
    parts.append("</ul>")
    if train_result is not None:
        parts.append("<h2>Model Evaluation</h2><ul>")
        parts.append(f"<li><strong>Task</strong>: {html.escape(train_result.task)}</li>")
        parts.append(
            f"<li><strong>Best Model</strong>: {html.escape(train_result.best_model_name)}</li>"
        )
        for k, v in train_result.test_metrics.items():
            if k not in {"confusion_matrix", "labels"}:
                val_str = f"{v:.4f}" if isinstance(v, float) else str(v)
                parts.append(
                    f"<li><strong>{html.escape(str(k))}</strong>: {html.escape(val_str)}</li>"
                )
        parts.append("</ul>")
    parts.append("</body></html>")
    return "".join(parts)
