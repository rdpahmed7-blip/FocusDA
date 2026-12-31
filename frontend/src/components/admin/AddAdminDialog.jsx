import { useState } from "react";
import { messages, plansConfig } from "../../content/site.js";
import { useApi } from "../../hooks/useApi.js";
import { fillText } from "../../utils/format.js";
import { ConfirmDialog } from "../ui/ConfirmDialog.jsx";
import { Field, PasswordField } from "../ui/Field.jsx";

const COPY = messages.dialogs.add_admin;
const {
  admin_password_min_length: MIN_PASSWORD,
  contact_name_max_length: MAX_NAME,
  contact_email_max_length: MAX_EMAIL,
} = plansConfig.limits;

export function AddAdminDialog({ onDone, onClose }) {
  const request = useApi();
  const [values, setValues] = useState({ name: "", email: "", initial_password: "" });
  const field = (key) => ({
    required: true,
    value: values[key],
    onChange: (event) => setValues({ ...values, [key]: event.target.value }),
  });
  const create = async () => {
    await request("/admin/admins", { method: "POST", body: values });
    await onDone();
  };
  return (
    <ConfirmDialog copy={COPY} onConfirm={create} onClose={onClose}>
      <Field label="Name" autoComplete="off" maxLength={MAX_NAME} {...field("name")} />
      <Field
        label="Email"
        type="email"
        autoComplete="off"
        maxLength={MAX_EMAIL}
        {...field("email")}
      />
      <PasswordField
        label="First password"
        autoComplete="new-password"
        minLength={MIN_PASSWORD}
        help={fillText(COPY.password_help, { length: MIN_PASSWORD })}
        {...field("initial_password")}
      />
    </ConfirmDialog>
  );
}
