import { useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../../api/supabase.js";
import { FormTemplate } from "../../templates/page/FormTemplate.jsx";
import plansConfig from "../../../../shared/config/plans.json";

const MIN_PASSWORD = plansConfig.limits.user_password_min_length;

export function ResetPasswordPage() {
  const [email, setEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const isRecovery = window.location.hash.includes("type=recovery");

  const handleRequestReset = async (event) => {
    event.preventDefault();
    setStatus("");
    setError("");
    if (!supabase) {
      setError("Authentication is not configured.");
      return;
    }

    setSubmitting(true);
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (resetError) {
        setError(resetError.message);
        return;
      }
      setStatus("If that email exists, a reset link has been sent.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdatePassword = async (event) => {
    event.preventDefault();
    setStatus("");
    setError("");
    if (newPassword.length < MIN_PASSWORD) {
      setError(`Password must be at least ${MIN_PASSWORD} characters.`);
      return;
    }
    if (!supabase) {
      setError("Authentication is not configured.");
      return;
    }

    setSubmitting(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });
      if (updateError) {
        setError(updateError.message);
        return;
      }
      setStatus("Password updated. You can now log in.");
    } finally {
      setSubmitting(false);
    }
  };

  if (isRecovery) {
    return (
      <FormTemplate title="Set a new password">
        <form onSubmit={handleUpdatePassword}>
          {status ? <div className="banner banner-success">{status}</div> : null}
          {error ? (
            <div className="banner banner-error" role="alert">
              {error}
            </div>
          ) : null}
          <div className="field-group">
            <label className="field-label" htmlFor="reset-password">
              New password
            </label>
            <input
              id="reset-password"
              className="field-input"
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              required
            />
          </div>
          <button className="btn btn-primary btn-block" type="submit" disabled={submitting}>
            {submitting ? "Updating..." : "Update password"}
          </button>
          <p className="helper-text">
            <Link to="/login">Back to log in</Link>
          </p>
        </form>
      </FormTemplate>
    );
  }

  return (
    <FormTemplate
      title="Reset password"
      subtitle="We will email a time-limited link to set a new password."
    >
      <form onSubmit={handleRequestReset}>
        {status ? <div className="banner banner-success">{status}</div> : null}
        {error ? (
          <div className="banner banner-error" role="alert">
            {error}
          </div>
        ) : null}
        <div className="field-group">
          <label className="field-label" htmlFor="reset-email">
            Email
          </label>
          <input
            id="reset-email"
            className="field-input"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </div>
        <button className="btn btn-primary btn-block" type="submit" disabled={submitting}>
          {submitting ? "Sending..." : "Send reset link"}
        </button>
        <p className="helper-text">
          <Link to="/login">Back to log in</Link>
        </p>
      </form>
    </FormTemplate>
  );
}
