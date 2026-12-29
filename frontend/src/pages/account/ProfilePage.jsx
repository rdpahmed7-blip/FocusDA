import { useState } from "react";
import { Button, ButtonLink } from "../../components/ui/Button.jsx";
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

export function ProfilePage() {
  const { session, me, refreshMe } = useAuth();
  const request = useApi();
  const { running, error, run } = useAction();
  const [values, setValues] = useState(() =>
    Object.fromEntries(FIELDS.map(({ name }) => [name, me.profile[name] ?? ""]))
  );
  const [errors, setErrors] = useState({});
  const [toast, setToast] = useState("");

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
      setToast("Profile saved.");
    });
  };

  return (
    <AppPage title="Profile" narrow>
      <form className="card" onSubmit={handleSubmit} noValidate>
        <ErrorBanner error={error} />
        <Field label={site.signup.fields.email} type="email" value={me.profile.email} readOnly disabled />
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
        <div className="button-row">
          <Button type="submit" loading={running}>
            Save changes
          </Button>
          <ButtonLink to="/account/change-password" variant="secondary">
            Change password
          </ButtonLink>
        </div>
      </form>
      <Toast message={toast} setMessage={setToast} />
    </AppPage>
  );
}
