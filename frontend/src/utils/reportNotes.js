import { formatNumber, formatPercent } from "./format.js";

/*
 * Plain-language notes for a saved report. The values come from the lines that
 * backend/app/templates/reports/analysis.txt and backend/app/ml/insights.py write.
 */
const TYPICAL =
  /^- Distribution of (.+): \1 averages \S+ \(median (\S+), range (\S+) to (\S+)\)\.$/gm;
const TOGETHER = /^- Relationship: (.+): \1 show a (positive|negative) correlation/gm;
const MOST_COMMON =
  /^- Top Category in (.+): '(.*)' is most frequent in \1 \((\d+) of (\d+) rows, \S+%\)\.$/gm;
const WARNING = /^Note: (.+)$/gm;

/** Number after a name at the start of a line, or null when the report has no such line. */
function valueOf(text, name) {
  const line = text.split("\n").find((entry) => entry.startsWith(`${name}: `));
  return line ? Number(line.slice(name.length + 2).replaceAll(",", "")) : null;
}

function cleaningNotes(text) {
  const rows = valueOf(text, "Rows used");
  if (rows === null) return [];
  const duplicates = valueOf(text, "Duplicate rows removed");
  const filled =
    valueOf(text, "Missing numbers filled (median)") + valueOf(text, "Missing categories filled");
  const unusual = valueOf(text, "Outliers flagged (IQR rule)");
  return [
    `The results are based on ${formatNumber(rows)} rows.`,
    duplicates > 0 &&
      `Repeated rows removed: ${formatNumber(duplicates)}, so nothing is counted twice.`,
    filled > 0 && `Empty cells filled in: ${formatNumber(filled)}. Those values are estimates.`,
    unusual > 0 &&
      `Unusually high or low values found: ${formatNumber(unusual)}. Check that they are not typing mistakes.`,
  ].filter(Boolean);
}

/** The strongest link comes first because it says the most in one sentence. */
function factNotes(text) {
  return [
    ...[...text.matchAll(TOGETHER)].map(([, names, direction]) =>
      direction === "positive"
        ? `${names} tend to rise and fall together. This is a link, not proof that one causes the other.`
        : `${names} tend to move in opposite directions: when one is higher, the other is usually lower. This is a link, not proof that one causes the other.`
    ),
    ...[...text.matchAll(MOST_COMMON)].map(
      ([, column, value, count, total]) =>
        `The most common ${column} is ${value}: ${formatNumber(count)} of ${formatNumber(total)} rows (${formatPercent(count / total)}).`
    ),
    ...[...text.matchAll(TYPICAL)].map(
      ([, column, middle, lowest, highest]) =>
        `A typical ${column} is ${formatNumber(middle)}. The lowest is ${formatNumber(lowest)} and the highest is ${formatNumber(highest)}.`
    ),
  ];
}

function numberNotes(label, r2, text) {
  if (r2 <= 0) {
    return [
      `The chosen attributes do not explain ${label}. Do not base decisions on these predictions.`,
    ];
  }
  const error = valueOf(text, "RMSE");
  return [
    error !== null &&
      `Predictions of ${label} are usually off by about ${formatNumber(error)}. Leave that much room, up or down, when you plan with them.`,
    `The model explains about ${formatPercent(r2)} of the differences in ${label}. The rest depends on things it could not learn from this file.`,
  ].filter(Boolean);
}

function categoryNotes(label, accuracy) {
  const right = Math.round(accuracy * 100);
  return [
    `About ${right} of every 100 predictions of ${label} were right. Check important cases yourself before you act.`,
  ];
}

/**
 * What was done for a report, the type of analysis, and what each result means. The first note of
 * a task is its main one.
 */
export function reportTasks({ label, task, headline_metric: metric, report_text: text }) {
  const isNumber = task === "regression";
  return [
    { name: "Data cleaned", analysis: "Data preparation", notes: cleaningNotes(text) },
    { name: "Key facts found", analysis: "Descriptive analysis", notes: factNotes(text) },
    {
      name: isNumber ? "Number predicted" : "Category predicted",
      analysis: `Predictive analysis (${task})`,
      notes: [
        ...(isNumber ? numberNotes(label, metric.r2, text) : categoryNotes(label, metric.accuracy)),
        ...[...text.matchAll(WARNING)].map(([, warning]) => warning),
      ],
    },
  ].filter(({ notes }) => notes.length > 0);
}
