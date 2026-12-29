import { formatNumber, formatPercent } from "./format.js";

export const TASK_NAMES = { regression: "Regression", classification: "Classification" };

/** Accuracy 88% for classification, R-squared 0.82 for regression */
export function headlineText({ accuracy, r2 }) {
  return accuracy === undefined
    ? `R-squared ${formatNumber(r2)}`
    : `Accuracy ${formatPercent(accuracy)}`;
}
