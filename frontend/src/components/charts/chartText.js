import { formatNumber } from "../../utils/format.js";
import { isStacked, pointStep, valueFormatter } from "./chartFigure.js";

const MAX_TABLE_ROWS = 200;

export const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);

/** "stacked_column_100" becomes "Stacked column 100%" */
export const chartTypeName = (type) => capital(type.replaceAll("_", " ").replace("100", "100%"));

/** "Line chart", "Histogram" or "Box plot" */
export function chartFullName(type) {
  const suffix = { histogram: "", box: " plot" }[type] ?? " chart";
  return `${chartTypeName(type)}${suffix}`;
}

/** Lowest, quarter, middle, three-quarter and highest value. */
function fiveNumbers(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return [0, 0.25, 0.5, 0.75, 1].map((share) => {
    const position = share * (sorted.length - 1);
    const below = Math.floor(position);
    const above = Math.ceil(position);
    return sorted[below] + (sorted[above] - sorted[below]) * (position - below);
  });
}

function table(headers, rows) {
  return {
    columns: headers.map((label, index) => ({ key: index, label, numeric: index > 0 })),
    rows: rows.slice(0, MAX_TABLE_ROWS),
    total: rows.length,
  };
}

function pairs({ labels, values, x = labels, y = values }) {
  return x.map((name, index) => [name, y[index]]);
}

/** The numbers behind a chart, as columns and rows for a table. */
export function chartTable(spec) {
  const format = valueFormatter(spec);
  const [first] = spec.traces;
  if (spec.type === "histogram") {
    return table(
      [spec.x_title, spec.y_title],
      first.counts.map((count, index) => [
        `${format(first.bins[index])} to ${format(first.bins[index + 1])}`,
        formatNumber(count),
      ])
    );
  }
  if (spec.type === "box") {
    return table(
      ["Group", "Lowest", "25%", "Median", "75%", "Highest"],
      spec.traces
        .filter(({ y }) => y.length > 0)
        .map(({ name, y }) => [name, ...fiveNumbers(y).map(format)])
    );
  }
  if (isStacked(spec.type)) {
    return table(
      [spec.x_title, ...spec.traces.map(({ name }) => name)],
      first.x.map((group, index) => [group, ...spec.traces.map(({ y }) => format(y[index]))])
    );
  }
  return table(
    [spec.x_title, spec.y_title],
    pairs(first).map(([name, value]) => [
      spec.type === "scatter" ? formatNumber(name) : name,
      format(value),
    ])
  );
}

function extremes(items, format) {
  const highest = items.reduce((best, item) => (item[1] > best[1] ? item : best));
  const lowest = items.reduce((best, item) => (item[1] < best[1] ? item : best));
  if (items.length === 1) return `${highest[0]}: ${format(highest[1])}.`;
  return `Highest: ${highest[0]} (${format(highest[1])}). Lowest: ${lowest[0]} (${format(lowest[1])}).`;
}

/** One or two sentences that say what the chart shows. */
export function chartSummary(spec) {
  const format = valueFormatter(spec);
  const [first] = spec.traces;
  if (spec.type === "scatter") {
    const step = pointStep(first.x.length);
    const drawn = Math.ceil(first.x.length / step);
    const points = `${formatNumber(first.x.length)} points.`;
    return step > 1 ? `${points} The chart draws ${formatNumber(drawn)} of them.` : points;
  }
  if (spec.type === "histogram") {
    const peak = first.counts.indexOf(Math.max(...first.counts));
    const range = `${format(first.bins[peak])} to ${format(first.bins[peak + 1])}`;
    return `Most rows (${formatNumber(first.counts[peak])}) are between ${range}.`;
  }
  if (spec.type === "box") {
    const medians = spec.traces
      .filter(({ y }) => y.length > 0)
      .map(({ name, y }) => [name, fiveNumbers(y)[2]]);
    return `Middle values. ${extremes(medians, format)}`;
  }
  if (isStacked(spec.type)) {
    return `${spec.traces.length} groups across ${first.x.length} values of ${spec.x_title}.`;
  }
  return extremes(pairs(first), format);
}
