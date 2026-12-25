import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "../../api/supabase.js";
import { FormTemplate } from "../../templates/page/FormTemplate.jsx";
import plansConfig from "../../../../shared/config/plans.json";

const PHONE_REGEX = /^[0-9+\-\s()]{7,20}$/;
const MIN_PASSWORD = plansConfig.limits.user_password_min_length;

function validateField(name, value) {
  const trimmed = value.trim();
  if (!trimmed) return "This field is required.";
  if (name === "email" && !trimmed.includes("@")) return "Enter a valid email address.";
  if (name === "phone" && !PHONE_REGEX.test(trimmed)) return "Enter a valid phone number.";
  if (name === "password" && value.length < MIN_PASSWORD) {
    return `Password must be at least ${MIN_PASSWORD} characters.`;
  }
  return "";
}

export function SignupPage() {
  const navigate = useNavigate();
  const [fields, setFields] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    organization: "",
    job_role: "",
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFields((prev) => ({ ...prev, [name]: value }));
  };

  const handleBlur = (event) => {
    const { name, value } = event.target;
    setErrors((prev) => ({ ...prev, [name]: validateField(name, value) }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError("");
    const nextErrors = {};
    for (const [name, value] of Object.entries(fields)) {
      const error = validateField(name, value);
      if (error) nextErrors[name] = error;
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    if (!supabase) {
      setFormError("Authentication is not configured.");
      return;
    }

    setSubmitting(true);
    try {
      const email = fields.email.trim();
      const { error } = await supabase.auth.signUp({
        email,
        password: fields.password,
        options: {
          emailRedirectTo: `${window.location.origin}/login`,
          data: {
            name: fields.name.trim(),
            phone: fields.phone.trim(),
            organization: fields.organization.trim(),
            job_role: fields.job_role.trim(),
          },
        },
      });
      if (error) {
        setFormError(error.message);
        return;
      }
      navigate("/check-email", { state: { email } });
    } finally {
      setSubmitting(false);
    }
  };

  const renderInput = (name, label, type = "text", autoComplete = undefined) => (
    <div className="field-group">
      <label className="field-label" htmlFor={`signup-${name}`}>
        {label}
      </label>
      <input
        id={`signup-${name}`}
        className={`field-input${errors[name] ? " field-input-error" : ""}`}
        name={name}
        type={type}
        value={fields[name]}
        onChange={handleChange}
        onBlur={handleBlur}
        autoComplete={autoComplete}
        required
      />
      {errors[name] ? (
        <span className="field-error" role="alert">
          {errors[name]}
        </span>
      ) : null}
    </div>
  );

  return (
    <FormTemplate
      title="Create your account"
      subtitle="We will email a link to verify your address."
    >
      <form onSubmit={handleSubmit} noValidate>
        {formError ? (
          <div className="banner banner-error" role="alert">
            {formError}
          </div>
        ) : null}
        {renderInput("name", "Full name", "text", "name")}
        {renderInput("email", "Email", "email", "email")}
        {renderInput("phone", "Phone number", "tel", "tel")}
        {renderInput("password", "Password", "password", "new-password")}
        {renderInput("organization", "Organization", "text", "organization")}
        {renderInput("job_role", "Job role", "text", "organization-title")}
        <button className="btn btn-primary btn-block" type="submit" disabled={submitting}>
          {submitting ? "Creating account..." : "Create account"}
        </button>
        <p className="helper-text">Password: at least {MIN_PASSWORD} characters.</p>
        <p className="helper-text">
          The phone number is stored for contact only and is not verified.
        </p>
        <p className="helper-text">
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </form>
    </FormTemplate>
  );
}
