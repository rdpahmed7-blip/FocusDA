import { Field, SelectField } from "../ui/Field.jsx";

/** One field per model input; categories offer only the values the model knows. */
export function PredictionInputs({ values, columns, computed, onChange }) {
  return Object.entries(values).map(([name, value]) => {
    const column = columns.find((item) => item.name === name);
    const label = column.unit ? `${name} (${column.unit})` : name;
    const field = {
      label,
      value,
      required: true,
      onChange: (event) => onChange({ ...values, [name]: event.target.value }),
    };
    if (name === computed) return <Field key={name} label={label} value="Set by the formula" disabled />;
    if (column.type === "number") {
      return <Field key={name} type="number" step="any" inputMode="decimal" {...field} />;
    }
    return (
      <SelectField
        key={name}
        placeholder="Choose a value"
        options={column.values.map((item) => ({ value: item, label: item }))}
        {...field}
      />
    );
  });
}
