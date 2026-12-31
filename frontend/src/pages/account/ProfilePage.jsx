import { useState } from "react";
import { useBlocker } from "react-router-dom";
import { authError, pageUrl, supabase } from "../../api/supabase.js";
import { Button } from "../../components/ui/Button.jsx";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog.jsx";
import { ErrorBanner } from "../../components/ui/ErrorBanner.jsx";
import { Field } from "../../components/ui/Field.jsx";
import { messages, plansConfig, site } from "../../content/site.js";
import { useAction } from "../../hooks/useAction.js";
import { useApi } from "../../hooks/useApi.js";
import { useAuth } from "../../state/auth.jsx";
import { useToast } from "../../state/toasts.jsx";
import { AppPage } from "../../templates/page/AppPage.jsx";
import { accountFieldError } from "../../utils/validation.js";

const maxLength = plansConfig.limits.profile_field_max_length;

const FIELDS = [
  { name: "name", autoComplete: "name", maxLength },
  { name: "phone", type: "tel", autoComplete: "tel" },
  { name: "organization", autoComplete: "organization", maxLength },
  { name: "job_role", autoComplete: "organization-title", maxLength },
];

function PasswordCard({ email, onSent }) {
  const { running, paused, error, run } = useAction();
  const sendLink = () =>
    run(async () => {
      const { error: failure } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: pageUrl(site.reset.path),
      });
      if (failure) throw authError(failure);
      onSent();
    });
  return (
    <section className="card">
      <h2>Password</h2>
      <ErrorBanner error={error} />
      <Button variant="secondary" loading={running} disabled={paused} onClick={sendLink}>
        Send password reset link
      </Button>
    </section>
  );
}

function LeaveDialog({ blocker }) {
  if (blocker.state !== "blocked") return null;
  return (
    <ConfirmDialog
      copy={messages.dialogs.leave_unsaved}
      onConfirm={() => blocker.proceed()}
      onClose={() => blocker.reset()}
    />
  );
}

export function ProfilePage() {
  const { session, me, refreshMe } = useAuth();
  const request = useApi();
  const { running, paused, error, run } = useAction();
  const [values, setValues] = useState(() =>
    Object.fromEntries(FIELDS.map(({ name }) => [name, me.profile[name] ?? ""]))
  );
  const [errors, setErrors] = useState({});
  const showToast = useToast();
  const unsaved = FIELDS.some(({ name }) => values[name].trim() !== (me.profile[name] ?? ""));
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      unsaved && currentLocation.pathname !== nextLocation.pathname
  );

  const handleSubmit = (event) => {
    event.preventDefault();
    const found = Object.fromEntries(
      FIELDS.map(({ name }) => [name, accountFieldError(name, values[name])])
    );
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    run(async () => {
      const body = Object.fromEntries(FIELDS.map(({ name }) => [name, values[name].trim()]));
      await request("/me", { method: "PATCH", body });
      await refreshMe(session);
      showToast(messages.toasts.profile_saved);
    });
  };

  return (
    <AppPage title="Profile">
      <div className="two-columns">
        <form className="card" onSubmit={handleSubmit} noValidate>
          <ErrorBanner error={error} />
          {FIELDS.map(({ name, ...field }) => (
            <Field
              key={name}
              {...field}
              label={site.signup.fields[name]}
              value={values[name]}
              error={errors[name]}
              onBlur={() =>
                setErrors((current) => ({
                  ...current,
                  [name]: accountFieldError(name, values[name]),
                }))
              }
              onChange={(event) =>
                setValues((current) => ({ ...current, [name]: event.target.value }))
              }
            />
          ))}
          <Field label={site.signup.fields.email} type="email" value={me.profile.email} readOnly disabled />
          <Button type="submit" loading={running} disabled={paused}>
            Save changes
          </Button>
        </form>
        <PasswordCard email={me.profile.email} onSent={() => showToast("Password reset link sent.")} />
      </div>
      <LeaveDialog blocker={blocker} />
    </AppPage>
  );
}
