import logging
from traceback import extract_tb
from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.ml.formulas.errors import FormulaError

logger = logging.getLogger(__name__)


class AppError(Exception):
    def __init__(
        self,
        status_code: int,
        code: str,
        message: str,
        fix: str,
        extra: dict[str, Any] | None = None,
        headers: dict[str, str] | None = None,
    ) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message
        self.fix = fix
        self.extra = extra
        self.headers = headers


def error_response(
    status_code: int,
    code: str,
    message: str,
    fix: str,
    extra: dict[str, Any] | None = None,
    headers: dict[str, str] | None = None,
) -> JSONResponse:
    content: dict[str, Any] = {"code": code, "message": message, "fix": fix}
    if extra:
        content.update(extra)
    return JSONResponse(status_code=status_code, content=content, headers=headers)


def unexpected_error_response(exc: Exception) -> JSONResponse:
    # Log only the type and code locations so request payloads and personal data stay out of logs.
    path = " > ".join(f"{frame.name}:{frame.lineno}" for frame in extract_tb(exc.__traceback__))
    logger.error("Unhandled exception: %s at %s", type(exc).__name__, path)
    return error_response(
        500,
        "INTERNAL_ERROR",
        "An unexpected error occurred.",
        "Please try again in a moment.",
    )


def register_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    async def handle_app_error(_request: Request, exc: AppError) -> JSONResponse:
        return error_response(
            exc.status_code, exc.code, exc.message, exc.fix, exc.extra, exc.headers
        )

    @app.exception_handler(StarletteHTTPException)
    async def handle_http_error(_request: Request, exc: StarletteHTTPException) -> JSONResponse:
        code = "NOT_FOUND" if exc.status_code == 404 else f"HTTP_{exc.status_code}"
        detail = exc.detail if isinstance(exc.detail, str) else "Request could not be completed."
        fix = (
            "Check the URL and try again."
            if exc.status_code == 404
            else "Review the request and try again."
        )
        return error_response(exc.status_code, code, detail, fix)

    @app.exception_handler(FormulaError)
    async def handle_formula_error(_request: Request, exc: FormulaError) -> JSONResponse:
        return error_response(
            400,
            "FORMULA_ERROR",
            f"{exc.code}: {exc.message}",
            "Fix the formula and try again.",
            extra={"formula_error": exc.code, "position": exc.position},
        )

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(
        _request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        first = exc.errors()[0] if exc.errors() else None
        message = first["msg"] if first else "Invalid request."
        return error_response(
            422,
            "VALIDATION_ERROR",
            message,
            "Check the request fields and try again.",
        )
