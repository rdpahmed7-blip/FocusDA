from fastapi import APIRouter, Request

from app.core.rate_limit import enforce_rate_limit
from app.schemas.contact import ContactRequest
from app.services.contact import send_contact_message

router = APIRouter(prefix="/api/v1", tags=["contact"])


@router.post("/contact")
def contact(payload: ContactRequest, request: Request) -> dict[str, bool]:
    # The form is public, so a total limit protects the inbox from changing sender addresses.
    enforce_rate_limit(request, "contact_sender", payload.email.lower())
    enforce_rate_limit(request, "contact_total", "all")
    send_contact_message(
        request.app.state.email_provider,
        request.app.state.settings.CONTACT_EMAIL,
        payload,
        request.app.state.settings.site_url,
    )
    return {"ok": True}
