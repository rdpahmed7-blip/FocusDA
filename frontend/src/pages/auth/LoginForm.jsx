import { useState } from "react";
import { useLocation } from "react-router-dom";
import { authErrorMessage, supabase } from "../../api/supabase.js";
import { Banner } from "../../components/ui/Banner.jsx";
import { Button } from "../../components/ui/Button.jsx";
import { Field, PasswordField } from "../../components/ui/Field.jsx";
import { Spinner } from "../../components/ui/Spinner.jsx";
import { messages, site } from "../../content/site.js";
import { useLimitPause } from "../../hooks/useLimitPause.js";
import { useSlowWait } from "../../hooks/useSlowWait.js";
import { useAuth } from "../../state/auth.jsx";
import { ResendLink } from "./ResendLink.jsx";

const copy = site.login;

/** Email and password form; `onSignedIn` may return an error message to show. */
export function LoginForm({ onSignedIn, children }) {
  const { refreshMe } = useAuth();
  const { state } = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [unverified, setUnverified] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const { paused, check } = useLimitPause();
  const slow = useSlowWait(submitting);

  const signIn = async () => {
    const { data, error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (signInError?.code === "email_not_confirmed") {
      setUnverified(true);
      return "";
    }
    if (signInError?.code === "invalid_credentials") return messages.ui.login_invalid;
    if (signInError) return authErrorMessage(signInError);
    try {
      const profile = await refreshMe(data.session);
      return (await onSignedIn?.(profile)) ?? "";
    } catch (requestError) {
      return requestError.message;
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setUnverified(false);
    if (!email.trim() || !password) {
      setError(messages.ui.login_invalid);
      return;
    }
    setSubmitting(true);
    const message = await signIn();
    setError(message);
    check(message);
    setSubmitting(false);
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      {state?.ended ? <Banner>{messages.ui.session_ended}</Banner> : null}
      {error ? <Banner tone="error">{error}</Banner> : null}
      {unverified ? (
        <Banner tone="warning">
          <p>{copy.unverified}</p>
          <ResendLink email={email.trim()} />
        </Banner>
      ) : null}
      <Field
        label="Email"
        type="email"
        autoComplete="email"
        value={email}
        required
        onChange={(event) => setEmail(event.target.value)}
      />
      <PasswordField
        label="Password"
        autoComplete="current-password"
        value={password}
        required
        onChange={(event) => setPassword(event.target.value)}
      />
      <Button type="submit" block loading={submitting} disabled={paused}>
        {copy.button}
      </Button>
      {slow ? <Spinner label={copy.waking} /> : null}
      {children}
    </form>
  );
}
