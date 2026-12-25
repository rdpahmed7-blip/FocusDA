import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "../../api/supabase.js";
import { useAuth } from "../../state/auth.jsx";
import { FormTemplate } from "../../templates/page/FormTemplate.jsx";
import messages from "../../../../shared/content/messages.json";

export function LoginPage() {
  const navigate = useNavigate();
  const { refreshMe } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    if (!supabase) {
      setError("Authentication is not configured.");
      return;
    }

    setSubmitting(true);
    try {
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (signInError || !data.session) {
        setError(messages.ui.login_invalid);
        return;
      }
      if (!data.session.user?.email_confirmed_at) {
        navigate("/check-email", { state: { email: email.trim() } });
        return;
      }
      const me = await refreshMe(data.session);
      if (me?.profile?.role === "admin" && me.profile.must_change_password) {
        navigate("/account/change-password");
        return;
      }
      navigate("/workspace");
    } catch {
      setError(messages.ui.login_invalid);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <FormTemplate title="Log in">
      <form onSubmit={handleSubmit} noValidate>
        {error ? (
          <div className="banner banner-error" role="alert">
            {error}
          </div>
        ) : null}
        <div className="field-group">
          <label className="field-label" htmlFor="login-email">
            Email
          </label>
          <input
            id="login-email"
            className="field-input"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </div>
        <div className="field-group">
          <label className="field-label" htmlFor="login-password">
            Password
          </label>
          <input
            id="login-password"
            className="field-input"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
        </div>
        <button className="btn btn-primary btn-block" type="submit" disabled={submitting}>
          {submitting ? "Logging in..." : "Log in"}
        </button>
        <p className="helper-text">
          <Link to="/reset-password">Forgot password?</Link>
        </p>
        <p className="helper-text">
          New to FocusDA? <Link to="/signup">Create account</Link>
        </p>
      </form>
    </FormTemplate>
  );
}
