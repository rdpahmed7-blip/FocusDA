import logging
import os

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app

TEAM = "team@example.com"
MESSAGE = {"name": "Sara", "email": "sara@example.com", "message": "Hello <b>team</b>"}


class RecordingProvider:
    def __init__(self, error: Exception | None = None) -> None:
        self.sent: list[dict] = []
        self._error = error

    def send(self, **email) -> str:
        if self._error:
            raise self._error
        self.sent.append(email)
        return "message-id"


def make_client(provider: RecordingProvider, recipient: str | None = TEAM) -> TestClient:
    settings = Settings(_env_file=None, **{**os.environ, "CONTACT_EMAIL": recipient})
    app = create_app(settings)
    app.state.email_provider = provider
    return TestClient(app)


def test_message_reaches_the_team_with_replies_to_the_visitor():
    provider = RecordingProvider()
    response = make_client(provider).post("/api/v1/contact", json=MESSAGE)
    assert response.status_code == 200
    [email] = provider.sent
    assert email["to"] == TEAM
    assert email["reply_to"] == MESSAGE["email"]
    assert email["subject"] == "New FocusDA contact message"
    assert "Hello &lt;b&gt;team&lt;/b&gt;" in email["html"]
    assert MESSAGE["message"] in email["text"]


@pytest.mark.parametrize(
    "change",
    [
        {"name": "  "},
        {"message": ""},
        {"email": "not-an-email"},
        {"email": "a@example.com\nBcc: b@example.com"},
        {"message": "x" * 2001},
        {"extra": "field"},
    ],
)
def test_invalid_messages_are_refused(change):
    provider = RecordingProvider()
    response = make_client(provider).post("/api/v1/contact", json={**MESSAGE, **change})
    assert response.status_code == 422
    assert provider.sent == []


@pytest.mark.parametrize(
    ("provider", "recipient"),
    [(RecordingProvider(RuntimeError("sara@example.com")), TEAM), (RecordingProvider(), None)],
)
def test_a_message_that_was_not_sent_is_reported_without_personal_data(provider, recipient, caplog):
    with caplog.at_level(logging.INFO):
        response = make_client(provider, recipient).post("/api/v1/contact", json=MESSAGE)
    assert response.status_code == 502
    assert response.json()["code"] == "CONTACT_NOT_SENT"
    assert MESSAGE["email"] not in caplog.text
    assert MESSAGE["message"] not in caplog.text


def test_one_sender_and_all_senders_together_are_limited():
    client = make_client(RecordingProvider())
    same = [client.post("/api/v1/contact", json=MESSAGE).status_code for _ in range(4)]
    assert same == [200, 200, 200, 429]
    others = [
        client.post(
            "/api/v1/contact",
            json={**MESSAGE, "email": f"visitor{n}@example.com"},
            headers={"CF-Connecting-IP": f"192.0.2.{n}"},
        ).status_code
        for n in range(28)
    ]
    assert others == [200] * 27 + [429]
