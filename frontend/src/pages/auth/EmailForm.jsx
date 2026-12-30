import { useState } from "react";
import { Button } from "../../components/ui/Button.jsx";
import { Field } from "../../components/ui/Field.jsx";
import { site } from "../../content/site.js";
import { useLimitPause } from "../../hooks/useLimitPause.js";
import { accountFieldError } from "../../utils/validation.js";

/** One email field and one button; `onSend` returns an error message or an empty string. */
export function EmailForm({ button, onSend, children }) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const { paused, check } = useLimitPause();
  const [sending, setSending] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const invalid = accountFieldError("email", email);
    if (invalid) {
      setError(invalid);
      return;
    }
    setSending(true);
    const message = await onSend(email.trim());
    setSending(false);
    setError(message);
    check(message);
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      <Field
        label={site.signup.fields.email}
        type="email"
        autoComplete="email"
        value={email}
        error={error}
        required
        onChange={(event) => setEmail(event.target.value)}
      />
      <Button type="submit" block loading={sending} disabled={paused}>
        {button}
      </Button>
      {children}
    </form>
  );
}
