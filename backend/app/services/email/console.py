import logging
from uuid import uuid4

logger = logging.getLogger(__name__)


class ConsoleEmailProvider:
    """Development-only email provider that logs template delivery without PII."""

    def send(
        self,
        to: str,
        subject: str,
        html: str,
        text: str,
        reply_to: str | None = None,
    ) -> str | None:
        logger.info("Console email dispatched (subject=%s)", subject)
        return f"console-{uuid4()}"
