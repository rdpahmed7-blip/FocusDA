from typing import Any

from app.ml.trainer import TrainResult
from app.services.templates import render_template


def render_report(
    title: str,
    insights: list[dict[str, Any]],
    *,
    cleaning_report: dict[str, Any],
    train_result: TrainResult,
) -> str:
    """Write the plain-text report that is saved for Premium users."""
    return render_template(
        "reports/analysis.txt",
        {
            "title": title,
            "insights": insights,
            "cleaning": cleaning_report,
            "model": train_result,
        },
    )
