import { useId, useState } from "react";

function FieldShell({ id, label, error, help, children }) {
  return (
    <div className="field-group">
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      {children}
      {error ? (
        <span className="field-error" id={`${id}-note`} role="alert">
          {error}
        </span>
      ) : help ? (
        <span className="helper-text" id={`${id}-note`}>
          {help}
        </span>
      ) : null}
    </div>
  );
}

function controlProps(id, error, help) {
  return {
    id,
    className: `field-input ${error ? "field-input-error" : ""}`,
    "aria-invalid": Boolean(error) || undefined,
    "aria-describedby": error || help ? `${id}-note` : undefined,
  };
}

export function Field({ label, error, help, ...input }) {
  const id = useId();
  return (
    <FieldShell id={id} label={label} error={error} help={help}>
      <input {...controlProps(id, error, help)} {...input} />
    </FieldShell>
  );
}

export function SelectField({ label, error, help, options, placeholder, ...select }) {
  const id = useId();
  return (
    <FieldShell id={id} label={label} error={error} help={help}>
      <select {...controlProps(id, error, help)} {...select}>
        {placeholder ? <option value="">{placeholder}</option> : null}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </FieldShell>
  );
}

export function PasswordField({ label, error, help, ...input }) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return (
    <FieldShell id={id} label={label} error={error} help={help}>
      <div className="password-control">
        <input
          {...controlProps(id, error, help)}
          type={visible ? "text" : "password"}
          {...input}
        />
        <button
          type="button"
          className="password-toggle"
          aria-pressed={visible}
          aria-label={visible ? "Hide password" : "Show password"}
          onClick={() => setVisible(!visible)}
        >
          {visible ? "Hide" : "Show"}
        </button>
      </div>
    </FieldShell>
  );
}
