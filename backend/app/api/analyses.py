import contextlib
from datetime import UTC, datetime, timedelta
from uuid import uuid4

from fastapi import APIRouter, Depends, File, Header, Request, UploadFile

from app.core.auth import AuthenticatedUser
from app.core.errors import AppError
from app.core.roles import require_verified_user
from app.ml.cleaner import clean_dataframe, dataframe_to_csv_bytes
from app.ml.loader import load_dataframe
from app.schemas.analyses import ActiveAnalysisItem, CreateAnalysisResponse
from app.services.plans import get_plan_limits, get_upload_cost
from app.services.storage import AnalysisRepository, StorageService
from app.services.tokens import TokenService

router = APIRouter(prefix="/api/v1", tags=["analyses"])


@router.post("/analyses", response_model=CreateAnalysisResponse, status_code=201)
async def create_analysis(
    request: Request,
    file: UploadFile = File(...),  # noqa: B008
    idempotency_key: str | None = Header(default=None, alias="Idempotency-Key"),
    user: AuthenticatedUser = Depends(require_verified_user),  # noqa: B008
) -> CreateAnalysisResponse:
    if not idempotency_key or not idempotency_key.strip():
        raise AppError(
            400,
            "MISSING_IDEMPOTENCY_KEY",
            "Missing Idempotency-Key header.",
            "Send a unique Idempotency-Key header and try again.",
        )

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
    raw_bytes = await file.read(max_bytes + 1)
    filename = file.filename or ""
    df = load_dataframe(
        filename=filename,
        content=raw_bytes,
        max_upload_mb=settings.MAX_UPLOAD_MB,
        max_rows=settings.MAX_ROWS,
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
        token_service.consume(
            user_id=user.id,
            cost=upload_cost,
            idempotency_key=idempotency_key.strip(),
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
