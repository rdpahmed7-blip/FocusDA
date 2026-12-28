import chartConfig from "../../../../shared/config/chart_types.json";

export function ChartOptions({ allowedTypes = [], options = {}, onTypeChange, onOptionsChange }) {
  const optsCfg = chartConfig.options;
  const activeType = options.type || allowedTypes[0] || "bar";

  const update = (key, value) => {
    onOptionsChange({ ...options, [key]: value });
  };

  return (
    <div className="chart-options" role="region" aria-label="Chart options">
      <div className="chart-options-row">
        <div className="field-group">
          <label htmlFor="chart-type-select" className="field-label">
            Chart type
          </label>
          <select
            id="chart-type-select"
            className="field-input"
            value={activeType}
            onChange={(e) => onTypeChange(e.target.value)}
          >
            {allowedTypes.map((t) => (
              <option key={t} value={t}>
                {t.replaceAll("_", " ")}
              </option>
            ))}
          </select>
        </div>

        <div className="field-group">
          <label htmlFor="chart-format-select" className="field-label">
            Number format
          </label>
          <select
            id="chart-format-select"
            className="field-input"
            value={options.format || "number"}
            onChange={(e) => update("format", e.target.value)}
          >
            {optsCfg.formats.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </div>

        <div className="field-group">
          <label htmlFor="chart-decimals-select" className="field-label">
            Decimals
          </label>
          <select
            id="chart-decimals-select"
            className="field-input"
            value={options.decimals ?? 2}
            onChange={(e) => update("decimals", Number(e.target.value))}
          >
            {optsCfg.decimals.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>

        <div className="field-group">
          <label htmlFor="chart-sort-select" className="field-label">
            Sort
          </label>
          <select
            id="chart-sort-select"
            className="field-input"
            value={options.sort || "none"}
            onChange={(e) => update("sort", e.target.value)}
          >
            <option value="none">Default</option>
            <option value="desc">Highest first</option>
            <option value="asc">Lowest first</option>
          </select>
        </div>

        <div className="field-group">
          <label htmlFor="chart-legend-select" className="field-label">
            Legend
          </label>
          <select
            id="chart-legend-select"
            className="field-input"
            value={options.legend_position || "top"}
            onChange={(e) => update("legend_position", e.target.value)}
          >
            {optsCfg.legend_positions.map((pos) => (
              <option key={pos} value={pos}>
                {pos}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="chart-options-toggles">
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={Boolean(options.labels)}
            onChange={(e) => update("labels", e.target.checked)}
          />
          <span>Show data labels</span>
        </label>
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={Boolean(options.totals)}
            onChange={(e) => update("totals", e.target.checked)}
          />
          <span>Show totals</span>
        </label>
      </div>
    </div>
  );
}
