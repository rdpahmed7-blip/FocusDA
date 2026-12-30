import { site } from "../../content/site.js";

const HISTORY = "M10 130C40 120 55 96 85 102S130 120 160 92S215 84 240 62S280 70 300 52";
const FORECAST = "M300 52C330 40 350 44 380 30S430 22 455 14";

/** Glass chart for dark panels: the past draws first, then the forecast continues it. */
export function ForecastScene() {
  return (
    <div className="forecast">
      <div className="forecast-card">
        <div className="visual-head">
          <strong>Revenue by month (Rs.)</strong>
          <span className="forecast-label">{site.brand.example_label}</span>
        </div>
        <svg viewBox="0 0 470 160" aria-hidden="true">
          <defs>
            <linearGradient id="forecast-fill" x2="0" y2="1">
              <stop className="forecast-fill-top" />
              <stop className="forecast-fill-bottom" offset="1" />
            </linearGradient>
          </defs>
          <path className="forecast-grid" d="M10 40H460M10 80H460M10 120H460" />
          <path className="forecast-area" d={`${HISTORY}V160H10Z`} />
          <path className="forecast-past" d={HISTORY} pathLength="1" />
          <path className="forecast-now" d="M300 4V160" />
          <g className="forecast-future">
            <path className="forecast-range" d="M300 52C340 34 400 18 455 2V34C400 42 340 50 300 52Z" />
            <path className="forecast-next" d={FORECAST} />
          </g>
          <circle className="forecast-pulse" cx="455" cy="14" r="6" />
          <circle className="forecast-end" cx="455" cy="14" r="6" />
        </svg>
        <div className="forecast-axis">
          <span>Hindsight</span>
          <span>Foresight</span>
        </div>
      </div>
      <div className="forecast-badges">
        <div className="forecast-badge">
          <svg className="ring" viewBox="0 0 40 40" aria-hidden="true">
            <circle cx="20" cy="20" r="16" />
            <circle
              className="ring-value"
              cx="20"
              cy="20"
              r="16"
              pathLength="100"
              strokeDasharray="88 100"
            />
          </svg>
          <p>
            Accuracy <strong>88%</strong>
          </p>
        </div>
        <div className="forecast-badge">
          <p>
            Predicted revenue <strong>Rs. 517,500</strong>
          </p>
        </div>
      </div>
    </div>
  );
}
