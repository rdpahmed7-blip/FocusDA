import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import Settings, get_settings
from app.core.errors import register_error_handlers
from app.schemas.health import HealthResponse


def create_app(settings: Settings | None = None) -> FastAPI:
    active_settings = settings if settings is not None else get_settings()
    logging.basicConfig(level=active_settings.LOG_LEVEL)

    application = FastAPI(title="FocusDA API")
    application.add_middleware(
        CORSMiddleware,
        allow_origins=active_settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    register_error_handlers(application)

    @application.get("/api/v1/health", response_model=HealthResponse)
    def health() -> HealthResponse:
        return HealthResponse(status="ok")

    return application


app = create_app()
