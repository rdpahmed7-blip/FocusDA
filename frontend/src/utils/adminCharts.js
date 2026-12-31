import { localSpec } from "../components/charts/chartSpec.js";

/** `rows` holds [month, value] pairs. */
export function monthlyColumns({ title, yTitle, unit, rows }) {
  return localSpec({
    type: "column",
    title,
    xTitle: "Month",
    yTitle,
    unit,
    trace: { labels: rows.map(([month]) => month), values: rows.map(([, value]) => value) },
  });
}

/** `parts` maps each label to its count. */
export function shareDonut({ title, xTitle, yTitle, parts }) {
  return localSpec({
    type: "donut",
    title,
    xTitle,
    yTitle,
    trace: { labels: Object.keys(parts), values: Object.values(parts) },
  });
}
