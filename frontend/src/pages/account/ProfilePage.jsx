import { useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../../api/client.js";
import { useAuth } from "../../state/auth.jsx";
import { FormTemplate } from "../../templates/page/FormTemplate.jsx";

export function ProfilePage() {
  const { session, me, refreshMe, signOut } = useAuth();
  const profile = me?.profile || {};

  const [name, setName] = useState(profile.name || "");
  const [phone, setPhone] = useState(profile.phone || "");
  const [organization, setOrganization] = useState(profile.organization || "");
  const [jobRole, setJobRole] = useState(profile.job_role || "");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState(null);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    setError(null);
    try {
      await apiRequest("/api/v1/me", {
        method: "PATCH",
        accessToken: session?.access_token,
        body: {
          name: name.trim(),
          phone: phone.trim(),
          organization: organization.trim(),
          job_role: jobRole.trim(),
        },
      });
      if (session) await refreshMe(session);
      setSaved(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <FormTemplate title="Profile" subtitle="Manage your account details.">
      {saved ? (
        <div className="banner banner-success" role="status">
          Profile updated.
        </div>
      ) : null}
      {error ? (
        <div className="banner banner-error" role="alert">
          {error}
        </div>
      ) : null}

      <form onSubmit={handleSave} className="form-card">
        <div className="field-group">
          <label htmlFor="prof-email" className="field-label">
            Email (read-only)
          </label>
          <input
            id="prof-email"
            type="email"
            className="field-input"
            disabled
            value={profile.email || session?.user?.email || ""}
          />
        </div>
        <div className="field-group">
          <label htmlFor="prof-name" className="field-label">
            Name
          </label>
          <input
            id="prof-name"
            type="text"
            className="field-input"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div className="field-group">
          <label htmlFor="prof-phone" className="field-label">
            Phone
          </label>
          <input
            id="prof-phone"
            type="tel"
            className="field-input"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </div>
        <div className="field-group">
          <label htmlFor="prof-org" className="field-label">
            Organization
          </label>
          <input
            id="prof-org"
            type="text"
            className="field-input"
            value={organization}
            onChange={(e) => setOrganization(e.target.value)}
          />
        </div>
        <div className="field-group">
          <label htmlFor="prof-role" className="field-label">
            Job role
          </label>
          <input
            id="prof-role"
            type="text"
            className="field-input"
            value={jobRole}
            onChange={(e) => setJobRole(e.target.value)}
          />
        </div>

        <div className="step-actions">
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Saving..." : "Save changes"}
          </button>
          <Link className="btn btn-secondary" to="/account/change-password">
            Change password
          </Link>
          <button type="button" className="btn btn-secondary" onClick={signOut}>
            Log out
          </button>
        </div>
      </form>
    </FormTemplate>
  );
}
