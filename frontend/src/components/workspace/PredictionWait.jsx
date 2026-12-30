import { messages } from "../../content/site.js";
import { LongWait } from "../ui/LongWait.jsx";
import { Spinner } from "../ui/Spinner.jsx";

/** Shown where the prediction will appear. */
export function PredictionWait({ onRetry }) {
  return (
    <div>
      <Spinner label={messages.loading.predicting} />
      <LongWait onRetry={onRetry} />
    </div>
  );
}
