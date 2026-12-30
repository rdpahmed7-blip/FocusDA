from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel


class CreateAnalysisResponse(BaseModel):
    analysis_id: UUID
    file_name: str
    columns: list[dict[str, Any]]
    cleaning_report: dict[str, Any]
    expires_at: datetime


class ActiveAnalysisItem(BaseModel):
    id: UUID
    status: str
    file_name: str | None = None
    columns: list[dict[str, Any]]
    cleaning_report: dict[str, Any]
    label: str | None = None
    inputs: list[str] | None = None
    ranges: list[dict[str, Any]] | None = None
    task: str | None = None
    model_name: str | None = None
    metrics: dict[str, Any] | None = None
    skipped_models: list[str] | None = None
    chart_options: dict[str, Any] | None = None
    created_at: datetime
    expires_at: datetime
