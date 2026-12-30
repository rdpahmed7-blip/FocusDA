import { formatNumber, formatPercent } from "./format.js";

export const TASK_NAMES = { regression: "Regression", classification: "Classification" };

/** Accuracy 88% for classification, R-squared 0.82 for regression */
export function headlineText({ accuracy, r2 }) {
  return accuracy === undefined
    ? `R-squared ${formatNumber(r2)}`
    : `Accuracy ${formatPercent(accuracy)}`;
}

/** Reports whose label or task has the searched text and whose day is inside From and To. */
export function filterReports(reports, { search, from, to }) {
  const wanted = search.trim().toLowerCase();
  // Without a time zone the browser reads these as the user's own days.
  const start = from ? new Date(`${from}T00:00:00`) : -Infinity;
  const end = to ? new Date(`${to}T23:59:59.999`) : Infinity;
  return reports.filter(({ label, task, created_at: created }) => {
    const text = `${label} ${TASK_NAMES[task]}`.toLowerCase();
    const day = new Date(created);
    return text.includes(wanted) && day >= start && day <= end;
  });
}
