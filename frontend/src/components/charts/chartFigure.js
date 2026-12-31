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
const TITLE_GAP = 8;
// Below this width a donut has no room for labels of one or two lines.
const NARROW_WIDTH = 500;
const POINT_SIZE = 8;
const LABEL_FONT = { size: 12 };
const MIN_LABEL_SIZE = 10;
const LABEL_LETTER_WIDTH = 7;
const LABEL_GAP = 8;
const AXIS_SPACE = 100;
const LABEL_ROW_HEIGHT = 12;
const ROWS_MARGIN = 80;
const BAR_GAP = 0.35;
// Labels under values this close to zero would cover the axis.
const LOW_VALUE_SHARE = 0.15;
// Rows can be thinner than the text, so it stands beside the bar at its full size.
const BESIDE_BAR = { textposition: "outside", constraintext: "none", cliponaxis: false };
// Fewer labels than one in five points say little and hide the line.
const MAX_LABEL_STEP = 5;
const SHORT_NUMBER = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumSignificantDigits: 3,
});

/** Middle value, or the mean of the two middle ones. */
function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const half = (sorted.length - 1) / 2;
  return (sorted[Math.floor(half)] + sorted[Math.ceil(half)]) / 2;
}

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

/** How many labels fit side by side. */
function labelRoom(texts, width) {
  const longest = Math.max(...texts.map((text) => text.length));
  return Math.max(1, (width - AXIS_SPACE) / (longest * LABEL_LETTER_WIDTH + LABEL_GAP));
}

/** Full values where they fit side by side, otherwise short ones such as 1.03M. */
function labelTexts(spec, values, width) {
  const full = values.map(valueFormatter(spec));
  if (values.length <= labelRoom(full, width)) return full;
  const { suffix } = numberStyle(spec);
  return values.map((value) => `${SHORT_NUMBER.format(value)}${suffix}`);
}

/**
 * Places of the points that get a label. Without room for all of them, the highest and the lowest
 * value keep theirs and the others are spread evenly.
 */
function labelledPoints(spec, values, texts, width) {
  const all = values.map((_, index) => index);
  const step = Math.ceil(values.length / labelRoom(texts, width));
  if (step === 1) return all;
  const marked = [values.indexOf(Math.max(...values)), values.indexOf(Math.min(...values))];
  // Points of a scatter chart stand in no order, so labels between them would collide.
  const spread = (index) =>
    spec.type !== "scatter" &&
    step <= MAX_LABEL_STEP &&
    index % step === 0 &&
    marked.every((mark) => Math.abs(index - mark) >= step);
  return all.filter((index) => marked.includes(index) || spread(index));
}

/**
 * Labels beside lying bars. In rows thinner than the text they would cover the next bars, so only
 * the longest bar keeps its label there.
 */
function rowLabels(spec, values, height) {
  const texts = values.map(valueFormatter(spec));
  if (values.length <= (height - ROWS_MARGIN) / LABEL_ROW_HEIGHT) return texts;
  const longest = values.indexOf(Math.max(...values));
  return texts.map((text, index) => (index === longest ? text : ""));
}

/** Below a dip and above everything else, so that the line does not cross its labels. */
function labelSides(values) {
  const lowEdge = Math.max(...values) * LOW_VALUE_SHARE;
  return values.map((value, index) => {
    const { [index - 1]: before = value, [index + 1]: after = value } = values;
    return value < (before + after) / 2 && value > lowEdge ? "bottom center" : "top center";
  });
}

/** A layer with only the labels, because Plotly loses labels between blank ones on a redraw. */
function pointLabels(spec, x, y, width, extra = {}) {
  if (!spec.options.labels) return [];
  const texts = labelTexts(spec, y, width);
  const sides = labelSides(y);
  const points = labelledPoints(spec, y, texts, width);
  const pick = (list) => points.map((index) => list[index]);
  return [
    {
      type: "scatter",
      // The invisible markers push the text clear of the drawn points.
      mode: "markers+text",
      marker: { size: POINT_SIZE, opacity: 0 },
      x: pick(x),
      y: pick(y),
      text: pick(texts),
      textposition: spec.type === "line" || spec.type === "area" ? pick(sides) : "top center",
      textfont: LABEL_FONT,
      cliponaxis: false,
      hoverinfo: "skip",
      showlegend: false,
      ...extra,
    },
  ];
}

/** Series colours from the brand palette, starting at the chosen one. */
function seriesColor(spec, index) {
  const start = spec.options.palette ?? 0;
  return chartColors[(start + index) % chartColors.length];
}

/** Bars of one series, upright or lying down. */
function bars(spec, categories, values, width, extra = {}) {
  const horizontal = HORIZONTAL.has(spec.type);
  return {
    type: "bar",
    orientation: horizontal ? "h" : "v",
    x: horizontal ? values : categories,
    y: horizontal ? categories : values,
    text: labelTexts(spec, values, horizontal ? Infinity : width * (1 - BAR_GAP)),
    customdata: values.map(valueFormatter(spec)),
    textposition: spec.options.labels ? "auto" : "none",
    textfont: LABEL_FONT,
    hovertemplate: `%{${horizontal ? "y" : "x"}}: %{customdata}<extra>%{fullData.name}</extra>`,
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

/** Boxes with the middle value written on each one. */
function boxes(spec, width) {
  const groups = spec.traces.map(({ name, y }) => ({
    type: "box",
    name,
    y,
    boxpoints: "outliers",
    marker: { color: seriesColor(spec, 0) },
    line: { width: 2 },
  }));
  const filled = spec.traces.filter(({ y }) => y.length > 0);
  return [
    ...groups,
    ...pointLabels(spec, filled.map(({ name }) => name), filled.map(({ y }) => median(y)), width, {
      mode: "text",
      textfont: { ...LABEL_FONT, color: colors.navy, weight: 600 },
    }),
  ];
}

function scatter(spec, width) {
  const [{ x, y, trendline, trendline_name: lineName = "Trend line" }] = spec.traces;
  const step = pointStep(x.length);
  const everyStep = (_, index) => index % step === 0;
  const drawn = { x: x.filter(everyStep), y: y.filter(everyStep) };
  const points = {
    type: "scatter",
    mode: "markers",
    name: spec.y_title,
    ...drawn,
    marker: { color: seriesColor(spec, 0), size: POINT_SIZE, opacity: 0.7 },
    hovertemplate: `${spec.x_title}: %{x}<br>${spec.y_title}: %{y}<extra></extra>`,
  };
  const labels = pointLabels(spec, drawn.x, drawn.y, width);
  if (!trendline) return [points, ...labels];
  return [
    points,
    ...labels,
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

function line(spec, width) {
  return spec.traces.flatMap(({ x, y }) => [
    {
      type: "scatter",
      mode: "lines+markers",
      x,
      y,
      customdata: y.map(valueFormatter(spec)),
      fill: spec.type === "area" ? "tozeroy" : "none",
      line: { color: seriesColor(spec, 0), width: 2 },
      marker: { size: POINT_SIZE },
      hovertemplate: "%{x}: %{customdata}<extra></extra>",
    },
    ...pointLabels(spec, x, y, width),
  ]);
}

function donut(spec, width) {
  const [{ labels, values }] = spec.traces;
  return [
    {
      type: "pie",
      hole: 0.6,
      labels,
      values,
      sort: false,
      automargin: true,
      direction: "clockwise",
      text: labelTexts(spec, values, width),
      customdata: values.map(valueFormatter(spec)),
      texttemplate: spec.options.labels
        ? `%{label}<br>%{text}${width < NARROW_WIDTH ? "<br>%{percent}" : " (%{percent})"}`
        : "%{label}<br>%{percent}",
      textposition: "outside",
      hovertemplate: "%{label}: %{customdata} (%{percent})<extra></extra>",
      marker: {
        colors: labels.map((_, index) => seriesColor(spec, index)),
        line: { color: colors.white, width: 2 },
      },
    },
  ];
}

/** Steps from zero to the total, each starting where the one before ended. */
function waterfall(spec, width) {
  const [{ labels, values }] = spec.traces;
  let end = 0;
  const base = values.map((value) => {
    const start = end;
    end += value;
    return start;
  });
  return [
    bars(spec, [...labels, "Total"], [...values, sum(values)], width, {
      base: [...base, 0],
      // Steps can be flatter than the text.
      textposition: spec.options.labels ? "outside" : "none",
      cliponaxis: false,
      marker: {
        color: [
          ...values.map((value) => (value < 0 ? DECREASE_COLOR : seriesColor(spec, 0))),
          colors.navy,
        ],
      },
    }),
  ];
}

function stackedBars(spec, width) {
  const series = spec.traces.map(({ name, x, y }, index) =>
    bars(spec, x, y, width, {
      name,
      marker: {
        color: seriesColor(spec, index),
        line: { color: colors.white, width: 1 },
        // Series beyond the six brand colours stay distinguishable by their stripes.
        pattern: {
          shape: index < chartColors.length ? "" : "/",
          bgcolor: seriesColor(spec, index),
          fgcolor: colors.white,
          fgopacity: 0.35,
          solidity: 0.15,
        },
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

function plainBars(spec, width, height) {
  return spec.traces.map(({ labels, values, x = labels, y = values }) =>
    bars(
      spec,
      x,
      y,
      width,
      HORIZONTAL.has(spec.type) && spec.options.labels
        ? { ...BESIDE_BAR, text: rowLabels(spec, y, height) }
        : {}
    )
  );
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

/** Turn the backend chart specification into Plotly data and layout for a chart of this size. */
export function buildFigure(spec, width, height) {
  const data = (BUILDERS[spec.type] ?? plainBars)(spec, width, height);
  const horizontal = HORIZONTAL.has(spec.type);
  const showLegend =
    spec.options.legend_position !== "none" &&
    (isStacked(spec.type) || (spec.type === "scatter" && Boolean(spec.traces[0].trendline)));

  const besideBars = data.filter(({ textposition }) => textposition === "outside" && horizontal);
  const labelLetters = Math.max(0, ...besideBars.flatMap(({ text }) => text.map((t) => t.length)));

  const { prefix, suffix } = numberStyle(spec);
  const unit = [prefix.trim(), suffix].join("");
  const titleOf = (title, hasUnit) => ({
    text: hasUnit && unit && title && !title.endsWith(`(${unit})`) ? `${title} (${unit})` : title,
    standoff: TITLE_GAP,
  });
  const axis = { gridcolor: colors.line, zerolinecolor: colors.line, automargin: true, fixedrange: true };
  const valueAxis = {
    ...axis,
    tickprefix: prefix,
    ticksuffix: suffix,
    tickformat: ",~f",
    rangemode: "tozero",
    ...(horizontal ? { nticks: 5 } : {}),
  };
  const groupAxis = {
    ...axis,
    showgrid: false,
    type: "category",
    nticks: 12,
    ...(horizontal ? { autorange: "reversed", tickfont: LABEL_FONT } : {}),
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
      dragmode: false,
      uniformtext: { mode: "hide", minsize: MIN_LABEL_SIZE },
      bargap: spec.type === "histogram" ? 0 : BAR_GAP,
      font: { family: typography.fontFamily, size: 14, color: colors.ink },
      paper_bgcolor: colors.white,
      plot_bgcolor: colors.white,
      margin: { t: 20, r: 24 + labelLetters * LABEL_LETTER_WIDTH, b: 48, l: 48 },
      showlegend: showLegend,
      legend: { ...LEGENDS[spec.options.legend_position], traceorder: "normal", font: LABEL_FONT },
      hoverlabel: { bgcolor: colors.navy, font: { color: colors.white } },
      xaxis: { ...axes[0], title: titleOf(xTitle, valueOnX) },
      yaxis: { ...axes[1], title: titleOf(yTitle, !valueOnX) },
    },
  };
}
