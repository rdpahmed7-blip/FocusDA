import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { emailLink, sendVerificationLink } from "../../api/supabase.js";
import { ButtonLink } from "../../components/ui/Button.jsx";
import { DrawnIcon } from "../../components/ui/DrawnIcon.jsx";
import { site } from "../../content/site.js";
import { usePageMeta } from "../../hooks/usePageMeta.js";
import { FormCard } from "../../templates/sections/FormCard.jsx";
import { fillText } from "../../utils/format.js";
import { EmailForm } from "./EmailForm.jsx";
import { ResendLink } from "./ResendLink.jsx";

const copy = site.verify;

export function VerifyEmailPage() {
  usePageMeta(copy.meta.title, copy.meta.description);
  const location = useLocation();
  const [email, setEmail] = useState(location.state?.email ?? "");

  if (emailLink.type === "signup" && !emailLink.failed) {
    return (
      <FormCard title={copy.verified.title} icon={<DrawnIcon name="check" />}>
        <p>{copy.verified.text}</p>
        <ButtonLink to={site.login.path} block>
          {copy.verified.button}
        </ButtonLink>
      </FormCard>
    );
  }

  if (email) {
    return (
      <FormCard title={copy.sent.title} icon={<DrawnIcon name="mail" />}>
        <p>{fillText(copy.sent.text, { email })}</p>
        <div className="button-row">
          <ResendLink email={email} justSent />
          <Link to={site.signup.path}>{copy.sent.change}</Link>
        </div>
        <p className="form-note">
          Already have an account? <Link to={site.login.path}>Log in</Link>
        </p>
      </FormCard>
    );
  }

  const sendLink = async (address) => {
    const message = await sendVerificationLink(address);
    if (!message) setEmail(address);
    return message;
  };

  return emailLink.failed ? (
    <FormCard title={copy.expired.title} icon={<DrawnIcon name="alert" tone="gold" />}>
      <EmailForm button={copy.expired.button} onSend={sendLink} />
    </FormCard>
  ) : (
    <FormCard title={copy.meta.title} icon={<DrawnIcon name="mail" />}>
      <EmailForm button={copy.sent.resend} onSend={sendLink} />
    </FormCard>
  );
}
