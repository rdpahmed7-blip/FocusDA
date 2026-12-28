from typing import Any

import httpx


class ResendEmailProvider:
    """HTTPS email sender using the Resend API."""

    def __init__(
        self,
        api_key: str,
        sender: str,
        timeout_seconds: float = 10.0,
        client: httpx.Client | None = None,
    ) -> None:
        self._api_key = api_key
        self._sender = sender
        self._timeout = timeout_seconds
        self._client = client

    def send(
        self,
        to: str,
        subject: str,
        html: str,
        text: str,
        reply_to: str | None = None,
    ) -> str | None:
        payload: dict[str, Any] = {
            "from": self._sender,
            "to": [to],
            "subject": subject,
            "html": html,
            "text": text,
        }
        if reply_to:
            payload["reply_to"] = reply_to

        headers = {
            "Authorization": f"Bearer {self._api_key}",
            "Content-Type": "application/json",
        }
        if self._client is not None:
            resp = self._client.post(
                "https://api.resend.com/emails", json=payload, headers=headers
            )
        else:
            with httpx.Client(timeout=self._timeout) as client:
                resp = client.post(
                    "https://api.resend.com/emails", json=payload, headers=headers
                )
        resp.raise_for_status()
        data = resp.json()
        return str(data["id"]) if "id" in data else None
