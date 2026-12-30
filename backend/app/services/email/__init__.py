from app.services.email.base import EmailProvider
from app.services.email.console import ConsoleEmailProvider
from app.services.email.factory import build_email_provider, build_outbox_service
from app.services.email.outbox import EmailOutboxService, OutboxRepository, SupabaseOutboxRepository
from app.services.email.resend import ResendEmailProvider

__all__ = [
    "ConsoleEmailProvider",
    "EmailOutboxService",
    "EmailProvider",
    "OutboxRepository",
    "ResendEmailProvider",
    "SupabaseOutboxRepository",
    "build_email_provider",
    "build_outbox_service",
]
