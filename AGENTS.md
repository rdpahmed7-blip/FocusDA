# AGENTS.md

1. docs/ARCHITECTURE.md is the source of truth. PRD and DESIGN supply screens, messages, price and payment method. If something is missing or conflicts, ask; never invent it.
2. Build only the current phase. No Phase 2 features, no extra features, no extra libraries without asking.
3. No unnecessary lines: no dead or commented-out code, unused imports or variables, debug prints, placeholders, TODOs or duplicated logic. Comments explain why only. Never drop validation, error handling, security or tests to make code shorter.
4. All ML (models, preprocessing, split, cross-validation, metrics) is written from scratch with Python and NumPy. pandas only reads and cleans data. scikit-learn only inside tests as a reference.
5. Scalable code: one responsibility per module, shared logic written once, limits from shared/config or environment, loops or vectorised operations instead of repeated blocks.
6. Variant loop for every computational function: write 3 to 4 variants in benchmarks/, give all the same tests, benchmark at 1,000, 10,000 and 50,000 rows (median of 5 runs, peak memory), put only the fastest correct one in app code, delete the others. Repeat only while a round improves the best time by 10% or more, at most 3 rounds. Record results in docs/BENCHMARKS.md.
7. Security: no secrets in code, logs or commits; only .env.example is committed; never eval or exec; never log personal data; never store the original upload.
8. English for all names, comments, commits and documents.
9. Finish each task by running tests, lint and build. Open a pull request listing files changed, commands run with their real output, and anything not done or not tested. Never claim a test passed if it did not run.
