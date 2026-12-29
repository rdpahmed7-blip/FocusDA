import { formatAmount } from "./format.js";

export const emptyInputs = (inputs) => Object.fromEntries(inputs.map((name) => [name, ""]));

/** Values as the server expects them; inputs set by a formula are left out. */
export function inputValues(values, columns, computed) {
  const isNumber = (name) => columns.find((column) => column.name === name).type === "number";
  return Object.fromEntries(
    Object.entries(values)
      .filter(([name]) => name !== computed)
      .map(([name, value]) => [name, isNumber(name) ? Number(value) : value])
  );
}

export const predictionText = (value, unit) =>
  typeof value === "number" ? formatAmount(value, unit) : String(value);
