import { useState } from "react";
import { apiRequest } from "../../api/client.js";
import { Banner } from "../../components/ui/Banner.jsx";
import { Button } from "../../components/ui/Button.jsx";
import { ErrorBanner } from "../../components/ui/ErrorBanner.jsx";
import { Field, TextareaField } from "../../components/ui/Field.jsx";
import { messages, plansConfig } from "../../content/site.js";
import { useAction } from "../../hooks/useAction.js";
import { accountFieldError } from "../../utils/validation.js";
import { FormCard } from "./FormCard.jsx";

const FIELDS = [
  { name: "name", autoComplete: "name" },
  { name: "email", type: "email", autoComplete: "email" },
  { name: "message", component: TextareaField },
];

const EMPTY = Object.fromEntries(FIELDS.map(({ name }) => [name, ""]));

const fieldError = (name, value) => {
  if (!value.trim()) return messages.ui.required_field;
  return name === "email" ? accountFieldError(name, value) : "";
};

/** C8: form whose message is emailed to the team. */
export function ContactForm({ title, help, fields, button, sent }) {
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [isSent, setIsSent] = useState(false);
  const { running, paused, error, run } = useAction();

  const handleSubmit = async (event) => {
    event.preventDefault();
    setIsSent(false);
    const found = Object.fromEntries(
      FIELDS.map(({ name }) => [name, fieldError(name, values[name])])
    );
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    const reply = await run(() => apiRequest("/contact", { method: "POST", body: values }));
    if (!reply) return;
    setValues(EMPTY);
    setIsSent(true);
  };

  return (
    <FormCard title={title} headingLevel="h2" wide>
      <p>{help}</p>
      <form onSubmit={handleSubmit} noValidate>
        {isSent ? <Banner tone="success">{sent}</Banner> : null}
        <ErrorBanner error={error} />
        {FIELDS.map(({ name, component: Control = Field, ...field }) => (
          <Control
            key={name}
            {...field}
            label={fields[name]}
            name={name}
            value={values[name]}
            error={errors[name]}
            maxLength={plansConfig.limits[`contact_${name}_max_length`]}
            required
            onChange={(event) => {
              setValues((current) => ({ ...current, [name]: event.target.value }));
              setErrors((current) => ({ ...current, [name]: "" }));
            }}
          />
        ))}
        <Button type="submit" block loading={running} disabled={paused}>
          {button}
        </Button>
      </form>
    </FormCard>
  );
}
