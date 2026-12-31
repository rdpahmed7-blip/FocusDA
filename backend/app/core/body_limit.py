from starlette.datastructures import Headers
from starlette.exceptions import HTTPException
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.core.errors import error_response
from app.ml.loader import file_too_large_error

BYTES_PER_MB = 1024 * 1024
TOO_LARGE_MESSAGE = "This request is too large."


class BodyLimitMiddleware:
    """Stop reading oversized requests, which would otherwise fill the memory or the disk."""

    def __init__(self, app: ASGIApp, *, max_mb: int, max_upload_mb: int) -> None:
        self._app = app
        self._max_upload_mb = max_upload_mb
        self._max_bytes = max_mb * BYTES_PER_MB
        # The form around a file of the largest allowed size needs some room.
        self._max_upload_bytes = (max_upload_mb + max_mb) * BYTES_PER_MB

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self._app(scope, receive, send)
            return

        headers = Headers(scope=scope)
        is_form = headers.get("content-type", "").lower().startswith("multipart/form-data")
        limit = self._max_upload_bytes if is_form else self._max_bytes
        length = headers.get("content-length", "")
        if length.isdecimal() and int(length) > limit:
            if is_form:
                error = file_too_large_error(int(length), self._max_upload_mb)
                response = error_response(error.status_code, error.code, error.message, error.fix)
            else:
                response = error_response(
                    413, "REQUEST_TOO_LARGE", TOO_LARGE_MESSAGE, "Send less data and try again."
                )
            await response(scope, receive, send)
            return

        received = 0

        async def limited_receive() -> Message:
            nonlocal received
            message = await receive()
            received += len(message.get("body", b""))
            if received > limit:
                raise HTTPException(413, TOO_LARGE_MESSAGE)
            return message

        await self._app(scope, limited_receive, send)
