import contextlib
import threading
from collections.abc import AsyncIterator, Iterator
from uuid import UUID

from fastapi import Depends, Request
from starlette.datastructures import FormData, UploadFile

from app.core.auth import AuthenticatedUser
from app.core.errors import AppError
from app.core.roles import require_verified_user

_uploading: set[UUID] = set()
_uploading_guard = threading.Lock()


@contextlib.contextmanager
def _one_upload_at_a_time(user_id: UUID) -> Iterator[None]:
    """Refuse parallel uploads: together they would all pass the daily limit check."""
    with _uploading_guard:
        if user_id in _uploading:
            raise AppError(
                409,
                "UPLOAD_IN_PROGRESS",
                "Another upload is still running.",
                "Wait until it finishes, then try again.",
            )
        _uploading.add(user_id)
    try:
        yield
    finally:
        with _uploading_guard:
            _uploading.discard(user_id)


async def upload_form(
    request: Request,
    user: AuthenticatedUser = Depends(require_verified_user),  # noqa: B008
) -> AsyncIterator[FormData]:
    """Read the form only after the login check; a declared `File` is read before it."""
    with _one_upload_at_a_time(user.id):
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
