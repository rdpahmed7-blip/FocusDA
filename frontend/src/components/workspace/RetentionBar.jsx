import { useLocation } from "react-router-dom";
import { messages } from "../../content/site.js";
import { useActiveAnalysis } from "../../state/activeAnalysis.jsx";
import { fillText } from "../../utils/format.js";
import { ButtonLink } from "../ui/Button.jsx";
import { Icon } from "../ui/Icon.jsx";

const PREDICTIONS_PATH = "/workspace/predictions";

/** Navy retention clock, shown on every step once data exists. */
export function RetentionBar() {
  const { pathname } = useLocation();
  const { hasData, isTrained, timeLeft } = useActiveAnalysis();
  if (!hasData) return null;
  return (
    <div className="retention-bar">
      <p>
        <Icon name="clock" />
        {fillText(messages.status.RETENTION_CLOCK, { time_left: timeLeft })}
      </p>
      {isTrained && pathname !== PREDICTIONS_PATH ? (
        <ButtonLink to={PREDICTIONS_PATH}>Make predictions</ButtonLink>
      ) : null}
    </div>
  );
}
