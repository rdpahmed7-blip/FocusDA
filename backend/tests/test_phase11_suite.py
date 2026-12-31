import json
from datetime import UTC, datetime, timedelta
from uuid import uuid4

import httpx

from app.services.email.outbox import (
    EmailOutboxService,
    SupabaseOutboxRepository,
    render_email_template,
)
from app.services.notifications import retry_due_emails
from app.services.payment_review import list_flagged_requests
from app.services.plans import get_plan_limits
from tests.test_phase8_api import _build_client, _FakeOutboxRepo


def test_repeat_and_foreign_transaction_ids() -> None:
    user_a_client, _, deps = _build_client(plan="free")
    shared_payment_repo = deps["payment_repo"]

    # User A submits TX-9001
    r1 = user_a_client.post(
        "/api/v1/payments",
        headers={"Authorization": "Bearer t"},
        json={"name": "User A", "amount": 1500, "transaction_id": "TX-9001"},
    )
    assert r1.status_code == 201

    # User A repeats TX-9001 -> 409
    r2 = user_a_client.post(
        "/api/v1/payments",
        headers={"Authorization": "Bearer t"},
        json={"name": "User A", "amount": 1500, "transaction_id": "TX-9001"},
    )
    assert r2.status_code == 409
    assert r2.json()["code"] == "DUPLICATE_TRANSACTION_ID"

    # User B submits the same foreign TX-9001 -> 201, and only the admin sees the flag
    user_b_client, _, _ = _build_client(plan="free")
    user_b_client.app.state.payment_repo = shared_payment_repo
    r3 = user_b_client.post(
        "/api/v1/payments",
        headers={"Authorization": "Bearer t"},
        json={"name": "User B", "amount": 1500, "transaction_id": "TX-9001"},
    )
    assert r3.status_code == 201
    assert r3.json().keys() == {"id", "status", "amount", "transaction_id", "created_at"}
    rows = list_flagged_requests(shared_payment_repo, {})
    assert [row["duplicate_transaction_id"] for row in rows] == [True, True]


def test_single_approval_premium_upgrade_and_expiry() -> None:
    admin_client, _, deps = _build_client(role="admin", aal="aal2")
    buyer_id = uuid4()
    deps["admin_repo"].emails[str(buyer_id)] = "buyer@example.com"

    payment = deps["payment_repo"].create_request(
        user_id=buyer_id,
        name="Buyer",
        amount=1500,
        transaction_id="TX-APP-1",
    )
    pid = payment["id"]

    # First approval succeeds and upgrades to premium for 30 days
    ok = admin_client.post(
        f"/api/v1/admin/payments/{pid}/approve",
        headers={"Authorization": "Bearer t"},
    )
    assert ok.status_code == 200
    assert ok.json()["status"] == "approved"
    profile = deps["admin_repo"].profiles[str(buyer_id)]
    assert profile["plan"] == "premium"
    premium_until = datetime.fromisoformat(profile["premium_until"])
    assert premium_until > datetime.now(UTC) + timedelta(days=29)

    # Second approval of the same request is rejected (single approval)
    again = admin_client.post(
        f"/api/v1/admin/payments/{pid}/approve",
        headers={"Authorization": "Bearer t"},
    )
    assert again.status_code == 409
    assert again.json()["code"] == "ALREADY_REVIEWED"

    # Active premium limits vs expired premium limits
    active_limits = get_plan_limits("premium", premium_until)
    assert active_limits.name == "premium"
    assert active_limits.tokens_per_24h == 300
    assert active_limits.history_enabled is True

    expired_until = datetime.now(UTC) - timedelta(minutes=5)
    expired_limits = get_plan_limits("premium", expired_until)
    assert expired_limits.name == "free"
    assert expired_limits.tokens_per_24h == 40
    assert expired_limits.history_enabled is False

    # Expired premium user cannot list history
    expired_client, _, _ = _build_client(plan="premium", premium_until=expired_until)
    hist_resp = expired_client.get("/api/v1/history", headers={"Authorization": "Bearer t"})
    assert hist_resp.status_code == 403
    assert hist_resp.json()["code"] == "HISTORY_PREMIUM_ONLY"


def test_free_user_cannot_list_history() -> None:
    free_client, _, _ = _build_client(plan="free")
    r1 = free_client.get("/api/v1/history", headers={"Authorization": "Bearer t"})
    assert r1.status_code == 403
    assert r1.json()["code"] == "HISTORY_PREMIUM_ONLY"

    r2 = free_client.get(f"/api/v1/history/{uuid4()}", headers={"Authorization": "Bearer t"})
    assert r2.status_code == 403
    assert r2.json()["code"] == "HISTORY_PREMIUM_ONLY"


def test_every_admin_action_audited() -> None:
    admin_client, _, deps = _build_client(role="admin", aal="aal2")
    u1, u2 = uuid4(), uuid4()
    deps["admin_repo"].emails[str(u1)] = "u1@example.com"
    deps["admin_repo"].emails[str(u2)] = "u2@example.com"

    p_app = deps["payment_repo"].create_request(
        user_id=u1, name="U1", amount=1500, transaction_id="TX-A1"
    )
    p_rej = deps["payment_repo"].create_request(
        user_id=u2, name="U2", amount=1500, transaction_id="TX-R1"
    )

    assert (
        admin_client.post(
            f"/api/v1/admin/payments/{p_app['id']}/approve", headers={"Authorization": "Bearer t"}
        ).status_code
        == 200
    )
    assert (
        admin_client.post(
            f"/api/v1/admin/payments/{p_rej['id']}/reject",
            headers={"Authorization": "Bearer t"},
            json={"reason": "ID mismatch"},
        ).status_code
        == 200
    )
    assert (
        admin_client.post(
            f"/api/v1/admin/users/{u1}/suspend", headers={"Authorization": "Bearer t"}
        ).status_code
        == 200
    )
    assert (
        admin_client.post(
            f"/api/v1/admin/users/{u1}/downgrade", headers={"Authorization": "Bearer t"}
        ).status_code
        == 200
    )
    assert (
        admin_client.post(
            "/api/v1/admin/tokens/grant",
            headers={"Authorization": "Bearer t", "Idempotency-Key": "grant"},
            json={"user_id": str(u1), "amount": 50, "reason": "Compensation"},
        ).status_code
        == 200
    )

    actions = [row["action"] for row in deps["admin_repo"].list_audit_log()]
    assert actions == [
        "payment_approved",
        "payment_rejected",
        "user_suspended",
        "user_downgraded",
        "tokens_granted",
    ]


class _FlakyProvider:
    def __init__(self, fail_times: int) -> None:
        self.fail_times = fail_times
        self.sent_calls = 0

    def send(
        self,
        to: str,
        subject: str,
        html: str,
        text: str,
        reply_to: str | None = None,
    ) -> str | None:
        self.sent_calls += 1
        if self.sent_calls <= self.fail_times:
            raise RuntimeError("Temporary provider error")
        return f"msg-{self.sent_calls}"


def test_email_retry_without_double_send_and_template_escaping() -> None:
    html_body, text_body = render_email_template(
        "payment_rejected",
        {"reason": "<script>alert(1)</script>", "site_url": "https://example.com"},
    )
    assert "&lt;script&gt;" in html_body
    assert "<script>" not in html_body
    assert "<script>alert(1)</script>" in text_body

    repo = _FakeOutboxRepo()
    provider = _FlakyProvider(fail_times=2)
    svc = EmailOutboxService(repo=repo, provider=provider)

    # Attempt 1 fails -> attempts=1, status=pending
    r1 = svc.send_templated(
        template="payment_approved",
        recipient="user@example.com",
        idempotency_key="k-email-1",
        html="<p>ok</p>",
        text="ok",
    )
    assert r1["status"] == "pending"
    assert r1["attempts"] == 1

    # Attempt 2 fails -> attempts=2, status=pending
    r2 = svc.send_templated(
        template="payment_approved",
        recipient="user@example.com",
        idempotency_key="k-email-1",
        html="<p>ok</p>",
        text="ok",
    )
    assert r2["status"] == "pending"
    assert r2["attempts"] == 2

    # Attempt 3 succeeds -> status=sent
    r3 = svc.send_templated(
        template="payment_approved",
        recipient="user@example.com",
        idempotency_key="k-email-1",
        html="<p>ok</p>",
        text="ok",
    )
    assert r3["status"] == "sent"
    assert r3["provider_message_id"] == "msg-3"
    assert provider.sent_calls == 3

    # Attempt 4 with same idempotency_key does NOT send again
    r4 = svc.send_templated(
        template="payment_approved",
        recipient="user@example.com",
        idempotency_key="k-email-1",
        html="<p>ok</p>",
        text="ok",
    )
    assert r4["status"] == "sent"
    assert provider.sent_calls == 3


def test_failed_payment_email_is_resent_by_cleanup_job() -> None:
    client, _, deps = _build_client(role="admin", aal="aal2")
    buyer = uuid4()
    deps["admin_repo"].emails[str(buyer)] = "buyer@example.com"
    service = EmailOutboxService(repo=deps["outbox_repo"], provider=_FlakyProvider(fail_times=1))
    client.app.state.outbox_service = service
    payment = deps["payment_repo"].create_request(
        user_id=buyer, name="Buyer", amount=2999, transaction_id="TX-E"
    )
    client.post(
        f"/api/v1/admin/payments/{payment['id']}/reject",
        headers={"Authorization": "Bearer t"},
        json={"reason": "No match"},
    )
    row = next(iter(deps["outbox_repo"].rows.values()))
    assert (row["status"], row["attempts"]) == ("pending", 1)

    state = client.app.state
    args = (service, state.payment_repo, state.auth_repo, state.settings)
    assert retry_due_emails(*args) == 0
    assert retry_due_emails(*args, now=datetime.now(UTC) + timedelta(hours=1)) == 1
    assert row["status"] == "sent"


def test_outbox_fails_after_three_retries() -> None:
    statuses: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        statuses.append(json.loads(request.content)["status"])
        return httpx.Response(204)

    repo = SupabaseOutboxRepository(
        "https://example.supabase.co",
        "secret",
        client=httpx.Client(transport=httpx.MockTransport(handler)),
    )
    for attempts in range(1, 5):
        repo.mark_retry("row", attempts, datetime.now(UTC), "RuntimeError")
    assert statuses == ["pending", "pending", "pending", "failed"]
