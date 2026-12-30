import { useId, useState } from "react";
import { messages, site } from "../../content/site.js";

function nativeMessage({ validity, type, validationMessage }) {
  if (validity.valueMissing) return messages.ui.required_field;
  return validity.typeMismatch && type === "email" ? site.signup.errors.email : validationMessage;
}

/** Show what the browser's own check found under the field instead of in the browser's bubble. */
function useNativeCheck(error, onChange) {
  const [found, setFound] = useState("");
  const handlers = {
    onInvalid: (event) => {
      event.preventDefault();
      const control = event.target;
      setFound(nativeMessage(control));
      if (control.form?.querySelector(":is(input, select, textarea):invalid") === control) control.focus();
    },
    onChange: (event) => {
      setFound("");
      onChange?.(event);
    },
  };
  return [error || found, handlers];
}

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

function controlProps(id, error, help, marked) {
  const invalid = Boolean(error) || marked;
  return {
    id,
    className: `field-input ${invalid ? "field-input-error" : ""}`,
    "aria-invalid": invalid || undefined,
    "aria-describedby": error || help ? `${id}-note` : undefined,
  };
}

/** `marked` highlights the field when a message elsewhere explains its problem. */
export function Field({ label, error, marked = false, help, onChange, ...input }) {
  const id = useId();
  const [shown, handlers] = useNativeCheck(error, onChange);
  return (
    <FieldShell id={id} label={label} error={shown} help={help}>
      <input {...controlProps(id, shown, help, marked)} {...input} {...handlers} />
    </FieldShell>
  );
}

export function TextareaField({ label, error, help, onChange, ...textarea }) {
  const id = useId();
  const [shown, handlers] = useNativeCheck(error, onChange);
  return (
    <FieldShell id={id} label={label} error={shown} help={help}>
      <textarea rows={5} {...controlProps(id, shown, help)} {...textarea} {...handlers} />
    </FieldShell>
  );
}

export function SelectField({ label, error, help, options, placeholder, onChange, ...select }) {
  const id = useId();
  const [shown, handlers] = useNativeCheck(error, onChange);
  return (
    <FieldShell id={id} label={label} error={shown} help={help}>
      <select {...controlProps(id, shown, help)} {...select} {...handlers}>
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

export function PasswordField({ label, error, help, onChange, ...input }) {
  const id = useId();
  const [shown, handlers] = useNativeCheck(error, onChange);
  const [visible, setVisible] = useState(false);
  return (
    <FieldShell id={id} label={label} error={shown} help={help}>
      <div className="password-control">
        <input
          {...controlProps(id, shown, help)}
          type={visible ? "text" : "password"}
          {...input}
          {...handlers}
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
