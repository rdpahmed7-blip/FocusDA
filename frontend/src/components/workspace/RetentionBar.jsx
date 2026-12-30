import { messages } from "../../content/site.js";
import { useActiveAnalysis } from "../../state/activeAnalysis.jsx";
import { fillText } from "../../utils/format.js";
import { Icon } from "../ui/Icon.jsx";

const ENDS_SOON_MS = 30 * 60_000;

/** Retention clock on every step once data exists; gold in the last 30 minutes. */
export function RetentionBar() {
  const { analysis, hasData, timeLeft } = useActiveAnalysis();
  if (!hasData) return null;
  const endsSoon = new Date(analysis.expires_at) - Date.now() < ENDS_SOON_MS;
  return (
    <div className={`retention-bar ${endsSoon ? "retention-bar-soon" : ""}`}>
      <p>
        <Icon name="clock" />
        {fillText(messages.status.RETENTION_CLOCK, { time_left: timeLeft })}
      </p>
    </div>
  );
}
