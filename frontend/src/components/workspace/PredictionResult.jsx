import { predictionText } from "../../utils/predictions.js";

export function PredictionResult({ title, result, unit }) {
  return (
    <div className="stat-card stat-card-large" role="status">
      <p>{title}</p>
      <p className="stat-value">{predictionText(result.prediction, unit)}</p>
      {result.range_label ? <span className="chip chip-mint">{result.range_label}</span> : null}
    </div>
  );
}
