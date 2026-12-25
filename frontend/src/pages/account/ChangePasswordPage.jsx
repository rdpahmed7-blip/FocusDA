import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiRequest } from "../../api/client.js";
import { useAuth } from "../../state/auth.jsx";
import { FormTemplate } from "../../templates/page/FormTemplate.jsx";
import plansConfig from "../../../../shared/config/plans.json";

export function ChangePasswordPage() {
  const navigate = useNavigate();
  const { session, me, signOut } = useAuth();
  const isAdmin = me?.profile?.role === "admin";
  const minLength = isAdmin
    ? plansConfig.limits.admin_password_min_length
    : plansConfig.limits.user_password_min_length;

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (newPassword.length < minLength) {
      setError(`Password must be at least ${minLength} characters.`);
      return;
    }
    if (newPassword === currentPassword) {
      setError("New password must be different from your current password.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      await apiRequest("/api/v1/me/password-changed", {
        method: "POST",
        accessToken: session?.access_token,
        body: {
          current_password: currentPassword,
          new_password: newPassword,
        },
      });
      await signOut();
      navigate(isAdmin ? "/admin/login" : "/login", { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <FormTemplate
      title="Change password"
      subtitle={`New password must be at least ${minLength} characters.`}
    >
      <form onSubmit={handleSubmit}>
        {error ? (
          <div className="banner banner-error" role="alert">
            {error}
          </div>
        ) : null}
        <div className="field-group">
          <label className="field-label" htmlFor="current-password">
            Current password
          </label>
          <input
            id="current-password"
            className="field-input"
            type="password"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
            required
          />
        </div>
        <div className="field-group">
          <label className="field-label" htmlFor="new-password">
            New password
          </label>
          <input
            id="new-password"
            className="field-input"
            type="password"
            autoComplete="new-password"
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            required
          />
        </div>
        <div className="field-group">
          <label className="field-label" htmlFor="confirm-password">
            Confirm new password
          </label>
          <input
            id="confirm-password"
            className="field-input"
            type="password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            required
          />
        </div>
        <button className="btn btn-primary btn-block" type="submit" disabled={submitting}>
          {submitting ? "Updating..." : "Update password"}
        </button>
      </form>
    </FormTemplate>
  );
}
