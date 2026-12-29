import tokens from "../../../../shared/design/tokens.json";

const { colors, chartColors, typography } = tokens;
const DECREASE_COLOR = chartColors[5];
const HORIZONTAL = new Set(["bar", "stacked_bar"]);
const STACKED = new Set(["stacked_bar", "stacked_column", "stacked_column_100"]);
const SHARE_TYPE = "stacked_column_100";
const LEGENDS = {
  top: { orientation: "h", x: 0, y: 1.02, yanchor: "bottom" },
  bottom: { orientation: "h", x: 0, y: -0.2, yanchor: "top" },
  left: { x: -0.15, y: 1, xanchor: "right" },
  right: { x: 1.02, y: 1 },
};
// Drawing every point of a large file as SVG would freeze the browser.
const MAX_POINTS = 5000;
const TITLE_GAP = 16;

const sum = (values) => values.reduce((total, value) => total + value, 0);

export function isStacked(type) {
  return STACKED.has(type);
}

export function pointStep(count) {
  return Math.max(1, Math.ceil(count / MAX_POINTS));
}

/** Text around every number of the chart, from the chosen format. */
function numberStyle({ type, options }) {
  if (type === SHARE_TYPE || options.format === "percent") return { prefix: "", suffix: "%" };
  return { prefix: options.format === "currency" ? "Rs. " : "", suffix: "" };
}

export function valueFormatter(spec) {
  const { prefix, suffix } = numberStyle(spec);
  const format = new Intl.NumberFormat("en-US", { maximumFractionDigits: spec.options.decimals });
  return (value) => `${prefix}${format.format(value)}${suffix}`;
}

/** Series colours from the brand palette, starting at the chosen one. */
function seriesColor(spec, index) {
  const start = spec.options.palette ?? 0;
  return chartColors[(start + index) % chartColors.length];
}

/** Bars of one series, upright or lying down. */
function bars(spec, categories, values, extra = {}) {
  const horizontal = HORIZONTAL.has(spec.type);
  const text = values.map(valueFormatter(spec));
  return {
    type: "bar",
    orientation: horizontal ? "h" : "v",
    x: horizontal ? values : categories,
    y: horizontal ? categories : values,
    text,
    textposition: spec.options.labels ? "auto" : "none",
    hovertemplate: `%{${horizontal ? "y" : "x"}}: %{text}<extra>%{fullData.name}</extra>`,
    name: "",
    marker: { color: seriesColor(spec, 0) },
    ...extra,
  };
}

function histogram(spec) {
  return spec.traces.map(({ bins, counts }) => ({
    type: "bar",
    x: counts.map((_, index) => (bins[index] + bins[index + 1]) / 2),
    width: counts.map((_, index) => bins[index + 1] - bins[index]),
    y: counts,
    text: counts.map(String),
    textposition: spec.options.labels ? "outside" : "none",
    customdata: counts.map((_, index) => [
      valueFormatter(spec)(bins[index]),
      valueFormatter(spec)(bins[index + 1]),
    ]),
    hovertemplate: "%{customdata[0]} to %{customdata[1]}: %{y} rows<extra></extra>",
    marker: { color: seriesColor(spec, 0), line: { color: colors.white, width: 1 } },
  }));
}

function boxes(spec) {
  return spec.traces.map(({ name, y }) => ({
    type: "box",
    name,
    y,
    boxpoints: "outliers",
    marker: { color: seriesColor(spec, 0) },
    line: { width: 2 },
  }));
}

function scatter(spec) {
  const [{ x, y, trendline, trendline_name: lineName = "Trend line" }] = spec.traces;
  const step = pointStep(x.length);
  const everyStep = (_, index) => index % step === 0;
  const points = {
    type: "scatter",
    mode: "markers",
    name: spec.y_title,
    x: x.filter(everyStep),
    y: y.filter(everyStep),
    marker: { color: seriesColor(spec, 0), size: 8, opacity: 0.7 },
    hovertemplate: `${spec.x_title}: %{x}<br>${spec.y_title}: %{y}<extra></extra>`,
  };
  if (!trendline) return [points];
  return [
    points,
    {
      type: "scatter",
      mode: "lines",
      name: lineName,
      x: trendline.x,
      y: trendline.y,
      line: { color: seriesColor(spec, 1), width: 2, dash: "dash" },
      hoverinfo: "skip",
    },
  ];
}

function line(spec) {
  return spec.traces.map(({ x, y }) => ({
    type: "scatter",
    mode: spec.options.labels ? "lines+markers+text" : "lines+markers",
    x,
    y,
    text: y.map(valueFormatter(spec)),
    textposition: "top center",
    fill: spec.type === "area" ? "tozeroy" : "none",
    line: { color: seriesColor(spec, 0), width: 2 },
    marker: { size: 8 },
    hovertemplate: "%{x}: %{text}<extra></extra>",
  }));
}

function donut(spec) {
  const [{ labels, values }] = spec.traces;
  return [
    {
      type: "pie",
      hole: 0.6,
      labels,
      values,
      sort: false,
      direction: "clockwise",
      text: values.map(valueFormatter(spec)),
      textinfo: spec.options.labels ? "label+text" : "label+percent",
      textposition: "outside",
      hovertemplate: "%{label}: %{text} (%{percent})<extra></extra>",
      marker: {
        colors: labels.map((_, index) => seriesColor(spec, index)),
        line: { color: colors.white, width: 2 },
      },
    },
  ];
}

/** Steps from zero to the total, each starting where the one before ended. */
function waterfall(spec) {
  const [{ labels, values }] = spec.traces;
  let end = 0;
  const base = values.map((value) => {
    const start = end;
    end += value;
    return start;
  });
  return [
    bars(spec, [...labels, "Total"], [...values, sum(values)], {
      base: [...base, 0],
      marker: {
        color: [
          ...values.map((value) => (value < 0 ? DECREASE_COLOR : seriesColor(spec, 0))),
          colors.navy,
        ],
      },
    }),
  ];
}

function stackedBars(spec) {
  const series = spec.traces.map(({ name, x, y }, index) =>
    bars(spec, x, y, {
      name,
      marker: {
        color: seriesColor(spec, index),
        line: { color: colors.white, width: 1 },
        // Series beyond the six brand colours stay distinguishable by their stripes.
        pattern: { shape: index < chartColors.length ? "" : "/", fgcolor: colors.white },
      },
    })
  );
  if (!spec.options.totals || spec.type === SHARE_TYPE) return series;

  const categories = spec.traces[0].x;
  const totals = categories.map((_, index) => sum(spec.traces.map(({ y }) => y[index])));
  const horizontal = HORIZONTAL.has(spec.type);
  return [
    ...series,
    {
      type: "scatter",
      mode: "text",
      x: horizontal ? totals : categories,
      y: horizontal ? categories : totals,
      text: totals.map(valueFormatter(spec)),
      textposition: horizontal ? "middle right" : "top center",
      textfont: { color: colors.navy, weight: 600 },
      cliponaxis: false,
      hoverinfo: "skip",
      showlegend: false,
    },
  ];
}

function plainBars(spec) {
  return spec.traces.map(({ labels, values, x = labels, y = values }) => bars(spec, x, y));
}

const BUILDERS = {
  histogram,
  box: boxes,
  scatter,
  line,
  area: line,
  donut,
  waterfall,
  stacked_bar: stackedBars,
  stacked_column: stackedBars,
  stacked_column_100: stackedBars,
};

/** Turn the backend chart specification into Plotly data and layout. */
export function buildFigure(spec) {
  const data = (BUILDERS[spec.type] ?? plainBars)(spec);
  const horizontal = HORIZONTAL.has(spec.type);
  const showLegend =
    spec.options.legend_position !== "none" &&
    (isStacked(spec.type) || (spec.type === "scatter" && data.length > 1));

  const { prefix, suffix } = numberStyle(spec);
  const unit = [prefix.trim(), suffix].join("");
  const titleOf = (title, hasUnit) => ({
    text: hasUnit && unit && title ? `${title} (${unit})` : title,
    standoff: TITLE_GAP,
  });
  const axis = { gridcolor: colors.line, zerolinecolor: colors.line, automargin: true };
  const valueAxis = {
    ...axis,
    tickprefix: prefix,
    ticksuffix: suffix,
    tickformat: ",~f",
    rangemode: "tozero",
  };
  const groupAxis = {
    ...axis,
    showgrid: false,
    type: "category",
    nticks: 12,
    ...(horizontal ? { autorange: "reversed" } : {}),
  };
  const numberAxis = { ...axis, tickformat: ",~f" };

  const axes = {
    histogram: [{ ...numberAxis, tickprefix: prefix, ticksuffix: suffix }, numberAxis],
    scatter: [numberAxis, { ...valueAxis, rangemode: "normal" }],
    box: [groupAxis, { ...valueAxis, rangemode: "normal" }],
  }[spec.type] ?? (horizontal ? [valueAxis, groupAxis] : [groupAxis, valueAxis]);
  const valueOnX = horizontal || spec.type === "histogram";
  const [xTitle, yTitle] = horizontal
    ? [spec.y_title, spec.x_title]
    : [spec.x_title, spec.y_title];

  return {
    data,
    layout: {
      barmode: "stack",
      bargap: spec.type === "histogram" ? 0 : 0.35,
      font: { family: typography.fontFamily, size: 14, color: colors.ink },
      paper_bgcolor: colors.white,
      plot_bgcolor: colors.white,
      margin: { t: 32, r: 24, b: 48, l: 48 },
      showlegend: showLegend,
      legend: { ...LEGENDS[spec.options.legend_position], traceorder: "normal" },
      hoverlabel: { bgcolor: colors.navy, font: { color: colors.white } },
      xaxis: { ...axes[0], title: titleOf(xTitle, valueOnX) },
      yaxis: { ...axes[1], title: titleOf(yTitle, !valueOnX) },
    },
  };
}
