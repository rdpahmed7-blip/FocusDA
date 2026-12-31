# FocusDA Final Code Architecture v2.0

Dec 25, 2026 · @ahmed

## 1. Status, binding rules and changes from v1.1

**Status: FINAL. Build from this document.** All team questions are closed with their default answers. It replaces Code Architecture v1.0 and v1.1. It follows PRD v1.0 and Design Document (DD) v1.0, except for the changes recorded below.

Save these three files in the repository before coding: `docs/ARCHITECTURE.md` (this document), `docs/PRD.md` and `docs/DESIGN.md`. Screen layouts, on-screen messages (DD §8), manual text, plan price and payment method come from the PRD and DD. A coding assistant must read them there and must never invent them.

### 1.1 Binding code rules

1. **No unnecessary lines.** No dead code, commented-out code, unused imports or variables, debug prints, placeholder functions or duplicate logic. Comments explain why, not what. Validation, error handling, security checks and tests are necessary lines and are never removed to shorten code.
2. **All machine learning from scratch.** Models, preprocessing, data split, cross-validation and metrics are written by the team with Python and NumPy. No scikit-learn, XGBoost, TensorFlow, PyTorch or other ready-made model in application code.
3. **Scalable code.** One responsibility per module, shared logic written once, limits read from configuration, arrays processed with vectorised operations or loops rather than copied blocks.
4. **Variant loop for computational code** (section 4.4): write 3 to 4 versions, test them, benchmark them, keep only the fastest correct one.
5. **English everywhere:** code, names, comments, commits and documents.

### 1.2 Changes from v1.1

| Change | Reason |
| --- | --- |
| scikit-learn replaced by the team’s own NumPy code. This departs from PRD §13. | Team rule: models from scratch |
| scikit-learn allowed only in tests, as a reference to check accuracy (`requirements-dev.txt`) | Proves the scratch models are correct |
| Models saved as JSON plus `.npz` arrays (`allow_pickle=False`), not joblib | Loading a file cannot run code |
| Admin password is changed by the backend, not by Supabase `updateUser` in the browser | v1.1 relied on reading a password-change time from Supabase, which this design does not depend on |
| Analysis count limit (1 free, 3 premium per rolling 24 hours) is enforced as well as tokens | PRD §9 limit; tokens alone would allow more uploads |
| A failed step is always refunded, so a retry costs nothing extra | Removes the overlap between refunds and free retry in v1.1 |
| Stuck training is marked failed and refunded; deleted analyses cannot be revived | Defects found while testing the earlier starter code |
| Resend free plan in development, Resend Pro (20 USD a month, paid) at launch | Team decision Q24; this is the one part of the stack that is not free |

## 2. Stack, system and repository structure

| Part | Choice | Responsibility |
| --- | --- | --- |
| Frontend | React, Vite, React Router, JavaScript, Plotly.js, jsPDF, supabase-js on a Render Static Site | Pages, charts, export, token display |
| Backend | Python, FastAPI on a Render Web Service | Upload checks, limits, tokens, predictions, formulas, admin, email |
| ML engine | pandas (file reading and cleaning), NumPy (all model maths), inside the backend | Cleaning, training, prediction, chart specs, formulas |
| Accounts | Supabase Auth | Sign-up, verification, login, reset |
| Data | Supabase Postgres and private Storage | Records, token ledger, audit log, temporary files |
| Email | Resend (HTTPS API from backend, SMTP from Supabase) | All email |
| Code | GitHub, one repository | Source, pull requests, CI |

The browser uses Supabase only for sign-up, sign-in, verification and reset. Everything else goes through FastAPI, which verifies the Supabase token on every request.

```
focusda/
  AGENTS.md                 rules every coding assistant must follow
  frontend/
    src/
      app/                  router, route guards, providers
      pages/                public/ auth/ workspace/ account/ admin/
      templates/
        layouts/            Public, Auth, Workspace, Account, Admin layouts
        page/               Page, Form, List, Step, Report templates
      components/           ui/ layout/ charts/ tokens/
      api/                  supabase.js, client.js
      state/                auth, activeAnalysis, tokenBalance
      styles/               generated from shared/design
    .env.example
  backend/
    app/
      main.py  config.py
      api/                  profile, analyses, predictions, payments, history, admin
      core/                 auth, roles, password_guard, errors
      services/             plans, tokens, storage, retention, payments, admin
        email/              base, resend, ses, console, outbox
      ml/
        loader.py profiler.py cleaner.py preprocess.py split.py
        metrics.py trainer.py predict.py persist.py
        models/             linear.py logistic.py tree.py forest.py knn.py
        charts/             spec.py, rules.py
        formulas/           tokenizer.py parser.py evaluator.py registry.py
                            errors.py functions/{lookup,logic,math}.py
      templates/            email/ reports/ (Jinja2)
      schemas/              request and response models
    scripts/                seed_admins.py, cleanup_test.py
    benchmarks/             bench.py
    tests/
    requirements.txt  requirements-dev.txt  constraints.txt  .env.example
  shared/
    config/                 plans.json token_costs.json chart_types.json
                            formula_functions.json
    content/                messages.json manual/*.md email_subjects.json
    design/                 tokens.json
  supabase/                 migrations/ cron/
  docs/                     ARCHITECTURE.md PRD.md DESIGN.md BENCHMARKS.md
  .github/workflows/        ci.yml
  .gitignore                ignores .env and .env.* except .env.example
```

**Folder rules.** A page holds its route and data. A template holds layout only. Words live in `shared/content`, limits and costs in `shared/config`, colours in `shared/design`. A new page is: a template if the layout is new, one file in `pages/`, one route in `app/`.

## 3. Routes, API, database and environment variables

### 3.1 Frontend routes

| Route | Template | Access |
| --- | --- | --- |
| `/`, `/about-product`, `/team`, `/manual` | Page | Public |
| `/signup`, `/login`, `/check-email`, `/reset-password` | AuthLayout | Public |
| `/admin/login` | AuthLayout, admin variant | Not linked, noindex |
| `/account/change-password` | AccountLayout | Signed in; forced on first admin login |
| `/workspace` (home) | Account | Verified user |
| `/workspace/upload` (upload and clean) | Workspace + Step | Verified user |
| `/workspace/dashboard` | Workspace + Step | Step 1 done |
| `/workspace/predict` | Workspace + Form | Step 2 done |
| `/workspace/results` | Workspace + Report | Model trained |
| `/workspace/predictions` (single, batch, what-if) | Workspace + Form | Model trained |
| `/plan` | Account + List | Verified user |
| `/account/manual` (same content as `/manual`) | Account | Verified user |
| `/history`, `/history/{id}`, `/profile` | Account + List or Form | Verified; history list is premium |
| `/admin/finance`, `/payments` (Financial analytics); `/analytics`, `/users` (User analytics); `/admins`, `/audit` (Admin control) | Admin + List | Admin with password changed; others see page not found |

Shared components: TopBar, StepBar, TokenBar, Banner, RetentionBar, DataTable, Tabs, Dialog, Toast, Spinner, ProgressBar, ChartCard with Export, ChartOptions, FormulaBar. State uses React Context; the server is the source of truth. Colours: Navy #182040, Teal #4A7F78, Mint #8AD7CA, Gold #E7B755, Light #EFF4F3, Ink #1F2430, Line #C9D8D5, Success #2E7D5B, Error #B3392F. Font Inter. Breakpoints: under 640, 640 to 1023, 1024 and up. Touch targets at least 44 px.

### 3.2 API (all paths under `/api/v1`)

| Method and path | Body or query | Returns |
| --- | --- | --- |
| GET `/health` |  | status |
| GET, PATCH `/me` | name, phone, organization, job role | profile, plan, usage, tokens\_left, resets\_at |
| POST `/me/password-changed` | current\_password, new\_password | ok |
| POST `/analyses` | file (multipart) | analysis id, file name, columns, cleaning report, expires\_at |
| GET `/analyses/active` |  | list |
| POST `/analyses/{id}/chart` | columns, type, options | recommended type, allowed types, spec |
| POST `/analyses/{id}/train` | label, inputs, ranges | status training |
| GET `/analyses/{id}/results` |  | status, model, metrics, skipped models |
| POST `/analyses/{id}/predict` | values | prediction, range label |
| POST `/analyses/{id}/predict/batch` | file | result file; input not stored |
| POST `/analyses/{id}/predict/what-if` | scenarios, formulas | predictions |
| POST `/analyses/{id}/lookup-tables` | file, name | table id, columns |
| GET `/functions` |  | formula catalogue |
| POST `/analyses/{id}/formulas/validate` | formula, target input | result type or error with position |
| GET `/history`, `/history/{id}` |  | saved reports |
| POST `/payments`; GET `/payments/mine` | name, amount, transaction ID | id, status, amount, transaction ID and date; never who reviewed it |
| GET `/payments/price` |  | what this user pays for the next 30 days |
| GET `/payments/offer` (public) |  | whether the launch offer is open, never the count |
| GET `/admin/payments`; POST `.../{id}/approve`, `.../{id}/reject` | reason on reject | updated request |
| GET `/admin/users`; POST `.../{id}/suspend`, `.../{id}/reactivate`, `.../{id}/downgrade` |  | updated user |
| GET `/admin/users/{id}` |  | analysis count, payments |
| POST `/admin/admins` | name, email, initial password | new admin profile |
| POST `/admin/tokens/grant` | user id, amount up to 200, reason; `Idempotency-Key` header, so a repeat grants nothing | balance |
| GET `/admin/analytics`, `/admin/audit-log` | analytics: period 7d, 30d or 12m | data |
| POST `/contact` (public) | name, email, message | ok; the message is emailed to `CONTACT_EMAIL` and not stored |
| POST `/internal/cleanup` | secret header | counts |

Check order on analysis requests: valid token, verified email, not suspended, password changed (admins), owner, not expired, tokens available. Every error returns `{code, message, fix}` with the DD §8 message. Every request that spends tokens sends an `Idempotency-Key` header, and a key pays for one request only. For uploads and training, a repeated key is refused with 409. For predictions, an exact repeat gets its answer again without a second charge, because the first answer may have got lost; the same key with other content, another model or other lookup tables is charged. Another user's analysis gives the same 404 as one that does not exist. Supabase, not the token, says whether an email is confirmed, since users can edit that flag in their own token. A token issued before the last password change is refused; a database trigger notes every change, resets included. Sign-up never says whether an email already has an account, and production does not serve `/docs`, `/redoc` or `/openapi.json`.

Request limits: 1 MB, or the largest upload plus 1 MB for files. Files are read only after the login check, and one at a time per user. `shared/config/plans.json` holds the limits. Lists (payments, price, history, admin pages) allow 120 reads a minute per user, and a visitor has 10 wrong cleanup secrets per 15 minutes. Browsers may send only GET, POST and PATCH with the login, content type and idempotency headers, and no reply is kept in a cache. The website build writes a Content-Security-Policy that allows only its own files, the API and Supabase.

### 3.3 Database tables (Row Level Security on all)

| Table | Columns |
| --- | --- |
| profiles | id (auth user), name, phone, organization, job\_role, role, plan, premium\_until, status, must\_change\_password, password\_changed\_at, created\_at |
| analyses | id, user\_id, status (ready, training, trained, failed), columns, cleaning\_report, label, inputs, ranges, task, model\_name, metrics, skipped\_models, data\_path, model\_path, chart\_options, training\_started\_at, created\_at, expires\_at, deleted\_at |
| lookup\_tables | id, analysis\_id, name, file\_path, columns, row\_count, expires\_at |
| token\_ledger | id, user\_id, delta, reason, analysis\_id, refund\_of, idempotency\_key, created\_by, note, created\_at; unique (user\_id, idempotency\_key) |
| saved\_reports | id, user\_id, created\_at, label, task, headline\_metric, report\_text |
| payment\_requests | id, user\_id, name, amount, transaction\_id, status, reject\_reason, reviewed\_by, reviewed\_at, created\_at |
| admin\_audit\_log | id, admin\_id, action, target\_user, details, created\_at |
| email\_outbox | id, template, recipient, status, attempts, next\_attempt\_at, provider\_message\_id, error, idempotency\_key, created\_at, sent\_at |

Retention: every request checks `expires_at`. Supabase Cron calls cleanup every 10 minutes, which deletes files and lookup tables and clears data fields. The analysis row stays with `deleted_at` set, so the 24-hour count stays correct. email\_outbox rows are kept 90 days. The original upload is never saved.

### 3.4 Environment variables

**Frontend (public values only):** `VITE_APP_ENV`, `VITE_API_BASE_URL`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SITE_URL`.

**Backend, required:** `APP_ENV`, `APP_CORS_ORIGINS`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` (to check a current password), `SUPABASE_SECRET_KEY` (secret), `SUPABASE_JWT_ISSUER`, `SUPABASE_JWKS_URL`, `SUPABASE_TEMP_BUCKET=focusda-temp`, `CLEANUP_SECRET` (secret, 64 random characters, constant-time compare), `EMAIL_PROVIDER` (resend, ses, console), `EMAIL_API_KEY` (secret), `EMAIL_FROM`.

**Backend, with defaults:** `SIGNED_URL_TTL_SECONDS=300`, `EMAIL_REPLY_TO`, `CONTACT_EMAIL` (team inbox for the contact form), `EMAIL_TIMEOUT_SECONDS=10`, `ADMIN_SEED_EMAILS` (seed script only), `ADMIN_PASSWORD_MIN_LENGTH=12`, `ADMIN_IDLE_TIMEOUT_MINUTES=480`, `ADMIN_MFA_REQUIRED=true`, `MAX_UPLOAD_MB=10`, `MAX_ROWS=50000`, `MIN_USABLE_ROWS=50`, `OUTLIER_IQR_FACTOR=1.5`, `TRAIN_TIME_BUDGET_SECONDS=60`, `TRAIN_STALE_MINUTES=10`, `TRAIN_CV_FOLDS=5`, `TRAIN_TEST_SIZE=0.2`, `TRAIN_RANDOM_SEED=42`, `TREE_MAX_DEPTH=8`, `FOREST_MAX_TREES=100`, `LOOKUP_MAX_ROWS=50000`, `FORMULA_TIMEOUT_SECONDS=5`, `FORMULA_MAX_LENGTH=500`, `PAYMENT_DURATION_DAYS=30`, `APP_TIMEZONE=Asia/Karachi`, `LOG_LEVEL=INFO`, `SENTRY_DSN` (optional, secret).

**CI secrets (GitHub only):** `SUPABASE_DB_URL`, `RENDER_DEPLOY_HOOK`.

Rules: `.env` is never committed; `.env.example` holds names with empty values; only `VITE_` values reach the browser; `config.py` validates with pydantic-settings and stops on a missing value; production refuses to start if the secret key equals the publishable key, if a website address is not `https`, or if `ADMIN_MFA_REQUIRED` is off; personal data is never logged.

## 4. Machine learning from scratch, charts and formulas

### 4.1 Cleaning

1. Read `.csv` (UTF-8, then cp1252) or `.xlsx`, at most 10 MB, 50,000 rows and 1,000 columns. A workbook may unpack to 100 MB at most, and reading stops after the row limit. The longest CSV row is counted before pandas reads the file, and rows longer than the header are refused.
2. Trim headers and reject names that become identical. For a new analysis, also reject columns without a name, and files whose first row looks like data: its values fit the columns below and no word stands above numbers or dates. Names made of years or an even series, such as 1, 2, 3, are accepted.
3. Type each column: number, category, date or free text (over 50 distinct text values; marked Not used). Recognise amounts such as `Rs. 12,000` as numbers.
4. Treat infinite values as missing. Remove duplicate rows.
5. Count missing values. Fill with median or most frequent value for display only. Dates are not filled.
6. Flag outliers outside 1.5 × IQR. Do not remove them.
7. Reject under 50 usable rows and return the report.

The stored table keeps missing values empty, so training data never leaks into test data. Warn when there are under 100 rows or the smallest class is under 20%.

### 4.2 Preprocessing and models

Allowed: NumPy array operations and linear algebra. Not allowed: any ready-made model, scaler, encoder or metric.

Every transformer has `fit` and `transform`; every model has `fit` and `predict`; both have `to_state` and `from_state`. A `Pipeline` class chains them.

| Component | Implementation |
| --- | --- |
| Imputer | median for numbers, mode for categories |
| Encoder | one-hot; booleans and text normalised the same way at fit and predict; an unknown category is rejected with a message |
| Scaler | mean and standard deviation; constant column gives 0; used by linear, logistic and KNN |
| Split | seeded shuffle, 80/20, stratified for classification; k-fold indices |
| Linear regression | least squares with a small ridge term |
| Logistic regression | softmax, batch gradient descent, L2 penalty, stops on tolerance or 500 iterations |
| Decision tree | CART with Gini or variance, up to 256 histogram bins per feature, depth 8, at least 5 rows per leaf |
| Random forest | bootstrap samples of the tree above; square root of features (classification) or one third (regression) per split; up to 100 trees; checks the time budget after each tree |
| KNN | k = 5, Euclidean distance computed in chunks to stay within 512 MB |
| Metrics | R², RMSE; accuracy, precision, recall (macro), confusion matrix |

### 4.3 Training flow

1. Drop rows with a missing label. Date columns are never label or input.
2. Classification if the label is a category or a number with 10 or fewer distinct values, otherwise regression.
3. Split 80/20. All fitting uses training folds only.
4. Cross-validate (5 folds) in this order: linear or logistic, tree, KNN, forest. Score with R² or accuracy.
5. At 60 seconds, stop, keep the best model finished and list the skipped ones. No sampling and no extra tokens.
6. Refit the winner on the training set, evaluate once on the test set, save the pipeline.
7. One training runs at a time per server process, three more may wait, and others are told that the server is busy. An analysis has one training at a time, and a column counts once as an input. A run older than `TRAIN_STALE_MINUTES` is marked failed and refunded. Before saving, check that the analysis still exists and is not expired.

### 4.4 Variant loop (how code is chosen)

Applies to computational code: cleaning steps, preprocessing, metrics, models, chart aggregation, formula evaluation, token sums. It does not apply to routes, page layout, styles or SQL table definitions.

1. Write 3 to 4 variants (for example plain loop, NumPy vectorised, chunked, histogram or cumulative-sum based).
2. All variants pass the same tests.
3. Benchmark with `benchmarks/bench.py` on 1,000, 10,000 and 50,000 rows: median of 5 runs, plus peak memory.
4. Keep the fastest variant that stays within memory limits. Delete the others.
5. Start another round only if this round improved on the earlier best by 10% or more. At most 3 rounds.
6. Record variants, times, memory and the winner in `docs/BENCHMARKS.md`.

Accuracy check in tests: the scratch result must be within 0.02 of scikit-learn on the reference datasets (0.03 for forest); linear regression predictions within 0.000001 of an unpenalised reference when the ridge term is 0.

**Speed risk.** The free Render instance has 0.1 CPU, and the scratch forest has not been measured. Benchmark it in Phase 6. The time budget keeps training usable if the forest is skipped.

### 4.5 Charts

The backend builds the chart specification; Plotly only draws it. Behaviour is think-cell style; no think-cell code or design is copied.

- **Phase 1:** column, stacked column, 100% stacked column, bar and stacked bar, waterfall, line, area (date with number), scatter with optional trend line, donut (up to 6 slices, else top 5 plus Other), histogram, box.
- **Phase 2:** bubble, Marimekko, brackets and CAGR arrow.
- Above 12 categories show the top 11 plus Other. Sum for numbers, count for categories.
- Options, saved with the analysis, no tokens: type, totals, labels, sort, number format (number, percent, currency), decimals 0 to 2, legend position, palette.
- Export as PNG (Plotly) and PDF (jsPDF).

### 4.6 What-if formulas

Tokenizer, Pratt parser, evaluator and function registry written by the team. **Never `eval` or `exec`.** Operators: `+ - * / ^ &` and comparisons.

- **Phase 1:** VLOOKUP, HLOOKUP, XLOOKUP, INDEX, MATCH, IF, IFS, IFERROR, AND, OR, NOT, ISBLANK, SUM, AVERAGE, MIN, MAX, COUNT, COUNTIF, SUMIF, AVERAGEIF, SUMPRODUCT, ROUND, ABS, POWER, MOD.
- **Phase 2:** CONCAT, LEFT, RIGHT, MID, LEN, UPPER, LOWER, TRIM, YEAR, MONTH, DAY, EDATE, DATEDIF. Never TODAY, NOW, RAND, macros or external links.
- Errors: `#N/A`, `#VALUE!`, `#DIV/0!`, `#REF!`, `#NAME?` with character position.
- Lookups are exact by default. Lookup tables are named with letters, digits and underscore, and expire with the analysis. An analysis has at most 5, and only those that a formula names are read.
- Limits: 500 characters, 20 nesting levels, 200 calls, 5 seconds (for all formulas of a what-if request together), 50,000 rows, 32,767 characters of joined text and 1,000,000 characters of results per request.
- Formulas can only fill model inputs. A formula feeding a model input must return that input’s type. Formulas run first, then the saved pipeline predicts. Formula results never enter training.

## 5. Tokens, admin, email, security and limits

### 5.1 Plans and tokens

| Setting | Free | Premium |
| --- | --- | --- |
| Tokens per rolling 24 hours | 40 | 300 |
| Analyses per rolling 24 hours, counted from successful upload | 1 | 3 |
| Data retention | 3 hours | 24 hours |
| History and saved reports | No | Yes |
| Training budget | 60 s | 60 s |

| Action | Tokens | Charged |
| --- | --- | --- |
| Upload and clean | 5 | on success |
| Lookup table upload | 2 | on success |
| Training up to 10,000 rows | 10 | at start, refunded on failure |
| Training 10,001 to 50,000 rows | 15 | at start, refunded on failure |
| Single prediction | 1 | when made |
| Batch prediction | 1 per 500 rows, minimum 1 | at start, refunded on failure |
| What-if | 1 per scenario | at start, refunded on failure |
| Charts, results, history, plan, profile | 0 | never |

Balance = plan allowance minus the net of ledger debits and refunds in the last 24 hours, plus admin grants in that window. A Postgres function `consume_tokens(user, cost, key, reason)` locks the profile row, sums, rejects or inserts. A repeated idempotency key charges nothing. A debit is refunded once. A shortfall returns `402 TOKENS_EXHAUSTED` with `resets_at`. The TokenBar shows tokens left and refill time and warns at 20%.

### 5.2 Admin login

1. `scripts/seed_admins.py` creates six admins with the secret key. It asks for the initial password with `getpass`; the password is never written to a file, log or GitHub. It sets role admin and `must_change_password`, writes an audit entry, and will not run twice without a reset flag.
2. The admin signs in at `/admin/login`. Failures and non-admins see one generic message.
3. While `must_change_password` is true, every request except GET `/me` and POST `/me/password-changed` returns `403 PASSWORD_CHANGE_REQUIRED`.
4. The backend checks the current password, requires a new one of at least 12 characters that differs from it, sets it through the Supabase admin API, clears the flag and audits it. The frontend then signs in again.
5. TOTP is required next. The browser signs out after 480 idle minutes, and the server refuses a session 480 minutes after the login, even while it is in use. Every admin action is audited.

An admin can add another admin on `/admin/admins`. The new account follows steps 2 to 5, and creating it is audited and sends the admin welcome email. All admins have the same access. An admin can suspend another admin but not their own account, so at least one always keeps access.

Each admin receives the initial password in person or by phone. Public sign-up never creates admins.

### 5.3 Email

Emails: verification, password reset (Supabase custom SMTP to Resend, port 465 or 587); payment approved, payment rejected, admin welcome, premium expiry reminder (FastAPI through the Resend HTTPS API). One interface `send(to, subject, html, text, reply_to)` with resend, ses and console classes. Every email has HTML and text templates. The outbox retries after 1, 5 and 15 minutes and never sends twice. Console provider is for development only. Verify SPF, DKIM and DMARC on the sending subdomain before launch.

### 5.4 Payments and other rules

- Reject a user’s own repeated transaction ID; flag one already used by another user. Only letters and digits count, so `TX 9001` and `tx-9001` are the same ID.
- An approved payment gives 30 days of premium. Approval is possible once, and approvals run one after another. If the plan cannot be saved, the payment is open again.
- Launch offer (owner's decision, replaces the single price in the PRD and DD): the first 200 paying users pay Rs. 999 for their first 30 days; every renewal and everyone else pays Rs. 2,999. Both numbers are in `shared/config/plans.json` (`launch_offer`). A place is taken when a first payment is submitted and is free again if that payment is rejected. An unapproved payment keeps its place from others for 48 hours only (`hold_hours`), so made-up payments cannot use up the offer; its sender still keeps the price, so slow reviews can lead to a few more than 200. A user who paid the full price first holds no place. Places are worked out from `payment_requests`, so nothing extra is stored. Only admins see how many places are taken (`/admin/finance`).
- The server accepts any amount and marks one that differs from the expected amount; the admin decides. This covers a user who pays Rs. 999 just as the last place goes.
- Suspended users are blocked on every request.
- HTTPS only. The secret key stays on the backend. The backend loads only model files it wrote.

### 5.5 Free-tier limits the code must respect

| Limit | Answer |
| --- | --- |
| Render free: 512 MB, 0.1 CPU | Bounded trees, chunked KNN, one training at a time, 50,000-row test |
| Sleeps after 15 idle minutes and loses local files | Files in Supabase Storage; show a waking message |
| Outgoing SMTP blocked | HTTPS email API |
| Supabase default mail reaches team members only | Custom SMTP |

## 6. Final decisions and inputs to supply

| # | Decision |
| --- | --- |
| 1, 2 | User password at least 8 characters; basic phone check; profile editable except email |
| 3, 4 | Outliers flagged only; temporary files in Supabase Storage |
| 6, 27 | 60-second budget for all plans; smaller models first; ask before sampling or paying |
| 7, 13 | Transaction ID rule in 5.4; premium lasts 30 days |
| 8, 9, 26 | Area for date with number; sum and count rules; phase 1 chart list |
| 10, 11, 12 | Clock starts at successful upload; rolling 24 hours; selector for active analyses |
| 14, 15, 16 | Small under 100 rows, unbalanced under 20%; free text over 50 values; gaps between ranges show “Outside defined ranges” |
| 17, 18 | Premium report saved after training; team picks the reference dataset for the 0.70 target |
| 19 | Admins can reactivate a suspended account (Workspace and Admin Specification v1.0, section 16; replaces "No Unsuspend in v1") |
| 19a | Admins can add admins in the admin area (owner request; moved from Phase 2) |
| 20 | 40 and 300 tokens with the costs in 5.1 |
| 21, 22, 23 | One initial admin password with forced change; TOTP required; team gives six emails |
| 24, 25 | Resend Pro with SES fallback, domain owner Zohaib; lookups exact by default |
| 28 | Phase 1 in 4 working days; Phase 2 after launch |

**Phase 2 (not built now):** bubble, Marimekko, brackets and CAGR; text and date functions; email bounce webhook; any change to the premium time budget.

**Inputs still needed.** These are values, not decisions. Code can start without them.

| Input | Needed by | From |
| --- | --- | --- |
| Render, Supabase and Resend accounts | Phase 1 | Zohaib |
| Six admin names and emails | Phase 3 | Team |
| Reference dataset | Phase 6 | Team |
| Logo files and mock-ups | Phase 10 | Basit |
| Bank details | Phase 11 | Ghulam |
| Sending domain and DNS access | Phase 12 | Zohaib |

**PRD record.** The admin password change, tokens, formulas, chart library, email provider and from-scratch ML are not in PRD v1.0. Keep this section as the team’s decision record.

## 7. Free coding assistant for the repository

**Primary: Google Antigravity** ([antigravity.google](https://antigravity.google)). An agent that runs on your computer, writes code and runs commands, including git. The free plan has a weekly quota of unpublished size and, as reported in December 2026, one model (Gemini 4 Hydrogen).

**Second: GitHub Copilot Student** in VS Code, free for verified students through GitHub Education. Reported: unlimited code completions and 200 AI credits a month, which cover chat and agent use.

**Do not use Google Jules.** It has been read-only since 11 November 2026 and closes on 31 December 2026.

Free limits change often. Confirm them on the official sites.

**Setup**

1. Install Git, Python, Node.js and Antigravity.
2. Create a private GitHub repository `focusda` with a README, clone it, and add `docs/ARCHITECTURE.md`, `docs/PRD.md`, `docs/DESIGN.md`. Commit and push.
3. Open the `focusda` folder in Antigravity and run the Phase 0 prompt. It creates `AGENTS.md`.
4. Run one phase per branch. Test, push, open a pull request on GitHub, review and merge, then start the next.

**Who does what.** The assistant writes code on a branch. A team member opens or checks the pull request, reviews and merges. Protect `main` so nothing is merged without passing checks. Read each terminal command before approving it. Never give an assistant real keys, passwords or user data, and check the provider’s data settings before opening a private project.

## 8. Development prompts, phase by phase

Copy one prompt per task, in order. If a task is too large for one run, ask for its numbered items one at a time.

### Phase 0: rules file

```
Read docs/ARCHITECTURE.md, docs/PRD.md and docs/DESIGN.md. Create AGENTS.md at the repository root with exactly these rules, then stop.

1. docs/ARCHITECTURE.md is the source of truth. PRD and DESIGN supply screens, messages, price and payment method. If something is missing or conflicts, ask; never invent it.
2. Build only the current phase. No Phase 2 features, no extra features, no extra libraries without asking.
3. No unnecessary lines: no dead or commented-out code, unused imports or variables, debug prints, placeholders, TODOs or duplicated logic. Comments explain why only. Never drop validation, error handling, security or tests to make code shorter.
4. All ML (models, preprocessing, split, cross-validation, metrics) is written from scratch with Python and NumPy. pandas only reads and cleans data. scikit-learn only inside tests as a reference.
5. Scalable code: one responsibility per module, shared logic written once, limits from shared/config or environment, loops or vectorised operations instead of repeated blocks.
6. Variant loop for every computational function: write 3 to 4 variants in benchmarks/, give all the same tests, benchmark at 1,000, 10,000 and 50,000 rows (median of 5 runs, peak memory), put only the fastest correct one in app code, delete the others. Repeat only while a round improves the best time by 10% or more, at most 3 rounds. Record results in docs/BENCHMARKS.md.
7. Security: no secrets in code, logs or commits; only .env.example is committed; never eval or exec; never log personal data; never store the original upload.
8. English for all names, comments, commits and documents.
9. Finish each task by running tests, lint and build. Open a pull request listing files changed, commands run with their real output, and anything not done or not tested. Never claim a test passed if it did not run.
```

### Phase 1: scaffold and configuration

```
Follow AGENTS.md and docs/ARCHITECTURE.md. Phase 1: repository scaffold.
1. Create the folder tree in section 2 (only files this phase needs).
2. shared/config, shared/content, shared/design with values from sections 3, 4 and 5 and messages from DESIGN section 8.
3. backend config.py with all variables in section 3.4 and production checks; main.py with CORS, error format {code,message,fix} and GET /api/v1/health.
4. Frontend Vite app, router, five layouts, five page templates, design tokens generated from shared/design.
5. .env.example files, .gitignore, ruff, pytest, eslint and a GitHub Actions workflow running them and the build.
Done when: health test passes, the app refuses to start without a required variable, frontend builds.
```

### Phase 2: database and tokens

```
Follow AGENTS.md. Phase 2: database and tokens (sections 3.3 and 5.1).
1. SQL migrations for all tables, indexes, Row Level Security and the private bucket.
2. consume_tokens and refund functions with row lock and idempotency.
3. services/plans.py and services/tokens.py, including the analysis count limit.
Done when: tests on real PostgreSQL prove: two parallel spends cannot overspend, a repeated key charges once, a debit refunds once, the second free analysis within 24 hours is rejected.
```

### Phase 3: authentication and admin login

```
Follow AGENTS.md. Phase 3: authentication (sections 3.1, 3.2 and 5.2).
1. core/auth, roles, password_guard; GET/PATCH /me; POST /me/password-changed.
2. scripts/seed_admins.py.
3. Signup, login, check email, reset, admin login, change password and TOTP pages with route guards.
Done when: tests cover bad token, unverified email, suspended user, non-admin on /admin, and the 403 guard before password change.
```

### Phase 4: upload and cleaning

```
Follow AGENTS.md. Phase 4: loader, profiler, cleaner, storage, POST /analyses, GET /analyses/active (section 4.1). Apply the variant loop to type detection, amount parsing, deduplication and outlier flags.
Done when tests pass for: cp1252 CSV; headers 'x' and ' x' give a clear message; 'Rs. 12,000' is numeric; infinite values do not break anything; under 50 rows rejected; a storage failure does not use the daily analysis or tokens; no original file remains on disk; a 50,000-row file fits in 512 MB.
```

### Phase 5: preprocessing and metrics from scratch

```
Follow AGENTS.md. Phase 5: preprocess.py, split.py, metrics.py and Pipeline (section 4.2), with to_state/from_state and persist.py (JSON plus npz, allow_pickle=False). Apply the variant loop to every function.
Done when: results match scikit-learn in tests; input True and 'True' give the same encoding; an unknown category raises a clear error; a saved and reloaded pipeline gives identical output.
```

### Phase 6: models from scratch

```
Follow AGENTS.md. Phase 6: models/linear.py, logistic.py, tree.py, forest.py, knn.py (sections 4.2 and 4.4). One model per pull request. All share one fit/predict/to_state/from_state interface. Apply the variant loop; for trees include a histogram variant, for KNN a chunked variant.
Done when: accuracy or R2 is within the tolerance in section 4.4 on the reference datasets, a fixed seed gives identical results, and docs/BENCHMARKS.md shows time and memory at 50,000 rows.
```

### Phase 7: training and prediction API

```
Follow AGENTS.md. Phase 7: trainer.py, predict.py, train, results, predict and batch endpoints (sections 4.3 and 3.2).
Done when tests pass for: task detection; time budget keeps the best finished model and lists skipped ones; a failed run is refunded; a stale run becomes failed and can be retrained; training that ends after deletion saves nothing; no test data is used in fitting; batch input is not stored.
```

### Phase 8: charts

```
Follow AGENTS.md. Phase 8: ml/charts, chart endpoint, ChartCard, ChartOptions, dashboard page and PNG/PDF export, phase 1 chart types only (section 4.5). Apply the variant loop to aggregation.
Done when: each type has a spec test, more than 12 categories show 11 plus Other, donut shows 5 plus Other above 6, 100% columns sum to 100, a date column is never the default category axis.
```

### Phase 9: formula engine and what-if

```
Follow AGENTS.md. Phase 9: tokenizer, parser, evaluator, registry, phase 1 functions, lookup upload, validate and what-if endpoints (section 4.6). Apply the variant loop to column evaluation and lookups (include a dictionary-index variant).
Done when: every function has tests including error values and positions; all limits are enforced; code injection attempts are rejected; a 50,000-row lookup finishes within 5 seconds in the benchmark.
```

### Phase 10: workspace screens

```
Follow AGENTS.md. Phase 10: upload, predict setup, results and predictions screens, StepBar, TokenBar, RetentionBar, FormulaBar, analysis selector, following DESIGN exactly.
Done when: the full flow upload, dashboard, train, predict works in a browser; locked steps cannot be opened; loading, empty and error states exist; layouts work at 360, 800 and 1280 px; keyboard use works.
```

### Phase 11: plans, payments, history, admin, email, public pages

```
Follow AGENTS.md. Phase 11: plan page, payments, history and saved reports, profile, four admin pages, token grant, audit log, services/email with outbox and templates, public pages (sections 3 and 5).
Done when tests pass for: repeat and foreign transaction IDs, single approval, premium upgrade and expiry, free user cannot list history, every admin action audited, email retry without double send.
```

### Phase 12: hardening and deployment

```
Follow AGENTS.md. Phase 12: cleanup endpoint and Supabase Cron, rate limits on sign-up-adjacent and costly endpoints, Render configuration, README with setup steps, .env.example check.
Done when: cleanup tests pass; a secret scan is clean; a 50,000-row end-to-end run is timed and measured on Render and the real numbers are written in docs/BENCHMARKS.md; list every untested item.
```

### Run after every phase: review prompt

```
Review the latest pull request against AGENTS.md and docs/ARCHITECTURE.md. List, with file and line: unnecessary or duplicated lines, any ready-made ML use, missing variant benchmarks, security problems, missing tests, and differences from the architecture. Fix them in a new commit and show the real test output.
```
