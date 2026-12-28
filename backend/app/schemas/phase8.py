from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, Field


class ChartRequest(BaseModel):
    columns: list[str]
    type: str | None = None
    options: dict[str, Any] = Field(default_factory=dict)


class TrainRangeItem(BaseModel):
    label: str
    min: float | None = None
    max: float | None = None


class TrainRequest(BaseModel):
    label: str
    inputs: list[str]
    ranges: list[TrainRangeItem] = Field(default_factory=list)


class ReportRequest(BaseModel):
    title: str = "FocusDA Analysis Report"
    format: Literal["markdown", "html", "json"] = "markdown"


class PredictSingleRequest(BaseModel):
    values: dict[str, Any]


class WhatIfRequest(BaseModel):
    scenarios: list[dict[str, Any]]
    formulas: dict[str, str] = Field(default_factory=dict)


class FormulaValidateRequest(BaseModel):
    formula: str
    target_input: str | None = None


class PaymentSubmitRequest(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    amount: int = Field(gt=0)
    transaction_id: str = Field(min_length=1, max_length=120)


class PaymentRejectRequest(BaseModel):
    reason: str = Field(min_length=1, max_length=300)


class TokenGrantRequest(BaseModel):
    user_id: UUID
    amount: int = Field(ge=1, le=200)
    reason: str = Field(min_length=1, max_length=300)
