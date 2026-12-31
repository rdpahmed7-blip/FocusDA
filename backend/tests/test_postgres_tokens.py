import os
import threading
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any
from uuid import UUID, uuid4

import psycopg
import pytest
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb

from app.core.errors import AppError
from app.services.plans import get_limits
from app.services.tokens import UNIQUE_VIOLATION, TokenService

TEST_DATABASE_URL = os.environ.get("TEST_DATABASE_URL")
MIGRATIONS_DIR = Path(__file__).resolve().parents[2] / "supabase" / "migrations"

SUPABASE_STUBS_SQL = """
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then
    create role service_role nologin bypassrls;
  end if;
end $$;

create schema if not exists auth;
create table if not exists auth.users (
  id uuid primary key,
  email text,
  raw_user_meta_data jsonb,
  encrypted_password text
);
create or replace function auth.uid()
returns uuid
language sql
stable
as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
$$;

create schema if not exists storage;
create table if not exists storage.buckets (
  id text primary key,
  name text not null,
  public boolean not null default false
);
create table if not exists storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text references storage.buckets (id),
  name text
);
"""

pytestmark = pytest.mark.skipif(
    not TEST_DATABASE_URL,
    reason="TEST_DATABASE_URL is not set; real PostgreSQL tests run in CI.",
)


class _PostgresTokenStore:
    def __init__(self, dsn: str) -> None:
        self._dsn = dsn

    def _call(self, query: str, params: tuple[Any, ...]) -> list[dict[str, Any]]:
        with (
            psycopg.connect(self._dsn, row_factory=dict_row, autocommit=True) as conn,
            conn.cursor() as cur,
        ):
            cur.execute(query, params)
            return list(cur.fetchall())

    def get_balance(
        self, user_id: UUID, free_allowance: int, premium_allowance: int, window_hours: int
    ) -> dict[str, Any] | None:
        rows = self._call(
            "select * from get_token_balance(%s, %s, %s, %s)",
            (user_id, free_allowance, premium_allowance, window_hours),
        )
        return rows[0] if rows else None

    def consume_tokens(
        self,
        user_id: UUID,
        cost: int,
        idempotency_key: str,
        reason: str,
        analysis_id: UUID | None,
        free_allowance: int,
        premium_allowance: int,
        window_hours: int,
    ) -> dict[str, Any]:
        rows = self._call(
            "select * from consume_tokens(%s, %s, %s, %s, %s, %s, %s, %s)",
            (
                user_id,
                cost,
                idempotency_key,
                reason,
                analysis_id,
                free_allowance,
                premium_allowance,
                window_hours,
            ),
        )
        return rows[0]

    def refund_tokens(
        self,
        user_id: UUID,
        debit_id: UUID,
        idempotency_key: str,
        reason: str,
        note: str | None,
        free_allowance: int,
        premium_allowance: int,
        window_hours: int,
    ) -> dict[str, Any]:
        rows = self._call(
            "select * from refund_tokens(%s, %s, %s, %s, %s, %s, %s, %s)",
            (
                user_id,
                debit_id,
                idempotency_key,
                reason,
                note,
                free_allowance,
                premium_allowance,
                window_hours,
            ),
        )
        return rows[0]

    def count_recent_analyses(self, user_id: UUID, window_hours: int) -> dict[str, Any]:
        rows = self._call(
            "select * from count_recent_analyses(%s, %s)",
            (user_id, window_hours),
        )
        return rows[0]


@pytest.fixture(scope="module")
def pg_dsn() -> str:
    assert TEST_DATABASE_URL is not None
    with psycopg.connect(TEST_DATABASE_URL, autocommit=True) as conn, conn.cursor() as cur:
        cur.execute(SUPABASE_STUBS_SQL)
        for migration in sorted(MIGRATIONS_DIR.glob("*.sql")):
            cur.execute(migration.read_text(encoding="utf-8"))
    return TEST_DATABASE_URL


def _create_user(
    dsn: str,
    plan: str = "free",
    premium_until: datetime | None = None,
    status: str = "active",
) -> UUID:
    user_id = uuid4()
    with psycopg.connect(dsn, autocommit=True) as conn, conn.cursor() as cur:
        cur.execute(
            "insert into auth.users (id, email) values (%s, %s)",
            (user_id, f"{user_id}@example.com"),
        )
        cur.execute(
            "update profiles set plan = %s, premium_until = %s, status = %s where id = %s",
            (plan, premium_until, status, user_id),
        )
    return user_id


def test_rls_enabled_and_private_bucket_configured(pg_dsn: str) -> None:
    expected_tables = {
        "profiles",
        "analyses",
        "lookup_tables",
        "token_ledger",
        "saved_reports",
        "payment_requests",
        "admin_audit_log",
        "email_outbox",
    }
    with (
        psycopg.connect(pg_dsn, row_factory=dict_row, autocommit=True) as conn,
        conn.cursor() as cur,
    ):
        cur.execute(
            """
            select relname, relrowsecurity
            from pg_class
            join pg_namespace on pg_namespace.oid = pg_class.relnamespace
            where pg_namespace.nspname = 'public'
              and relname = any(%s)
            """,
            (list(expected_tables),),
        )
        rows = {row["relname"]: row["relrowsecurity"] for row in cur.fetchall()}
        assert set(rows.keys()) == expected_tables
        assert all(rows.values())

        cur.execute("select id, public from storage.buckets where id = 'focusda-temp'")
        bucket = cur.fetchone()
        assert bucket is not None
        assert bucket["public"] is False


def test_signup_creates_profile_without_trusting_metadata(pg_dsn: str) -> None:
    user_id = uuid4()
    metadata = {
        "name": "Aisha Khan",
        "phone": "0300 1234567",
        "organization": "KU",
        "job_role": "Analyst",
        "role": "admin",
        "plan": "premium",
    }
    with (
        psycopg.connect(pg_dsn, row_factory=dict_row, autocommit=True) as conn,
        conn.cursor() as cur,
    ):
        cur.execute(
            "insert into auth.users (id, email, raw_user_meta_data) values (%s, %s, %s)",
            (user_id, f"{user_id}@example.com", Jsonb(metadata)),
        )
        cur.execute("select * from profiles where id = %s", (user_id,))
        profile = cur.fetchone()
    assert profile["name"] == "Aisha Khan"
    assert profile["job_role"] == "Analyst"
    assert (profile["role"], profile["plan"], profile["status"]) == ("user", "free", "active")


def test_signup_details_are_shortened(pg_dsn: str) -> None:
    user_id = uuid4()
    fields = ("name", "phone", "organization", "job_role")
    with psycopg.connect(pg_dsn, autocommit=True) as conn, conn.cursor() as cur:
        cur.execute(
            "insert into auth.users (id, email, raw_user_meta_data) values (%s, %s, %s)",
            (user_id, f"{user_id}@example.com", Jsonb(dict.fromkeys(fields, "x" * 5000))),
        )
        cur.execute(f"select {', '.join(fields)} from profiles where id = %s", (user_id,))
        limit = int(get_limits()["profile_field_max_length"])
        assert cur.fetchone() == ("x" * limit,) * 4


def test_every_password_change_is_noted(pg_dsn: str) -> None:
    user_id = _create_user(pg_dsn)
    with psycopg.connect(pg_dsn, autocommit=True) as conn, conn.cursor() as cur:

        def changed_at_after(statement: str) -> datetime | None:
            cur.execute(statement, (user_id,))
            cur.execute("select password_changed_at from profiles where id = %s", (user_id,))
            return cur.fetchone()[0]

        assert changed_at_after("update auth.users set email = 'new' where id = %s") is None
        first = changed_at_after("update auth.users set encrypted_password = 'a' where id = %s")
        assert first is not None
        same = changed_at_after("update auth.users set encrypted_password = 'a' where id = %s")
        assert same == first
        second = changed_at_after("update auth.users set encrypted_password = 'b' where id = %s")
        assert second > first


def test_admin_analytics_counts_activity_and_revenue(pg_dsn: str) -> None:
    user_id = _create_user(pg_dsn)
    with (
        psycopg.connect(pg_dsn, row_factory=dict_row, autocommit=True) as conn,
        conn.cursor() as cur,
    ):
        cur.execute("select admin_analytics('Asia/Karachi', 7) as summary")
        before = cur.fetchone()["summary"]
        cur.execute(
            "insert into analyses (user_id, status, expires_at) values (%s, 'ready', now())",
            (user_id,),
        )
        cur.execute(
            """
            insert into payment_requests
              (user_id, name, amount, transaction_id, status, reviewed_at)
            values (%s, 'Aisha', 2999, 'TX-PG', 'approved', now())
            """,
            (user_id,),
        )
        cur.execute("select admin_analytics('Asia/Karachi', 7) as summary")
        after = cur.fetchone()["summary"]
    assert after["active_users"] == before["active_users"] + 1
    assert after["analyses"] == before["analyses"] + 1
    assert after["revenue"] == before["revenue"] + 2999
    assert len(after["analyses_per_day"]) == 7
    assert after["analyses_per_day"][-1]["count"] == before["analyses_per_day"][-1]["count"] + 1
    assert len(after["monthly_revenue"]) == 12
    assert after["monthly_revenue"][-1]["amount"] - before["monthly_revenue"][-1]["amount"] == 2999


def test_two_parallel_spends_cannot_overspend(pg_dsn: str) -> None:
    user_id = _create_user(pg_dsn, plan="free")
    barrier = threading.Barrier(2)
    results: list[dict[str, Any]] = []
    errors: list[Exception] = []

    def worker(key: str) -> None:
        try:
            with (
                psycopg.connect(pg_dsn, row_factory=dict_row, autocommit=True) as conn,
                conn.cursor() as cur,
            ):
                barrier.wait(timeout=5)
                cur.execute(
                    "select * from consume_tokens(%s, %s, %s, %s)",
                    (user_id, 25, key, "train"),
                )
                results.append(cur.fetchone())
        except Exception as exc:  # pragma: no cover
            errors.append(exc)

    t1 = threading.Thread(target=worker, args=("parallel-key-1",))
    t2 = threading.Thread(target=worker, args=("parallel-key-2",))
    t1.start()
    t2.start()
    t1.join(timeout=10)
    t2.join(timeout=10)

    assert not errors
    assert len(results) == 2
    succeeded = [r for r in results if r["ok"]]
    failed = [r for r in results if not r["ok"]]
    assert len(succeeded) == 1
    assert len(failed) == 1
    assert failed[0]["error_code"] == "TOKENS_EXHAUSTED"

    balance = TokenService(_PostgresTokenStore(pg_dsn)).get_balance(user_id)
    assert balance.tokens_left == 15


def test_repeated_idempotency_key_charges_once(pg_dsn: str) -> None:
    user_id = _create_user(pg_dsn, plan="free")
    service = TokenService(_PostgresTokenStore(pg_dsn))

    first = service.consume(user_id, 10, "repeat-key", "train")
    second = service.consume(user_id, 10, "repeat-key", "train")

    assert first.charged is True
    assert first.duplicate is False
    assert first.tokens_left == 30
    assert second.charged is False
    assert second.duplicate is True
    assert second.ledger_id == first.ledger_id
    assert second.tokens_left == 30

    with psycopg.connect(pg_dsn, autocommit=True) as conn, conn.cursor() as cur:
        cur.execute("select count(*) from token_ledger where user_id = %s", (user_id,))
        assert cur.fetchone()[0] == 1


def test_debit_refunds_once(pg_dsn: str) -> None:
    user_id = _create_user(pg_dsn, plan="free")
    service = TokenService(_PostgresTokenStore(pg_dsn))

    spend = service.consume(user_id, 10, "spend-key", "train")
    assert spend.ledger_id is not None

    first_refund = service.refund(user_id, spend.ledger_id, "refund-key-1")
    same_key_refund = service.refund(user_id, spend.ledger_id, "refund-key-1")
    diff_key_refund = service.refund(user_id, spend.ledger_id, "refund-key-2")

    assert first_refund.refunded is True
    assert first_refund.duplicate is False
    assert first_refund.tokens_left == 40
    assert same_key_refund.refunded is False
    assert same_key_refund.duplicate is True
    assert diff_key_refund.refunded is False
    assert diff_key_refund.duplicate is True
    assert diff_key_refund.ledger_id == first_refund.ledger_id
    assert service.get_balance(user_id).tokens_left == 40

    with psycopg.connect(pg_dsn, autocommit=True) as conn, conn.cursor() as cur:
        cur.execute(
            "select count(*) from token_ledger where refund_of = %s",
            (spend.ledger_id,),
        )
        assert cur.fetchone()[0] == 1


def test_second_free_analysis_within_24_hours_rejected(pg_dsn: str) -> None:
    user_id = _create_user(pg_dsn, plan="free")
    now = datetime.now(UTC)
    with psycopg.connect(pg_dsn, autocommit=True) as conn, conn.cursor() as cur:
        # Even after deletion, the row stays with deleted_at set and still counts toward 24h.
        cur.execute(
            """
            insert into analyses (user_id, status, created_at, expires_at, deleted_at)
            values (%s, 'ready', %s, %s, %s)
            """,
            (
                user_id,
                now - timedelta(hours=2),
                now + timedelta(hours=1),
                now - timedelta(hours=1),
            ),
        )

    service = TokenService(_PostgresTokenStore(pg_dsn))
    with pytest.raises(AppError) as exc_info:
        service.require_analysis_slot(user_id, "free", None, now=now)
    assert exc_info.value.status_code == 429
    assert exc_info.value.code == "ANALYSIS_LIMIT_REACHED"
    assert exc_info.value.extra is not None
    assert exc_info.value.extra["next_available_at"] is not None


def test_premium_lapsed_and_old_refund_window(pg_dsn: str) -> None:
    now = datetime.now(UTC)
    lapsed_user = _create_user(pg_dsn, plan="premium", premium_until=now - timedelta(minutes=5))
    service = TokenService(_PostgresTokenStore(pg_dsn))
    assert service.get_balance(lapsed_user).allowance == 40

    old_user = _create_user(pg_dsn, plan="free")
    old_debit_id = uuid4()
    with psycopg.connect(pg_dsn, autocommit=True) as conn, conn.cursor() as cur:
        cur.execute(
            """
            insert into token_ledger (id, user_id, delta, reason, idempotency_key, created_at)
            values (%s, %s, -10, 'train', 'old-debit', %s)
            """,
            (old_debit_id, old_user, now - timedelta(hours=25)),
        )
        cur.execute(
            """
            insert into token_ledger
              (user_id, delta, reason, refund_of, idempotency_key, created_at)
            values (%s, 10, 'refund', %s, 'recent-refund', %s)
            """,
            (old_user, old_debit_id, now - timedelta(hours=1)),
        )
    assert service.get_balance(old_user).tokens_left == 40


def test_only_the_backend_role_can_use_the_tables(pg_dsn: str) -> None:
    with (
        psycopg.connect(pg_dsn, row_factory=dict_row, autocommit=True) as conn,
        conn.cursor() as cur,
    ):
        cur.execute(
            """
            select tablename,
              bool_and(has_table_privilege('service_role', tablename, privilege)) as backend,
              bool_or(has_table_privilege('anon', tablename, privilege)) as visitor
            from pg_tables, unnest(array['select', 'insert', 'update', 'delete']) as privilege
            where schemaname = 'public'
            group by tablename
            """
        )
        rows = cur.fetchall()
    assert len(rows) == 8
    assert all(row["backend"] and not row["visitor"] for row in rows)


def test_a_used_grant_key_is_refused_with_the_code_the_backend_expects(pg_dsn: str) -> None:
    user_id = uuid4()
    grant = (
        "insert into token_ledger (user_id, delta, reason, idempotency_key)"
        " values (%s, 25, 'admin_grant', 'admin_grant:key:25')"
    )
    with psycopg.connect(pg_dsn, autocommit=True) as conn:
        conn.execute(
            "insert into auth.users (id, email) values (%s, 'grant@example.com')", (user_id,)
        )
        conn.execute(grant, (user_id,))
        with pytest.raises(psycopg.errors.UniqueViolation) as repeated:
            conn.execute(grant, (user_id,))
    assert repeated.value.sqlstate == UNIQUE_VIOLATION
