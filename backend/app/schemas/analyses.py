from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel


class CreateAnalysisResponse(BaseModel):
    analysis_id: UUID
    columns: list[dict[str, Any]]
    cleaning_report: dict[str, Any]
    expires_at: datetime


class ActiveAnalysisItem(BaseModel):
    id: UUID
    status: str
    columns: list[dict[str, Any]]
    cleaning_report: dict[str, Any]
    created_at: datetime
    expires_at: datetime
