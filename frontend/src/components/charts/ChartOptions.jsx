import chartConfig from "../../../../shared/config/chart_types.json";
import tokens from "../../../../shared/design/tokens.json";
import { SelectField } from "../ui/Field.jsx";
import { isStacked } from "./chartFigure.js";
import { capital } from "./chartText.js";

const { options: choices, grouping } = chartConfig;
const COLOR_NAMES = ["Teal", "Navy", "Gold", "Mint", "Blue", "Copper"];
const SORT_NAMES = { desc: "Highest first", asc: "Lowest first" };
const LABELLED = new Set(["bar", "column", "waterfall", "donut", "histogram", "line", "area"]);
const SORTED = new Set(["bar", "column", "waterfall", "donut"]);

function toOptions(values, names = {}) {
  return values.map((value) => ({ value, label: names[value] ?? capital(String(value)) }));
}

/** The options that make a difference for the chart on screen. */
function controlsFor(spec, hasDate) {
  const { type } = spec;
  return {
    selects: [
      hasDate && ["granularity", "Group dates by", toOptions(grouping.date_granularities)],
      SORTED.has(type) && !hasDate && ["sort", "Sort", toOptions(choices.sorts, SORT_NAMES)],
      ["format", "Number format", toOptions(choices.formats, { currency: "Currency (Rs.)" })],
      ["decimals", "Decimals", toOptions(choices.decimals)],
      (isStacked(type) || spec.traces[0].trendline) && [
        "legend_position",
        "Legend",
        toOptions(choices.legend_positions),
      ],
      ["palette", "Palette", toOptions(tokens.chartColors.map((_, index) => index), COLOR_NAMES)],
    ].filter(Boolean),
    toggles: [
      (LABELLED.has(type) || isStacked(type)) && ["labels", "Show labels"],
      ["stacked_bar", "stacked_column"].includes(type) && ["totals", "Show totals"],
      type === "scatter" && ["trendline", "Show trend line"],
    ].filter(Boolean),
  };
}

/** `options` holds the newest choices, which the chart shows once the server has answered. */
export function ChartOptions({ spec, options: chosen, hasDate, onChange }) {
  const { selects, toggles } = controlsFor(spec, hasDate);
  return (
    <details className="card">
      <summary>Chart options</summary>
      <div className="form-grid">
        {selects.map(([name, label, options]) => (
          <SelectField
            key={name}
            label={label}
            options={options}
            value={chosen[name] ?? 0}
            onChange={({ target }) =>
              onChange({ [name]: isNaN(target.value) ? target.value : Number(target.value) })
            }
          />
        ))}
      </div>
      <div className="check-row">
        {toggles.map(([name, label]) => (
          <label key={name} className="check-field">
            <input
              type="checkbox"
              checked={Boolean(chosen[name])}
              onChange={({ target }) => onChange({ [name]: target.checked })}
            />
            {label}
          </label>
        ))}
      </div>
    </details>
  );
}
