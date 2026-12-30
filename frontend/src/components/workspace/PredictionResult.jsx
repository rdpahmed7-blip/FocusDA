import { formatAmount } from "../../utils/format.js";
import { StatCard } from "../ui/StatCard.jsx";

export function PredictionResult({ title, result, unit }) {
  return (
    <StatCard
      label={title}
      value={result.prediction}
      format={(value) => formatAmount(value, unit)}
      role="status"
    >
      {result.range_label ? <span className="chip chip-mint">{result.range_label}</span> : null}
    </StatCard>
  );
}
