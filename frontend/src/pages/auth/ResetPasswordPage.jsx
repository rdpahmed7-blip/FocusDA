import { useState } from "react";
import { authErrorMessage, emailLink, supabase } from "../../api/supabase.js";
import { Banner } from "../../components/ui/Banner.jsx";
import { Button, ButtonLink } from "../../components/ui/Button.jsx";
import { DrawnIcon } from "../../components/ui/DrawnIcon.jsx";
import { PasswordField } from "../../components/ui/Field.jsx";
import { site } from "../../content/site.js";
import { usePageMeta } from "../../hooks/usePageMeta.js";
import { useAuth } from "../../state/auth.jsx";
import { FormCard } from "../../templates/sections/FormCard.jsx";
import { accountFieldError } from "../../utils/validation.js";

const copy = site.reset;

export function ResetPasswordPage() {
  usePageMeta(copy.meta.title, copy.meta.description);
  const { signOut } = useAuth();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState(
    emailLink.type === "recovery" && !emailLink.failed ? "form" : "expired"
  );
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const found = {
      password: accountFieldError("password", password),
      confirmation: password === confirmation ? "" : copy.mismatch,
    };
    setErrors(found);
    if (found.password || found.confirmation) return;

    setSubmitting(true);
    const { error } = await supabase.auth.updateUser({ password });
    if (error?.name === "AuthSessionMissingError") {
      setStatus("expired");
    } else if (error) {
      setErrors({ form: authErrorMessage(error) });
    } else {
      // The email link signed this browser in; the new password must be used from now on.
      await signOut();
      setStatus("success");
    }
    setSubmitting(false);
  };

  if (status === "success") {
    return (
      <FormCard title={copy.success.title} icon={<DrawnIcon name="check" />}>
        <ButtonLink to={site.login.path} block>
          {copy.success.button}
        </ButtonLink>
      </FormCard>
    );
  }
  if (status === "expired") {
    return (
      <FormCard title={copy.expired.title} icon={<DrawnIcon name="alert" tone="gold" />}>
        <ButtonLink to={site.forgot.path} block>
          {copy.expired.button}
        </ButtonLink>
      </FormCard>
    );
  }
  return (
    <FormCard title={copy.title}>
      <form onSubmit={handleSubmit} noValidate>
        {errors.form ? <Banner tone="error">{errors.form}</Banner> : null}
        <PasswordField
          label={copy.new_password}
          autoComplete="new-password"
          value={password}
          error={errors.password}
          required
          onChange={(event) => setPassword(event.target.value)}
        />
        <PasswordField
          label={copy.confirm_password}
          autoComplete="new-password"
          value={confirmation}
          error={errors.confirmation}
          required
          onChange={(event) => setConfirmation(event.target.value)}
        />
        <Button type="submit" block loading={submitting}>
          {copy.button}
        </Button>
      </form>
    </FormCard>
  );
}
