import contextlib
import hashlib
import io
import threading
from collections.abc import Iterator
from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import UUID, uuid4

import pandas as pd
from fastapi import APIRouter, Depends, Header, Request
from starlette.datastructures import FormData

from app.api.uploads import form_file, upload_form
from app.core.auth import AuthenticatedUser
from app.core.errors import AppError
from app.core.in_progress import InProgress
from app.core.rate_limit import enforce_rate_limit
from app.core.roles import require_verified_user
from app.ml.charts.rules import resolve_chart_rule
from app.ml.charts.spec import build_chart_spec
from app.ml.cleaner import clean_dataframe, dataframe_to_csv_bytes
from app.ml.insights import generate_insights
from app.ml.loader import load_dataframe
from app.ml.persist import serialize_pipeline
from app.ml.trainer import train_model
from app.schemas.analyses import ActiveAnalysisItem, CreateAnalysisResponse
from app.schemas.phase8 import ChartRequest, TrainRangeItem, TrainRequest
from app.services.plans import (
    get_limits,
    get_plan_limits,
    get_training_cost,
    get_upload_cost,
    load_messages,
)
from app.services.reports import render_report
from app.services.storage import AnalysisRepository, StorageService
from app.services.tokens import TokenService, TokenSpendResult

router = APIRouter(prefix="/api/v1", tags=["analyses"])
_TRAIN_LOCK = threading.Lock()
_training = InProgress()


def require_idempotency_key(idempotency_key: str | None) -> str:
    if not idempotency_key or not idempotency_key.strip():
        raise AppError(
            400,
            "MISSING_IDEMPOTENCY_KEY",
            "Missing Idempotency-Key header.",
            "Send a unique Idempotency-Key header and try again.",
        )
    return idempotency_key.strip()


def spend_once(
    token_service: TokenService,
    *,
    user_id: UUID,
    cost: int,
    idempotency_key: str,
    reason: str,
    analysis_id: UUID,
    content: bytes | None = None,
) -> TokenSpendResult:
    """Charge a request; `content` lets an exact repeat through, whose answer may be lost."""
    if content is not None:
        # Other content makes another key, so a used key cannot buy a different answer.
        idempotency_key = f"{idempotency_key}:{hashlib.sha256(content).hexdigest()}"
    spend = token_service.consume(
        user_id=user_id,
        cost=cost,
        idempotency_key=idempotency_key,
        reason=reason,
        analysis_id=analysis_id,
    )
    # A repeated key is not charged again, so doing the work again would be free.
    if spend.duplicate and content is None:
        raise AppError(
            409,
            "REQUEST_ALREADY_USED",
            "This request was already sent.",
            "Refresh the page to see its result, or start again.",
        )
    return spend


def charge_or_402(
    token_service: TokenService,
    *,
    user_id: UUID,
    cost: int,
    idempotency_key: str,
    reason: str,
    analysis_id: UUID,
    content: bytes | None,
) -> TokenSpendResult:
    balance = token_service.get_balance(user_id)
    if balance.tokens_left < cost:
        raise AppError(
            402,
            "TOKENS_EXHAUSTED",
            "Not enough tokens left for this action.",
            "Wait until your tokens refill or upgrade to Premium.",
            extra={
                "resets_at": balance.resets_at.isoformat() if balance.resets_at else None,
            },
        )
    return spend_once(
        token_service,
        user_id=user_id,
        cost=cost,
        idempotency_key=idempotency_key,
        reason=reason,
        analysis_id=analysis_id,
        content=content,
    )


@contextlib.contextmanager
def charged_step(
    token_service: TokenService,
    *,
    user_id: UUID,
    cost: int,
    idempotency_key: str,
    reason: str,
    analysis_id: UUID,
    content: bytes | None = None,
) -> Iterator[None]:
    """Charge tokens for a step and give them back if the step fails."""
    spend = charge_or_402(
        token_service,
        user_id=user_id,
        cost=cost,
        idempotency_key=idempotency_key,
        reason=reason,
        analysis_id=analysis_id,
        content=content,
    )
    try:
        yield
    except Exception:
        # A repeat was not charged, so refunding it would pay back the first request.
        if spend.charged and spend.ledger_id is not None:
            token_service.refund(
                user_id=user_id,
                debit_id=spend.ledger_id,
                idempotency_key=f"refund:{idempotency_key}",
                reason=f"{reason}_failed",
            )
        raise


def _parse_iso(value: Any) -> datetime:
    if isinstance(value, datetime):
        return value if value.tzinfo is not None else value.replace(tzinfo=UTC)
    dt = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
    return dt if dt.tzinfo is not None else dt.replace(tzinfo=UTC)


def require_owned_analysis(
    analysis_repo: AnalysisRepository,
    analysis_id: UUID,
    user_id: UUID,
    now: datetime,
) -> dict[str, Any]:
    analysis = analysis_repo.get_analysis(analysis_id)
    # Another user's analysis gets the same answer, so nobody can find out which IDs exist.
    if (
        analysis is None
        or analysis.get("deleted_at") is not None
        or str(analysis.get("user_id")) != str(user_id)
    ):
        raise AppError(
            404,
            "NOT_FOUND",
            "Analysis not found.",
            "Check the analysis ID and try again.",
        )
    if _parse_iso(analysis["expires_at"]) <= now:
        raise AppError(
            410,
            "EXPIRED_DATA",
            load_messages()["status"]["EXPIRED_DATA"],
            "Upload your file again to start a new one.",
        )
    return analysis


def load_analysis_dataframe(
    analysis: dict[str, Any],
    storage_service: StorageService,
) -> pd.DataFrame:
    data_path = analysis.get("data_path")
    if not data_path:
        raise AppError(
            410,
            "EXPIRED_DATA",
            load_messages()["status"]["EXPIRED_DATA"],
            "Upload your file again to start a new one.",
        )
    raw = storage_service.download_bytes(str(data_path))
    return pd.read_csv(io.BytesIO(raw))


@router.post("/analyses", response_model=CreateAnalysisResponse, status_code=201)
def create_analysis(
    request: Request,
    form: FormData = Depends(upload_form),  # noqa: B008
    idempotency_key: str | None = Header(default=None, alias="Idempotency-Key"),
    user: AuthenticatedUser = Depends(require_verified_user),  # noqa: B008
) -> CreateAnalysisResponse:
    file = form_file(form)
    key = require_idempotency_key(idempotency_key)
    enforce_rate_limit(request, "upload", str(user.id))
    settings = request.app.state.settings
    token_service: TokenService = request.app.state.token_service
    storage_service: StorageService = request.app.state.storage_service
    analysis_repo: AnalysisRepository = request.app.state.analysis_repo

    now = datetime.now(UTC)
    quota = token_service.require_analysis_slot(
        user_id=user.id,
        plan=user.profile.plan,
        premium_until=user.profile.premium_until,
        now=now,
    )

    upload_cost = get_upload_cost()
    balance = token_service.get_balance(user.id)
    if balance.tokens_left < upload_cost:
        raise AppError(
            402,
            "TOKENS_EXHAUSTED",
            "Not enough tokens left for this action.",
            "Wait until your tokens refill or upgrade to Premium.",
            extra={
                "resets_at": (
                    balance.resets_at.isoformat() if balance.resets_at is not None else None
                )
            },
        )

    max_bytes = settings.MAX_UPLOAD_MB * 1024 * 1024
    raw_bytes = file.file.read(max_bytes + 1)
    filename = file.filename or ""
    df = load_dataframe(
        filename=filename,
        content=raw_bytes,
        max_upload_mb=settings.MAX_UPLOAD_MB,
        max_rows=settings.MAX_ROWS,
        file_size=file.size,
    )
    clean_result = clean_dataframe(
        df,
        min_usable_rows=settings.MIN_USABLE_ROWS,
        iqr_factor=settings.OUTLIER_IQR_FACTOR,
    )
    # Only cleaned bytes are uploaded; the original upload is never written to disk or storage.
    csv_bytes = dataframe_to_csv_bytes(clean_result.dataframe)

    analysis_id = uuid4()
    data_path = f"analyses/{user.id}/{analysis_id}/data.csv"
    retention_hours = get_plan_limits(quota.plan).retention_hours
    expires_at = now + timedelta(hours=retention_hours)

    storage_service.upload_bytes(data_path, csv_bytes, "text/csv")

    try:
        analysis_repo.create_analysis(
            analysis_id=analysis_id,
            user_id=user.id,
            file_name=filename,
            columns=clean_result.columns,
            cleaning_report=clean_result.cleaning_report,
            data_path=data_path,
            expires_at=expires_at,
        )
    except Exception:
        with contextlib.suppress(Exception):
            storage_service.delete_object(data_path)
        raise

    try:
        spend_once(
            token_service,
            user_id=user.id,
            cost=upload_cost,
            idempotency_key=key,
            reason="upload_and_clean",
            analysis_id=analysis_id,
        )
    except Exception:
        with contextlib.suppress(Exception):
            analysis_repo.delete_analysis(analysis_id)
        with contextlib.suppress(Exception):
            storage_service.delete_object(data_path)
        raise

    return CreateAnalysisResponse(
        analysis_id=analysis_id,
        file_name=filename,
        columns=clean_result.columns,
        cleaning_report=clean_result.cleaning_report,
        expires_at=expires_at,
    )


@router.get("/analyses/active", response_model=list[ActiveAnalysisItem])
def list_active_analyses(
    request: Request,
    user: AuthenticatedUser = Depends(require_verified_user),  # noqa: B008
) -> list[ActiveAnalysisItem]:
    analysis_repo: AnalysisRepository = request.app.state.analysis_repo
    rows = analysis_repo.list_active_analyses(user.id, datetime.now(UTC))
    return [ActiveAnalysisItem(**row) for row in rows]


def _validate_ranges(ranges: list[TrainRangeItem]) -> None:
    if len(ranges) <= 1:
        return
    ordered = sorted(
        ranges,
        key=lambda r: (
            float("-inf") if r.min is None else r.min,
            float("inf") if r.max is None else r.max,
        ),
    )
    for prev, curr in zip(ordered, ordered[1:], strict=False):
        prev_max = float("inf") if prev.max is None else prev.max
        curr_min = float("-inf") if curr.min is None else curr.min
        if prev_max > curr_min:
            raise AppError(
                400,
                "RANGES_OVERLAP",
                load_messages()["ui"]["ranges_overlap"],
                "Adjust the min and max bounds so ranges do not overlap.",
            )


def column_types_map(analysis: dict[str, Any]) -> dict[str, str]:
    return {str(c["name"]): str(c["type"]) for c in (analysis.get("columns") or [])}


@router.post("/analyses/{analysis_id}/chart")
def build_analysis_chart(
    request: Request,
    analysis_id: UUID,
    body: ChartRequest,
    user: AuthenticatedUser = Depends(require_verified_user),  # noqa: B008
) -> dict[str, Any]:
    enforce_rate_limit(request, "chart", str(user.id))
    analysis_repo: AnalysisRepository = request.app.state.analysis_repo
    storage_service: StorageService = request.app.state.storage_service

    analysis = require_owned_analysis(analysis_repo, analysis_id, user.id, datetime.now(UTC))
    df = load_analysis_dataframe(analysis, storage_service)
    column_types = column_types_map(analysis)

    options = body.options.model_dump(exclude_unset=True)
    try:
        _, recommended, allowed = resolve_chart_rule(body.columns, column_types)
        spec = build_chart_spec(
            df,
            body.columns,
            column_types,
            chart_type=body.type,
            options=options,
        )
    except (ValueError, KeyError) as exc:
        raise AppError(
            400,
            "INVALID_CHART_REQUEST",
            str(exc),
            "Choose valid columns and chart options and try again.",
        ) from exc

    analysis_repo.update_analysis(
        analysis_id,
        {"chart_options": {"columns": body.columns, "type": spec["type"], "options": options}},
    )
    return {
        "recommended_type": recommended,
        "allowed_types": allowed,
        "spec": spec,
    }


def _training_in_progress_error() -> AppError:
    return AppError(
        409,
        "TRAINING_IN_PROGRESS",
        load_messages()["status"]["TRAINING"],
        "Wait for the current training run to finish.",
    )


@contextlib.contextmanager
def _training_turn(analysis_id: UUID) -> Iterator[None]:
    """Wait for the one training place; a long queue would hold every thread of the server."""
    with (
        _training.hold(
            analysis_id,
            _training_in_progress_error(),
            limit=int(get_limits()["max_queued_trainings"]),
            full=AppError(
                429,
                "TRAINING_BUSY",
                load_messages()["status"]["TRAINING_BUSY"],
                "Your data is saved, so you can start the training again.",
            ),
        ),
        _TRAIN_LOCK,
    ):
        yield


@router.post("/analyses/{analysis_id}/train")
def train_analysis_model(
    request: Request,
    analysis_id: UUID,
    body: TrainRequest,
    idempotency_key: str | None = Header(default=None, alias="Idempotency-Key"),
    user: AuthenticatedUser = Depends(require_verified_user),  # noqa: B008
) -> dict[str, Any]:
    key = require_idempotency_key(idempotency_key)
    enforce_rate_limit(request, "train", str(user.id))
    settings = request.app.state.settings
    analysis_repo: AnalysisRepository = request.app.state.analysis_repo
    storage_service: StorageService = request.app.state.storage_service
    token_service: TokenService = request.app.state.token_service

    now = datetime.now(UTC)
    analysis = require_owned_analysis(analysis_repo, analysis_id, user.id, now)
    if analysis.get("status") == "training":
        started_raw = analysis.get("training_started_at")
        stale_cutoff = now - timedelta(minutes=settings.TRAIN_STALE_MINUTES)
        if started_raw is None or _parse_iso(started_raw) > stale_cutoff:
            raise _training_in_progress_error()
        analysis_repo.update_analysis(analysis_id, {"status": "failed"})
        token_service.refund_stale_debit(user.id, analysis_id, "train_model")

    _validate_ranges(body.ranges)
    column_types = column_types_map(analysis)
    if body.label in body.inputs:
        raise AppError(
            400,
            "INVALID_TRAINING_CONFIG",
            "Label column cannot be included in input columns.",
            "Remove the label column from inputs and try again.",
        )
    if len(set(body.inputs)) != len(body.inputs):
        raise AppError(
            400,
            "INVALID_TRAINING_CONFIG",
            "Each input column can be used only once.",
            "Remove the repeated columns from inputs and try again.",
        )
    for col in [body.label, *body.inputs]:
        if col not in column_types or column_types[col] in {"date", "free_text"}:
            raise AppError(
                400,
                "INVALID_TRAINING_CONFIG",
                f"Column '{col}' cannot be used for training.",
                "Choose only numeric or category columns.",
            )

    ranges_payload = [r.model_dump() for r in body.ranges]

    with _training_turn(analysis_id):
        # Read only now, so that waiting requests hold no tables in memory.
        df = load_analysis_dataframe(analysis, storage_service)
        with charged_step(
            token_service,
            user_id=user.id,
            cost=get_training_cost(len(df)),
            idempotency_key=key,
            reason="train_model",
            analysis_id=analysis_id,
        ):
            analysis_repo.update_analysis(
                analysis_id,
                {"status": "training", "training_started_at": datetime.now(UTC).isoformat()},
            )
            try:
                result = train_model(
                    df,
                    body.label,
                    body.inputs,
                    column_types,
                    test_size=settings.TRAIN_TEST_SIZE,
                    cv_folds=settings.TRAIN_CV_FOLDS,
                    seed=settings.TRAIN_RANDOM_SEED,
                    time_budget_seconds=settings.TRAIN_TIME_BUDGET_SECONDS,
                    tree_max_depth=settings.TREE_MAX_DEPTH,
                    forest_max_trees=settings.FOREST_MAX_TREES,
                )
                # Verify the analysis was not deleted or expired while training ran.
                require_owned_analysis(analysis_repo, analysis_id, user.id, datetime.now(UTC))

                model_base = f"analyses/{user.id}/{analysis_id}/model"
                json_bytes, npz_bytes = serialize_pipeline(result.pipeline)
                storage_service.upload_bytes(f"{model_base}.json", json_bytes, "application/json")
                storage_service.upload_bytes(
                    f"{model_base}.npz", npz_bytes, "application/octet-stream"
                )
                metrics_payload = {
                    "cv_scores": result.cv_scores,
                    "test_metrics": result.test_metrics,
                    "actual_vs_predicted": result.actual_vs_predicted,
                    "warnings": result.warnings,
                }
                analysis_repo.update_analysis(
                    analysis_id,
                    {
                        "status": "trained",
                        "label": body.label,
                        "inputs": body.inputs,
                        "ranges": ranges_payload,
                        "task": result.task,
                        "model_name": result.best_model_name,
                        "metrics": metrics_payload,
                        "skipped_models": result.skipped_models,
                        "model_path": model_base,
                    },
                )
            except Exception as exc:
                analysis_repo.update_analysis(analysis_id, {"status": "failed"})
                if isinstance(exc, ValueError):
                    raise AppError(
                        400,
                        "INVALID_TRAINING_CONFIG",
                        load_messages()["status"]["TRAINING_FAILED"],
                        str(exc),
                    ) from exc
                raise

    if get_plan_limits(user.profile.plan, user.profile.premium_until).history_enabled and hasattr(
        request.app.state, "report_repo"
    ):
        insights = generate_insights(
            df,
            column_types,
            cleaning_report=analysis.get("cleaning_report"),
            train_result=result,
        )
        report_text = render_report(
            f"FocusDA Report - {body.label}",
            insights,
            cleaning_report=analysis.get("cleaning_report") or {},
            train_result=result,
        )
        headline_key = "r2" if result.task == "regression" else "accuracy"
        headline_val = result.test_metrics.get(headline_key)
        request.app.state.report_repo.create_report(
            user_id=user.id,
            label=body.label,
            task=result.task,
            headline_metric={headline_key: headline_val},
            report_text=report_text,
        )

    return {
        "status": "trained",
        "task": result.task,
        "model_name": result.best_model_name,
        "metrics": metrics_payload,
        "skipped_models": result.skipped_models,
    }


@router.get("/analyses/{analysis_id}/results")
def get_analysis_results(
    request: Request,
    analysis_id: UUID,
    user: AuthenticatedUser = Depends(require_verified_user),  # noqa: B008
) -> dict[str, Any]:
    analysis_repo: AnalysisRepository = request.app.state.analysis_repo
    analysis = require_owned_analysis(analysis_repo, analysis_id, user.id, datetime.now(UTC))
    return {
        "status": analysis.get("status"),
        "task": analysis.get("task"),
        "model": analysis.get("model_name"),
        "metrics": analysis.get("metrics"),
        "skipped_models": analysis.get("skipped_models") or [],
    }
