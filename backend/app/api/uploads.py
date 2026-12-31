from collections.abc import AsyncIterator

from fastapi import Depends, Request
from starlette.datastructures import FormData, UploadFile

from app.core.auth import AuthenticatedUser
from app.core.errors import AppError
from app.core.in_progress import InProgress
from app.core.roles import require_verified_user

_uploading = InProgress()


async def upload_form(
    request: Request,
    user: AuthenticatedUser = Depends(require_verified_user),  # noqa: B008
) -> AsyncIterator[FormData]:
    """Read the form only after the login check; a declared `File` is read before it."""
    still_running = AppError(
        409,
        "UPLOAD_IN_PROGRESS",
        "Another upload is still running.",
        "Wait until it finishes, then try again.",
    )
    # Parallel uploads would all pass the daily limit check together.
    with _uploading.hold(user.id, still_running):
        async with request.form(max_files=1, max_fields=1) as form:
            yield form


def _missing_field_error() -> AppError:
    return AppError(
        422, "VALIDATION_ERROR", "Field required", "Check the request fields and try again."
    )


def form_file(form: FormData) -> UploadFile:
    file = form.get("file")
    if not isinstance(file, UploadFile):
        raise _missing_field_error()
    return file


def form_text(form: FormData, name: str) -> str:
    value = form.get(name)
    if not isinstance(value, str):
        raise _missing_field_error()
    return value
