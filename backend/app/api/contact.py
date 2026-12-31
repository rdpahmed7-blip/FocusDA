from fastapi import APIRouter, Request

from app.core.rate_limit import enforce_rate_limit, visitor_address
from app.schemas.contact import ContactRequest
from app.services.contact import send_contact_message

router = APIRouter(prefix="/api/v1", tags=["contact"])


@router.post("/contact")
def contact(payload: ContactRequest, request: Request) -> dict[str, bool]:
    # The form is public, so the totals protect the inbox and the email allowance from visitors
    # who keep changing their address. The visitor comes first: blocked ones use up no total.
    enforce_rate_limit(request, "contact_visitor", visitor_address(request))
    enforce_rate_limit(request, "contact_sender", payload.email.lower())
    enforce_rate_limit(request, "contact_total", "all")
    enforce_rate_limit(request, "contact_daily", "all")
    send_contact_message(
        request.app.state.email_provider,
        request.app.state.settings.CONTACT_EMAIL,
        payload,
        request.app.state.settings.site_url,
    )
    return {"ok": True}
