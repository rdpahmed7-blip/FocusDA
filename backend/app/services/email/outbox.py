import html
import json
from datetime import UTC, datetime, timedelta
from functools import lru_cache
from pathlib import Path
from string import Template
from typing import Any, Protocol
from uuid import uuid4

import httpx

from app.services.email.base import EmailProvider

EMAIL_SUBJECTS_PATH = (
    Path(__file__).resolve().parents[4] / "shared" / "content" / "email_subjects.json"
)
EMAIL_TEMPLATES_DIR = Path(__file__).resolve().parents[2] / "templates" / "email"
RETRY_MINUTES = (1, 5, 15)


@lru_cache(maxsize=1)
def load_email_subjects() -> dict[str, str]:
    with EMAIL_SUBJECTS_PATH.open("r", encoding="utf-8") as handle:
        return json.load(handle)


def render_email_template(
    template_name: str,
    context: dict[str, Any] | None = None,
) -> tuple[str, str]:
    """Render HTML (escaped) and plain-text email templates from app/templates/email/."""
    ctx = context or {}
    html_ctx = {k: html.escape(str(v)) for k, v in ctx.items()}
    text_ctx = {k: str(v) for k, v in ctx.items()}
    html_path = EMAIL_TEMPLATES_DIR / f"{template_name}.html"
    txt_path = EMAIL_TEMPLATES_DIR / f"{template_name}.txt"
    html_body = Template(html_path.read_text(encoding="utf-8")).safe_substitute(html_ctx)
    text_body = Template(txt_path.read_text(encoding="utf-8")).safe_substitute(text_ctx)
    return html_body, text_body


class OutboxRepository(Protocol):
    def enqueue(
        self,
        *,
        template: str,
        recipient: str,
        idempotency_key: str,
    ) -> dict[str, Any]: ...

    def mark_sent(self, outbox_id: str, provider_message_id: str | None) -> None: ...

    def mark_retry(
        self, outbox_id: str, attempts: int, next_attempt_at: datetime, error: str
    ) -> None: ...


class SupabaseOutboxRepository:
    def __init__(
        self,
        supabase_url: str,
        secret_key: str,
        timeout_seconds: float = 10.0,
        client: httpx.Client | None = None,
    ) -> None:
        self._base_url = supabase_url.rstrip("/")
        self._headers = {
            "apikey": secret_key,
            "Authorization": f"Bearer {secret_key}",
            "Content-Type": "application/json",
        }
        self._timeout = timeout_seconds
        self._client = client

    def _request(
        self,
        method: str,
        path: str,
        headers: dict[str, str],
        json_body: dict[str, Any] | None = None,
        params: dict[str, str] | None = None,
    ) -> httpx.Response:
        url = f"{self._base_url}{path}"
        if self._client is not None:
            return self._client.request(method, url, headers=headers, json=json_body, params=params)
        with httpx.Client(timeout=self._timeout) as client:
            return client.request(method, url, headers=headers, json=json_body, params=params)

    def enqueue(
        self,
        *,
        template: str,
        recipient: str,
        idempotency_key: str,
    ) -> dict[str, Any]:
        resp = self._request(
            "GET",
            "/rest/v1/email_outbox",
            headers=self._headers,
            params={"idempotency_key": f"eq.{idempotency_key}", "select": "*", "limit": "1"},
        )
        resp.raise_for_status()
        existing = resp.json()
        if existing:
            return existing[0]

        payload = {
            "id": str(uuid4()),
            "template": template,
            "recipient": recipient,
            "status": "pending",
            "attempts": 0,
            "next_attempt_at": datetime.now(UTC).isoformat(),
            "idempotency_key": idempotency_key,
        }
        insert_resp = self._request(
            "POST",
            "/rest/v1/email_outbox",
            headers={**self._headers, "Prefer": "return=representation"},
            json_body=payload,
        )
        insert_resp.raise_for_status()
        rows = insert_resp.json()
        return rows[0] if rows else payload

    def mark_sent(self, outbox_id: str, provider_message_id: str | None) -> None:
        resp = self._request(
            "PATCH",
            "/rest/v1/email_outbox",
            headers=self._headers,
            params={"id": f"eq.{outbox_id}"},
            json_body={
                "status": "sent",
                "provider_message_id": provider_message_id,
                "sent_at": datetime.now(UTC).isoformat(),
            },
        )
        resp.raise_for_status()

    def mark_retry(
        self, outbox_id: str, attempts: int, next_attempt_at: datetime, error: str
    ) -> None:
        status = "failed" if attempts >= len(RETRY_MINUTES) else "pending"
        resp = self._request(
            "PATCH",
            "/rest/v1/email_outbox",
            headers=self._headers,
            params={"id": f"eq.{outbox_id}"},
            json_body={
                "status": status,
                "attempts": attempts,
                "next_attempt_at": next_attempt_at.isoformat(),
                "error": error[:500],
            },
        )
        resp.raise_for_status()


class EmailOutboxService:
    """Enqueues and dispatches transactional emails with idempotency and backoff."""

    def __init__(
        self,
        repo: OutboxRepository,
        provider: EmailProvider,
        reply_to: str | None = None,
    ) -> None:
        self._repo = repo
        self._provider = provider
        self._reply_to = reply_to

    def send_templated(
        self,
        *,
        template: str,
        recipient: str,
        idempotency_key: str,
        html: str,
        text: str,
    ) -> dict[str, Any]:
        row = self._repo.enqueue(
            template=template,
            recipient=recipient,
            idempotency_key=idempotency_key,
        )
        if row.get("status") == "sent":
            return row

        subjects = load_email_subjects()
        subject = subjects.get(template, "FocusDA Notification")
        try:
            msg_id = self._provider.send(
                to=recipient,
                subject=subject,
                html=html,
                text=text,
                reply_to=self._reply_to,
            )
            self._repo.mark_sent(str(row["id"]), msg_id)
            row["status"] = "sent"
            row["provider_message_id"] = msg_id
        except Exception as exc:
            attempts = int(row.get("attempts", 0)) + 1
            delay_min = RETRY_MINUTES[min(attempts - 1, len(RETRY_MINUTES) - 1)]
            next_at = datetime.now(UTC) + timedelta(minutes=delay_min)
            self._repo.mark_retry(str(row["id"]), attempts, next_at, type(exc).__name__)
            row["attempts"] = attempts
        return row
