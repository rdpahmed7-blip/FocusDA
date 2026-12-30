import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { authErrorMessage, pageUrl, supabase } from "../../api/supabase.js";
import { Banner } from "../../components/ui/Banner.jsx";
import { Button } from "../../components/ui/Button.jsx";
import { Field, PasswordField } from "../../components/ui/Field.jsx";
import { site } from "../../content/site.js";
import { useLimitPause } from "../../hooks/useLimitPause.js";
import { usePageMeta } from "../../hooks/usePageMeta.js";
import { BrandPanel } from "../../templates/sections/BrandPanel.jsx";
import { FormCard } from "../../templates/sections/FormCard.jsx";
import { accountFieldError } from "../../utils/validation.js";

const copy = site.signup;

const FIELDS = [
  { name: "name", autoComplete: "name" },
  { name: "email", type: "email", autoComplete: "email" },
  { name: "phone", type: "tel", autoComplete: "tel", help: copy.phone_help },
  { name: "organization", autoComplete: "organization" },
  { name: "job_role", autoComplete: "organization-title" },
  {
    name: "password",
    autoComplete: "new-password",
    help: copy.password_help,
    component: PasswordField,
  },
];

const EMPTY = Object.fromEntries(FIELDS.map((field) => [field.name, ""]));

export function SignupPage() {
  usePageMeta(copy.meta.title, copy.meta.description);
  const navigate = useNavigate();
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const { paused, check } = useLimitPause();
  const [submitting, setSubmitting] = useState(false);

  const validate = (name) =>
    setErrors((current) => ({ ...current, [name]: accountFieldError(name, values[name]) }));

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError("");
    const found = Object.fromEntries(
      FIELDS.map(({ name }) => [name, accountFieldError(name, values[name])])
    );
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;

    setSubmitting(true);
    const { email, password, ...profile } = values;
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: pageUrl(site.verify.path),
        data: Object.fromEntries(
          Object.entries(profile).map(([name, value]) => [name, value.trim()])
        ),
      },
    });
    setSubmitting(false);

    // For an address that already has an account, Supabase answers without identities.
    if (error?.code === "user_already_exists" || data?.user?.identities?.length === 0) {
      setErrors({
        email: (
          <>
            {copy.errors.email_taken} <Link to={site.login.path}>{copy.email_taken_link}</Link>
          </>
        ),
      });
      return;
    }
    if (error) {
      const message = authErrorMessage(error);
      setFormError(message);
      check(message);
      return;
    }
    navigate(site.verify.path, { state: { email: email.trim() } });
  };

  return (
    <div className="signup-split">
      <BrandPanel {...copy.brand} />
      <FormCard title={copy.title} wide>
        <form onSubmit={handleSubmit} noValidate>
          {formError ? <Banner tone="error">{formError}</Banner> : null}
          <div className="form-grid">
            {FIELDS.map(({ name, component: Control = Field, ...field }) => (
              <Control
                key={name}
                {...field}
                label={copy.fields[name]}
                name={name}
                value={values[name]}
                error={errors[name]}
                required
                onChange={(event) =>
                  setValues((current) => ({ ...current, [name]: event.target.value }))
                }
                onBlur={() => validate(name)}
              />
            ))}
          </div>
          <Button type="submit" block loading={submitting} disabled={paused}>
            {copy.button}
          </Button>
          <p className="form-note">
            By creating an account you agree to the <Link to={site.terms.path}>Terms</Link> and{" "}
            <Link to={site.privacy.path}>Privacy Policy</Link>.
          </p>
          <p className="form-note">
            Already have an account? <Link to={site.login.path}>Log in</Link>
          </p>
        </form>
      </FormCard>
    </div>
  );
}
