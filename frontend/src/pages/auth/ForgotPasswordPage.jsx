import { useState } from "react";
import { Link } from "react-router-dom";
import { authErrorMessage, pageUrl, supabase } from "../../api/supabase.js";
import { DrawnIcon } from "../../components/ui/DrawnIcon.jsx";
import { site } from "../../content/site.js";
import { usePageMeta } from "../../hooks/usePageMeta.js";
import { FormCard } from "../../templates/sections/FormCard.jsx";
import { EmailForm } from "./EmailForm.jsx";

const copy = site.forgot;

export function ForgotPasswordPage() {
  usePageMeta(copy.meta.title, copy.meta.description);
  const [sent, setSent] = useState(false);

  const sendLink = async (email) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: pageUrl(site.reset.path),
    });
    if (error) return authErrorMessage(error);
    setSent(true);
    return "";
  };

  const backLink = (
    <p className="form-note">
      <Link to={site.login.path}>{copy.back}</Link>
    </p>
  );

  return (
    <FormCard title={copy.title} icon={sent ? <DrawnIcon name="mail" /> : null}>
      {sent ? (
        <div key="sent" className="page-fade" role="status">
          <p>{copy.sent}</p>
          {backLink}
        </div>
      ) : (
        <EmailForm button={copy.button} onSend={sendLink}>
          {backLink}
        </EmailForm>
      )}
    </FormCard>
  );
}
