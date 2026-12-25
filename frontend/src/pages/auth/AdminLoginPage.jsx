import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../../api/supabase.js";
import { useAuth } from "../../state/auth.jsx";
import { FormTemplate } from "../../templates/page/FormTemplate.jsx";
import messages from "../../../../shared/content/messages.json";

export function AdminLoginPage() {
  const navigate = useNavigate();
  const { refreshMe, signOut } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex,nofollow";
    document.head.appendChild(meta);
    return () => {
      document.head.removeChild(meta);
    };
  }, []);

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

      const me = await refreshMe(data.session);
      if (me?.profile?.role !== "admin") {
        // Non-admins receive the same generic error as bad credentials.
        await signOut();
        setError(messages.ui.login_invalid);
        return;
      }
      if (me.profile.must_change_password) {
        navigate("/account/change-password");
        return;
      }
      navigate("/admin/totp");
    } catch {
      await signOut();
      setError(messages.ui.login_invalid);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <FormTemplate title="Admin log in">
      <form onSubmit={handleSubmit} noValidate>
        {error ? (
          <div className="banner banner-error" role="alert">
            {error}
          </div>
        ) : null}
        <div className="field-group">
          <label className="field-label" htmlFor="admin-email">
            Email
          </label>
          <input
            id="admin-email"
            className="field-input"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </div>
        <div className="field-group">
          <label className="field-label" htmlFor="admin-password">
            Password
          </label>
          <input
            id="admin-password"
            className="field-input"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
        </div>
        <button className="btn btn-primary btn-block" type="submit" disabled={submitting}>
          {submitting ? "Signing in..." : "Log in"}
        </button>
      </form>
    </FormTemplate>
  );
}
