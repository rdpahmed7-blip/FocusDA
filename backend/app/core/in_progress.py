import contextlib
import threading
from collections.abc import Hashable, Iterator

from app.core.errors import AppError


class InProgress:
    """Remember which work is running, so that a parallel request for the same is refused."""

    def __init__(self) -> None:
        self._keys: set[Hashable] = set()
        self._guard = threading.Lock()

    @contextlib.contextmanager
    def hold(
        self,
        key: Hashable,
        taken: AppError,
        *,
        limit: int | None = None,
        full: AppError | None = None,
    ) -> Iterator[None]:
        with self._guard:
            if key in self._keys:
                raise taken
            if full is not None and limit is not None and len(self._keys) >= limit:
                raise full
            self._keys.add(key)
        try:
            yield
        finally:
            with self._guard:
                self._keys.discard(key)
