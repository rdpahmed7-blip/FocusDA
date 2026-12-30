from app.config import Settings
from app.services.email.base import EmailProvider
from app.services.email.console import ConsoleEmailProvider
from app.services.email.outbox import EmailOutboxService, SupabaseOutboxRepository
from app.services.email.resend import ResendEmailProvider


def build_email_provider(settings: Settings) -> EmailProvider:
    """Create the email provider named in the environment."""
    return (
        ResendEmailProvider(
            api_key=settings.EMAIL_API_KEY,
            sender=settings.EMAIL_FROM,
            timeout_seconds=float(settings.EMAIL_TIMEOUT_SECONDS),
        )
        if settings.EMAIL_PROVIDER == "resend"
        else ConsoleEmailProvider()
    )


def build_outbox_service(settings: Settings, provider: EmailProvider) -> EmailOutboxService:
    """Connect the outbox to an email provider."""
    return EmailOutboxService(
        repo=SupabaseOutboxRepository(
            supabase_url=settings.SUPABASE_URL,
            secret_key=settings.SUPABASE_SECRET_KEY,
        ),
        provider=provider,
        reply_to=settings.EMAIL_REPLY_TO,
    )
