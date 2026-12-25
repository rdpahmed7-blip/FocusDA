import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { supabase } from "../../api/supabase.js";
import { useAuth } from "../../state/auth.jsx";
import { FormTemplate } from "../../templates/page/FormTemplate.jsx";

export function CheckEmailPage() {
  const location = useLocation();
  const { session } = useAuth();
  const initialEmail = location.state?.email || session?.user?.email || "";
  const [email, setEmail] = useState(initialEmail);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  const handleResend = async (event) => {
    event.preventDefault();
    setStatus("");
    setError("");
    if (!email.trim()) {
      setError("Enter your email address.");
      return;
    }
    if (!supabase) {
      setError("Authentication is not configured.");
      return;
    }

    setSending(true);
    try {
      const { error: resendError } = await supabase.auth.resend({
        type: "signup",
        email: email.trim(),
        options: { emailRedirectTo: `${window.location.origin}/login` },
      });
      if (resendError) {
        setError(resendError.message);
        return;
      }
      setStatus("Verification email sent.");
    } finally {
      setSending(false);
    }
  };

  return (
    <FormTemplate
      title="Check your email"
      subtitle="Click the verification link we sent to activate your account."
    >
      <form onSubmit={handleResend}>
        {status ? <div className="banner banner-success">{status}</div> : null}
        {error ? (
          <div className="banner banner-error" role="alert">
            {error}
          </div>
        ) : null}
        <div className="field-group">
          <label className="field-label" htmlFor="resend-email">
            Email
          </label>
          <input
            id="resend-email"
            className="field-input"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </div>
        <button className="btn btn-secondary btn-block" type="submit" disabled={sending}>
          {sending ? "Sending..." : "Resend verification email"}
        </button>
        <p className="helper-text">
          <Link to="/login">Back to log in</Link>
        </p>
      </form>
    </FormTemplate>
  );
}
