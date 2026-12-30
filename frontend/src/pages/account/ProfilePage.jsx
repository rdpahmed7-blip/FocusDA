import { useState } from "react";
import { useBlocker } from "react-router-dom";
import { authErrorMessage, pageUrl, supabase } from "../../api/supabase.js";
import { Button } from "../../components/ui/Button.jsx";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog.jsx";
import { ErrorBanner } from "../../components/ui/ErrorBanner.jsx";
import { Field } from "../../components/ui/Field.jsx";
import { Toast } from "../../components/ui/Toast.jsx";
import { site } from "../../content/site.js";
import { useAction } from "../../hooks/useAction.js";
import { useApi } from "../../hooks/useApi.js";
import { useAuth } from "../../state/auth.jsx";
import { AppPage } from "../../templates/page/AppPage.jsx";
import { accountFieldError } from "../../utils/validation.js";

const FIELDS = [
  { name: "name", autoComplete: "name" },
  { name: "phone", type: "tel", autoComplete: "tel" },
  { name: "organization", autoComplete: "organization" },
  { name: "job_role", autoComplete: "organization-title" },
];

function PasswordCard({ email, onSent }) {
  const { running, error, run } = useAction();
  const sendLink = () =>
    run(async () => {
      const { error: failure } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: pageUrl(site.reset.path),
      });
      if (failure) throw new Error(authErrorMessage(failure));
      onSent();
    });
  return (
    <section className="card">
      <h2>Password</h2>
      <ErrorBanner error={error} />
      <Button variant="secondary" loading={running} onClick={sendLink}>
        Send password reset link
      </Button>
    </section>
  );
}

function LeaveDialog({ blocker }) {
  if (blocker.state !== "blocked") return null;
  return (
    <ConfirmDialog
      title="You have unsaved changes. Leave page?"
      confirm="Leave page"
      onConfirm={() => blocker.proceed()}
      onClose={() => blocker.reset()}
    />
  );
}

export function ProfilePage() {
  const { session, me, refreshMe } = useAuth();
  const request = useApi();
  const { running, error, run } = useAction();
  const [values, setValues] = useState(() =>
    Object.fromEntries(FIELDS.map(({ name }) => [name, me.profile[name] ?? ""]))
  );
  const [errors, setErrors] = useState({});
  const [toast, setToast] = useState("");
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
      setToast("Profile updated.");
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
          <Button type="submit" loading={running}>
            Save changes
          </Button>
        </form>
        <PasswordCard email={me.profile.email} onSent={() => setToast("Password reset link sent.")} />
      </div>
      <LeaveDialog blocker={blocker} />
      <Toast message={toast} setMessage={setToast} />
    </AppPage>
  );
}
