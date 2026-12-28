import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.admin import router as admin_router
from app.api.analyses import router as analyses_router
from app.api.history import router as history_router
from app.api.payments import router as payments_router
from app.api.predictions import router as predictions_router
from app.api.profile import router as profile_router
from app.config import Settings, get_settings
from app.core.auth import JwksTokenVerifier, SupabaseAuthRepository
from app.core.errors import register_error_handlers
from app.schemas.health import HealthResponse
from app.services.admin import SupabaseAdminRepository, SupabaseSavedReportRepository
from app.services.email import (
    ConsoleEmailProvider,
    EmailOutboxService,
    EmailProvider,
    ResendEmailProvider,
    SupabaseOutboxRepository,
)
from app.services.payments import SupabasePaymentRepository
from app.services.storage import SupabaseAnalysisRepository, SupabaseStorageService
from app.services.tokens import SupabaseTokenStore, TokenService


def create_app(settings: Settings | None = None) -> FastAPI:
    active_settings = settings if settings is not None else get_settings()
    logging.basicConfig(level=active_settings.LOG_LEVEL)

    application = FastAPI(title="FocusDA API")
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
    application.state.admin_repo = SupabaseAdminRepository(
        supabase_url=active_settings.SUPABASE_URL,
        secret_key=active_settings.SUPABASE_SECRET_KEY,
    )
    application.state.report_repo = SupabaseSavedReportRepository(
        supabase_url=active_settings.SUPABASE_URL,
        secret_key=active_settings.SUPABASE_SECRET_KEY,
    )
    email_provider: EmailProvider = (
        ResendEmailProvider(
            api_key=active_settings.EMAIL_API_KEY,
            sender=active_settings.EMAIL_FROM,
            timeout_seconds=float(active_settings.EMAIL_TIMEOUT_SECONDS),
        )
        if active_settings.EMAIL_PROVIDER == "resend"
        else ConsoleEmailProvider()
    )
    application.state.outbox_service = EmailOutboxService(
        repo=SupabaseOutboxRepository(
            supabase_url=active_settings.SUPABASE_URL,
            secret_key=active_settings.SUPABASE_SECRET_KEY,
        ),
        provider=email_provider,
        reply_to=active_settings.EMAIL_REPLY_TO,
    )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=active_settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    register_error_handlers(application)
    application.include_router(profile_router)
    application.include_router(analyses_router)
    application.include_router(predictions_router)
    application.include_router(history_router)
    application.include_router(payments_router)
    application.include_router(admin_router)

    @application.get("/api/v1/health", response_model=HealthResponse)
    def health() -> HealthResponse:
        return HealthResponse(status="ok")

    return application


app = create_app()
