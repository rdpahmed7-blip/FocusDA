const DEFAULT_OPTIONS = { format: "number", decimals: 2, legend_position: "top", labels: true };

export const valueFormat = (unit) => (unit ? "currency" : "number");

/** Specification of a chart the browser builds from values it already has. */
export function localSpec({ type, title, xTitle, yTitle, trace, unit }) {
  return {
    type,
    title,
    x_title: xTitle,
    y_title: yTitle,
    traces: [trace],
    options: { ...DEFAULT_OPTIONS, format: valueFormat(unit) },
  };
}
