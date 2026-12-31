import logging

from app.core.errors import AppError
from app.schemas.contact import ContactRequest
from app.services.email import EmailProvider
from app.services.email.outbox import load_email_subjects, render_email_template

logger = logging.getLogger(__name__)

TEMPLATE = "contact_message"


def send_contact_message(
    provider: EmailProvider, recipient: str | None, message: ContactRequest, site_url: str
) -> None:
    """Email a visitor's message to the team; replies go to the visitor.

    The outbox keeps no email text, so it could not repeat a failed message. The visitor
    is told instead and still has the text on screen.
    """
    if not recipient:
        logger.error("Contact message refused: CONTACT_EMAIL is not set")
        raise _not_sent()
    html, text = render_email_template(TEMPLATE, {**message.model_dump(), "site_url": site_url})
    try:
        provider.send(
            to=recipient,
            subject=load_email_subjects()[TEMPLATE],
            html=html,
            text=text,
            reply_to=message.email,
        )
    except Exception as exc:
        logger.error("Contact message not sent: %s", type(exc).__name__)
        raise _not_sent() from exc


def _not_sent() -> AppError:
    return AppError(
        502,
        "CONTACT_NOT_SENT",
        "Your message was not sent.",
        "Please try again in a moment.",
    )
