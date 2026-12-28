from typing import Protocol


class EmailProvider(Protocol):
    def send(
        self,
        to: str,
        subject: str,
        html: str,
        text: str,
        reply_to: str | None = None,
    ) -> str | None: ...
