import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.analyses import router as analyses_router
from app.api.profile import router as profile_router
from app.config import Settings, get_settings
from app.core.auth import JwksTokenVerifier, SupabaseAuthRepository
from app.core.errors import register_error_handlers
from app.schemas.health import HealthResponse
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

    @application.get("/api/v1/health", response_model=HealthResponse)
    def health() -> HealthResponse:
        return HealthResponse(status="ok")

    return application


app = create_app()
