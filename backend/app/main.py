import logging

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

from app.api.admin import router as admin_router
from app.api.analyses import router as analyses_router
from app.api.contact import router as contact_router
from app.api.history import router as history_router
from app.api.internal import router as internal_router
from app.api.payments import router as payments_router
from app.api.predictions import router as predictions_router
from app.api.profile import router as profile_router
from app.config import Settings, get_settings
from app.core.auth import JwksTokenVerifier, SupabaseAuthRepository
from app.core.body_limit import BodyLimitMiddleware
from app.core.errors import register_error_handlers, unexpected_error_response
from app.core.rate_limit import RateLimiter
from app.schemas.health import HealthResponse
from app.services.admin import SupabaseAdminRepository, SupabaseSavedReportRepository
from app.services.email import build_email_provider, build_outbox_service
from app.services.offer import OfferStatus
from app.services.payments import SupabasePaymentRepository
from app.services.plans import get_limits
from app.services.retention import SupabaseRetentionRepository
from app.services.storage import SupabaseAnalysisRepository, SupabaseStorageService
from app.services.tokens import SupabaseTokenStore, TokenService


def create_app(settings: Settings | None = None) -> FastAPI:
    active_settings = settings if settings is not None else get_settings()
    logging.basicConfig(level=active_settings.LOG_LEVEL)

    # Without the schema, FastAPI also leaves out the pages that list every route.
    schema_url = None if active_settings.APP_ENV == "production" else "/openapi.json"
    application = FastAPI(title="FocusDA API", openapi_url=schema_url)
    application.state.settings = active_settings
    application.state.token_verifier = JwksTokenVerifier(
        jwks_url=active_settings.SUPABASE_JWKS_URL,
        issuer=active_settings.SUPABASE_JWT_ISSUER,
    )
    application.state.auth_repo = SupabaseAuthRepository(
        supabase_url=active_settings.SUPABASE_URL,
        publishable_key=active_settings.SUPABASE_PUBLISHABLE_KEY,
        secret_key=active_settings.SUPABASE_SECRET_KEY,
    )
    application.state.token_service = TokenService(
        SupabaseTokenStore(
            supabase_url=active_settings.SUPABASE_URL,
            secret_key=active_settings.SUPABASE_SECRET_KEY,
        )
    )
    application.state.storage_service = SupabaseStorageService(
        supabase_url=active_settings.SUPABASE_URL,
        secret_key=active_settings.SUPABASE_SECRET_KEY,
        bucket=active_settings.SUPABASE_TEMP_BUCKET,
    )
    application.state.analysis_repo = SupabaseAnalysisRepository(
        supabase_url=active_settings.SUPABASE_URL,
        secret_key=active_settings.SUPABASE_SECRET_KEY,
    )
    application.state.payment_repo = SupabasePaymentRepository(
        supabase_url=active_settings.SUPABASE_URL,
        secret_key=active_settings.SUPABASE_SECRET_KEY,
    )
    application.state.offer_status = OfferStatus()
    application.state.admin_repo = SupabaseAdminRepository(
        supabase_url=active_settings.SUPABASE_URL,
        secret_key=active_settings.SUPABASE_SECRET_KEY,
    )
    application.state.report_repo = SupabaseSavedReportRepository(
        supabase_url=active_settings.SUPABASE_URL,
        secret_key=active_settings.SUPABASE_SECRET_KEY,
    )
    application.state.retention_repo = SupabaseRetentionRepository(
        supabase_url=active_settings.SUPABASE_URL,
        secret_key=active_settings.SUPABASE_SECRET_KEY,
    )
    application.state.rate_limiter = RateLimiter()
    application.state.email_provider = build_email_provider(active_settings)
    application.state.outbox_service = build_outbox_service(
        active_settings, application.state.email_provider
    )

    application.add_middleware(
        BodyLimitMiddleware,
        max_mb=int(get_limits()["max_request_mb"]),
        max_upload_mb=active_settings.MAX_UPLOAD_MB,
    )

    @application.middleware("http")
    async def add_security_headers(request: Request, call_next):
        try:
            response = await call_next(request)
        except Exception as exc:
            response = unexpected_error_response(exc)
        response.headers.setdefault("Strict-Transport-Security", "max-age=31536000")
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        response.headers.setdefault("Cache-Control", "no-store")
        return response

    # Added last so that every reply passes through it, errors included: without its
    # headers the browser hides the reply and reports a connection problem.
    application.add_middleware(
        CORSMiddleware,
        allow_origins=active_settings.cors_origins_list,
        allow_methods=["GET", "POST", "PATCH"],
        allow_headers=["Authorization", "Content-Type", "Idempotency-Key"],
    )

    register_error_handlers(application)
    application.include_router(profile_router)
    application.include_router(analyses_router)
    application.include_router(predictions_router)
    application.include_router(history_router)
    application.include_router(payments_router)
    application.include_router(contact_router)
    application.include_router(admin_router)
    application.include_router(internal_router)

    @application.get("/api/v1/health", response_model=HealthResponse)
    def health() -> HealthResponse:
        return HealthResponse(status="ok")

    return application


app = create_app()
