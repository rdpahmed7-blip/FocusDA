import os

TEST_ENV = {
    "APP_ENV": "test",
    "APP_CORS_ORIGINS": "http://localhost:5173",
    "SUPABASE_URL": "https://example.supabase.co",
    "SUPABASE_PUBLISHABLE_KEY": "pub-key-test",
    "SUPABASE_SECRET_KEY": "sec-key-test",
    "SUPABASE_JWT_ISSUER": "https://example.supabase.co/auth/v1",
    "SUPABASE_JWKS_URL": "https://example.supabase.co/auth/v1/.well-known/jwks.json",
    "SUPABASE_TEMP_BUCKET": "focusda-temp",
    "CLEANUP_SECRET": "a" * 64,
    "EMAIL_PROVIDER": "console",
    "EMAIL_API_KEY": "test-email-key",
    "EMAIL_FROM": "noreply@example.com",
}

for key, value in TEST_ENV.items():
    os.environ.setdefault(key, value)
