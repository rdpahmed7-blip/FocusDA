from typing import Annotated
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

from app.services.plans import get_limits

_LIMITS = get_limits()

FiniteFloat = Annotated[float, Field(allow_inf_nan=False)]
WholeNumber = Annotated[int, Field(ge=-(2**63), lt=2**63)]
CellValue = str | bool | WholeNumber | FiniteFloat | None
Reason = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=300)]


class ChartOptions(BaseModel):
    """The names a chart may use; build_chart_spec checks the values against the shared config."""

    model_config = ConfigDict(extra="forbid")

    format: str | None = None
    decimals: int | None = None
    legend_position: str | None = None
    sort: str | None = None
    granularity: str | None = None
    trendline: bool | None = None
    labels: bool | None = None


class ChartRequest(BaseModel):
    columns: list[str]
    type: str | None = None
    options: ChartOptions = Field(default_factory=ChartOptions)


class TrainRangeItem(BaseModel):
    label: str
    min: float | None = None
    max: float | None = None


class TrainRequest(BaseModel):
    label: str
    inputs: list[str]
    ranges: list[TrainRangeItem] = Field(default_factory=list)


class PredictSingleRequest(BaseModel):
    values: dict[str, CellValue]


class WhatIfRequest(BaseModel):
    scenarios: list[dict[str, CellValue]]
    formulas: dict[str, str] = Field(default_factory=dict)


class FormulaValidateRequest(BaseModel):
    formula: str
    target_input: str | None = None


class PaymentSubmitRequest(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    amount: int = Field(gt=0, le=_LIMITS["payment_amount_max"])
    transaction_id: str = Field(min_length=1, max_length=120)


class PaymentRejectRequest(BaseModel):
    reason: Reason


class TokenGrantRequest(BaseModel):
    user_id: UUID
    amount: int = Field(ge=1, le=200)
    reason: Reason
