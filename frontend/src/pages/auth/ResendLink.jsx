import { useState } from "react";
import { sendVerificationLink } from "../../api/supabase.js";
import { Button } from "../../components/ui/Button.jsx";
import { site } from "../../content/site.js";
import { useCountdown } from "../../hooks/useCountdown.js";
import { fillText } from "../../utils/format.js";

const RESEND_WAIT_SECONDS = 60;

/** Button that sends the verification email again, at most once a minute. */
export function ResendLink({ email, justSent = false }) {
  const { resend, resend_wait: resendWait } = site.verify.sent;
  const [secondsLeft, restart] = useCountdown(RESEND_WAIT_SECONDS, justSent);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const handleClick = async () => {
    setSending(true);
    const message = await sendVerificationLink(email);
    setSending(false);
    setError(message);
    if (!message) restart();
  };

  return (
    <>
      <Button
        variant="secondary"
        loading={sending}
        disabled={secondsLeft > 0}
        onClick={handleClick}
      >
        {secondsLeft > 0 ? fillText(resendWait, { seconds: secondsLeft }) : resend}
      </Button>
      {error ? (
        <span className="field-error" role="alert">
          {error}
        </span>
      ) : null}
    </>
  );
}
