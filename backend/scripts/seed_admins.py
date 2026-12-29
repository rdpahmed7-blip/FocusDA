import argparse
import getpass
import sys
from typing import Any

import httpx

from app.config import get_settings
from app.services.email import EmailOutboxService, build_outbox_service
from app.services.email.outbox import render_email_template


def parse_admin_emails(raw: str | None) -> list[str]:
    if not raw:
        raise ValueError("ADMIN_SEED_EMAILS is required.")
    emails = [entry.strip().lower() for entry in raw.split(",") if entry.strip()]
    if len(emails) != 6:
        raise ValueError("ADMIN_SEED_EMAILS must contain exactly 6 email addresses.")
    if len(set(emails)) != len(emails):
        raise ValueError("ADMIN_SEED_EMAILS must not contain duplicate email addresses.")
    return emails


def _admin_headers(secret_key: str) -> dict[str, str]:
    return {
        "apikey": secret_key,
        "Authorization": f"Bearer {secret_key}",
        "Content-Type": "application/json",
    }


def _existing_admins(client: httpx.Client, base_url: str, headers: dict[str, str]) -> int:
    response = client.get(
        f"{base_url}/rest/v1/profiles",
        headers=headers,
        params={"role": "eq.admin", "select": "id"},
    )
    response.raise_for_status()
    return len(response.json())


def _find_user_id_by_email(
    client: httpx.Client,
    base_url: str,
    headers: dict[str, str],
    email: str,
) -> str | None:
    response = client.get(
        f"{base_url}/auth/v1/admin/users",
        headers=headers,
        params={"page": "1", "per_page": "1000"},
    )
    response.raise_for_status()
    users: list[dict[str, Any]] = response.json().get("users", [])
    for user in users:
        if str(user.get("email", "")).lower() == email:
            return str(user["id"])
    return None


def _send_welcome(outbox_service: EmailOutboxService, email: str, user_id: str, site: str) -> None:
    html_body, text_body = render_email_template("admin_welcome", {"site_url": site})
    outbox_service.send_templated(
        template="admin_welcome",
        recipient=email,
        idempotency_key=f"admin_welcome:{user_id}",
        html=html_body,
        text=text_body,
    )


def seed_admins(reset: bool = False) -> int:
    settings = get_settings()
    emails = parse_admin_emails(settings.ADMIN_SEED_EMAILS)
    password = getpass.getpass("Initial admin password: ")
    confirm = getpass.getpass("Confirm initial admin password: ")
    if password != confirm:
        raise ValueError("Passwords do not match.")
    if len(password) < settings.ADMIN_PASSWORD_MIN_LENGTH:
        raise ValueError(
            f"Password must be at least {settings.ADMIN_PASSWORD_MIN_LENGTH} characters."
        )

    base_url = settings.SUPABASE_URL.rstrip("/")
    headers = _admin_headers(settings.SUPABASE_SECRET_KEY)
    outbox_service = build_outbox_service(settings)

    with httpx.Client(timeout=15.0) as client:
        existing_count = _existing_admins(client, base_url, headers)
        if existing_count > 0 and not reset:
            raise RuntimeError("Admin accounts already exist. Re-run with --reset to update them.")

        seeded = 0
        for email in emails:
            user_id = _find_user_id_by_email(client, base_url, headers, email)
            if user_id is None:
                create_resp = client.post(
                    f"{base_url}/auth/v1/admin/users",
                    headers=headers,
                    json={"email": email, "password": password, "email_confirm": True},
                )
                create_resp.raise_for_status()
                user_id = str(create_resp.json()["id"])
                action = "admin_seeded"
            else:
                update_resp = client.put(
                    f"{base_url}/auth/v1/admin/users/{user_id}",
                    headers=headers,
                    json={"password": password, "email_confirm": True},
                )
                update_resp.raise_for_status()
                action = "admin_password_reset"

            upsert_headers = {**headers, "Prefer": "resolution=merge-duplicates"}
            profile_resp = client.post(
                f"{base_url}/rest/v1/profiles",
                headers=upsert_headers,
                json={
                    "id": user_id,
                    "role": "admin",
                    "status": "active",
                    "must_change_password": True,
                },
            )
            profile_resp.raise_for_status()

            audit_resp = client.post(
                f"{base_url}/rest/v1/admin_audit_log",
                headers=headers,
                json={
                    "admin_id": user_id,
                    "action": action,
                    "target_user": user_id,
                    "details": {"reset": reset},
                },
            )
            audit_resp.raise_for_status()
            if action == "admin_seeded":
                _send_welcome(outbox_service, email, user_id, settings.cors_origins_list[0])
            seeded += 1

    return seeded


def main() -> int:
    parser = argparse.ArgumentParser(description="Seed initial FocusDA admin accounts.")
    parser.add_argument("--reset", action="store_true", help="Reset existing admin passwords.")
    args = parser.parse_args()
    try:
        count = seed_admins(reset=args.reset)
    except (ValueError, RuntimeError, httpx.HTTPError) as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 1
    print(f"Seeded {count} admin accounts.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
