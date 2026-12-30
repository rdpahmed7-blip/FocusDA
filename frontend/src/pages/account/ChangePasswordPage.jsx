import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "../../components/ui/Button.jsx";
import { DrawnIcon } from "../../components/ui/DrawnIcon.jsx";
import { ErrorBanner } from "../../components/ui/ErrorBanner.jsx";
import { PasswordField } from "../../components/ui/Field.jsx";
import { plansConfig, site } from "../../content/site.js";
import { useAction } from "../../hooks/useAction.js";
import { useApi } from "../../hooks/useApi.js";
import { usePageMeta } from "../../hooks/usePageMeta.js";
import { useAuth } from "../../state/auth.jsx";
import { FormCard } from "../../templates/sections/FormCard.jsx";

const TITLE = "Change password";

export function ChangePasswordPage() {
  usePageMeta(TITLE);
  const navigate = useNavigate();
  const { me, signOut } = useAuth();
  const request = useApi();
  const { running, error, run } = useAction();
  const [values, setValues] = useState({ current: "", next: "", confirmation: "" });
  const [errors, setErrors] = useState({});

  const isAdmin = me.profile.role === "admin";
  const { admin_password_min_length: adminLength, user_password_min_length: userLength } =
    plansConfig.limits;
  const minLength = isAdmin ? adminLength : userLength;
  const lengthRule = `At least ${minLength} characters.`;

  const handleSubmit = (event) => {
    event.preventDefault();
    const found = {
      next: values.next.length < minLength ? lengthRule : "",
      confirmation: values.next === values.confirmation ? "" : site.reset.mismatch,
    };
    setErrors(found);
    if (found.next || found.confirmation) return;
    run(async () => {
      await request("/me/password-changed", {
        method: "POST",
        body: { current_password: values.current, new_password: values.next },
      });
      // Leaving first keeps the guards from sending the signed-out admin to the user log in.
      navigate(isAdmin ? "/admin/login" : site.login.path, { replace: true });
      await signOut();
    });
  };

  const field = (name, label, autoComplete, help) => (
    <PasswordField
      label={label}
      autoComplete={autoComplete}
      help={help}
      error={errors[name]}
      required
      value={values[name]}
      onChange={(event) => setValues({ ...values, [name]: event.target.value })}
    />
  );

  return (
    <FormCard title={TITLE} icon={<DrawnIcon name="lock" />} secure={isAdmin}>
      <form onSubmit={handleSubmit}>
        <ErrorBanner error={error} />
        {field("current", "Current password", "current-password")}
        {field("next", site.reset.new_password, "new-password", lengthRule)}
        {field("confirmation", site.reset.confirm_password, "new-password")}
        <Button type="submit" block loading={running}>
          {site.reset.button}
        </Button>
      </form>
    </FormCard>
  );
}
