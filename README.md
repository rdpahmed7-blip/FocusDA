# FocusDA

FocusDA is a tabular data analysis and machine learning web application built with React + Vite, FastAPI, Supabase, Resend, and a from-scratch Python/NumPy ML engine (models, preprocessing, split, cross-validation, metrics, chart specifications, and spreadsheet formula engine).

## Architecture

- **Frontend**: React, Vite, React Router (`frontend/`) on a Render Static Site
- **Backend**: Python 3.13, FastAPI (`backend/`) on a Render Web Service (512 MB RAM, 0.1 CPU free tier, single worker)
- **Database & Storage**: Supabase Postgres (RLS enabled) and private Storage bucket `focusda-temp`
- **Email**: Resend HTTPS API from FastAPI and custom SMTP from Supabase Auth
- **Shared config/content/design**: `shared/config/`, `shared/content/`, `shared/design/`

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the authoritative specification, [docs/WEBSITE.md](docs/WEBSITE.md) for the public website, [docs/WORKSPACE.md](docs/WORKSPACE.md) and [docs/DESIGN.md](docs/DESIGN.md) for the signed-in and admin screens, [docs/STATES.md](docs/STATES.md) for every pop-up, loading, error and empty state and [docs/BENCHMARKS.md](docs/BENCHMARKS.md) for variant benchmark results.

### Where the templates live

| Folder | Contents |
|---|---|
| `frontend/src/templates/layouts/` | Page frames: public, auth, account, workspace, admin |
| `frontend/src/templates/public/` | One template for each public website page |
| `frontend/src/templates/sections/` | Shared website sections: hero, bands, cards, accordion, footer |
| `frontend/src/templates/page/` | Signed-in page templates |
| `backend/app/templates/email/` | Emails sent by the API (HTML and text) |
| `backend/app/templates/reports/` | The saved text report |
| `supabase/templates/` | Verification and password reset emails sent by Supabase Auth |

Website text is in `shared/content/site.json`, messages are in `shared/content/messages.json` and the User Manual is in `shared/content/manual/`. Templates hold no copy of their own.

### Why there are two environment files

`backend/.env` holds secrets and is read only by the API. `frontend/.env` holds public `VITE_*` values, which Vite puts into the browser files. Keeping them apart stops a secret from reaching the browser, so do not merge them.

## Local Setup

### 1. Backend

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate  |  macOS/Linux: source .venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env
```

Fill in all required variables in `backend/.env` (never commit `.env`). Run the API:

```bash
uvicorn app.main:app --reload
```

Run checks:

```bash
ruff check .
ruff format --check .
pytest
```

### 2. Frontend

```bash
cd frontend
npm ci
cp .env.example .env
npm run dev
```

Fill in all five `VITE_` variables in `frontend/.env`. Only `VITE_*` variables are exposed to the browser.

Run checks:

```bash
npm run lint
npm run build
```

### 3. Database Migrations & Admin Seeding

Apply the migrations in order against your Supabase Postgres database:

1. `supabase/migrations/0001_initial_schema.sql`
2. `supabase/migrations/0002_rls_and_storage.sql`
3. `supabase/migrations/0003_token_functions.sql`
4. `supabase/migrations/0004_profile_on_signup.sql`
5. `supabase/migrations/0005_admin_analytics.sql`
6. `supabase/migrations/0006_api_table_access.sql`
7. `supabase/migrations/0007_workspace_and_admin.sql`
8. `supabase/migrations/0008_account_safety.sql`

A project that already has the first three needs only 0004 to 0007.

Seed the initial admin accounts (reads password interactively via `getpass`, never stored in files or logs):

```bash
cd backend
python -m scripts.seed_admins
```

### 4. Retention Cleanup & Supabase Cron

Expired analyses, model files (`.json` + `.npz`), and lookup tables are cleaned up by `POST /api/v1/internal/cleanup`, authenticated via `X-Cleanup-Secret` using constant-time comparison (`hmac.compare_digest`). Analysis rows remain with `deleted_at` set and data fields cleared so rolling 24-hour analysis counts stay accurate. `email_outbox` rows older than 90 days are purged.

In the Supabase SQL Editor, store the API base URL and cleanup secret in Vault (never commit real values):

```sql
create extension if not exists pg_cron;
create extension if not exists pg_net;
select vault.create_secret('https://<your-render-api>.onrender.com', 'focusda_api_base_url');
select vault.create_secret('<64-plus-char-random-cleanup-secret>', 'focusda_cleanup_secret');
```

Generate a 64+ character `CLEANUP_SECRET`:

```bash
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

Then run `supabase/cron/cleanup.sql` to schedule cleanup every 10 minutes (`*/10 * * * *`).

## Render Deployment

`render.yaml` defines two services:

1. `focusda-api` (Python Web Service, free plan, `--workers 1`, health check `/api/v1/health`)
2. `focusda-web` (Static Site, SPA rewrite `/* -> /index.html`, security headers)

Required production safeguards enforced by `backend/app/config.py`:

- `SUPABASE_SECRET_KEY` must differ from `SUPABASE_PUBLISHABLE_KEY`
- `EMAIL_PROVIDER` cannot be `console`
- `CLEANUP_SECRET` must be at least 64 characters
- `APP_CORS_ORIGINS` cannot contain `*`

Before launch:

- Fill in `shared/config/site.json`: support email, launch date and bank details. The build warns about empty values; until they are set, the Contact button is disabled and the plan page shows "(to be added)".
- Set `CONTACT_EMAIL` on the backend to the team inbox that receives the Team page contact form; until then the form reports that the message was not sent
- Paste `supabase/templates/verification.html` and `password_reset.html` into Supabase Auth > Email Templates
- Configure Supabase custom SMTP pointing to Resend (port 465 or 587)
- Verify SPF, DKIM, and DMARC records on the sending domain
- Set GitHub Actions secrets (`SUPABASE_DB_URL`, `RENDER_DEPLOY_HOOK`)

## Rate Limiting & Security Notes

- In-process sliding-window rate limiting (`backend/app/core/rate_limit.py`, rules in `shared/config/plans.json`) protects `POST /me/password-changed`, `POST /payments`, `POST /analyses`, `POST /analyses/{id}/train`, `POST /analyses/{id}/lookup-tables`, `POST /contact` (per sender, per visitor, per hour and per day), charts, formula checks, and prediction endpoints (`429 RATE_LIMITED` with `Retry-After`). Because the limiter is in-process, it matches the single-worker Render free-tier deployment (`--workers 1`).
- Supabase Auth handles rate limiting on sign-up, login, verification, and password reset endpoints.
- Original uploads are never persisted; models are serialized as JSON + `.npz` with `allow_pickle=False`; no `eval` or `exec` is used.
- Security response headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`) are enabled on both the API and static site.

## Remaining Untested / Live Deployment Items

The following items require live external infrastructure and must be verified during deployment:

- Live Supabase Postgres + Storage + `pg_cron`/`pg_net` end-to-end cleanup run
- Live Resend HTTPS email delivery and Supabase custom SMTP (SPF/DKIM/DMARC verification)
- Live Render free-tier (0.1 CPU, 512 MB RAM) 50,000-row end-to-end upload, training, and prediction benchmark (record real numbers in `docs/BENCHMARKS.md`)
- First Render build with the commands in `render.yaml`, which run from the repository root so that both services can read `shared/`
- `services/email/ses.py` fallback provider (not yet implemented; only `resend` and `console` exist)
