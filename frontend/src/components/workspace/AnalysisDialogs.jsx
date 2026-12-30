import { useNavigate } from "react-router-dom";
import { messages, plansConfig } from "../../content/site.js";
import { fillText } from "../../utils/format.js";
import { ConfirmDialog } from "../ui/ConfirmDialog.jsx";

const { daily_limit: LIMIT, second_analysis: SECOND } = messages.dialogs;
const SECOND_COPY = {
  ...SECOND,
  text: fillText(SECOND.text, { limit: plansConfig.plans.premium.analyses_per_24h }),
};

/** Tells a Free user when the next analysis is available. */
export function DailyLimitDialog({ timeLeft, onClose }) {
  const navigate = useNavigate();
  return (
    <ConfirmDialog
      copy={{ ...LIMIT, text: fillText(LIMIT.text, { time_left: timeLeft }) }}
      tone="gold"
      onConfirm={() => navigate("/plan")}
      onClose={onClose}
    />
  );
}

/** Asks a Premium user before one more daily analysis is used while another is open. */
export function SecondAnalysisDialog({ onStart, onClose }) {
  return <ConfirmDialog copy={SECOND_COPY} onConfirm={onStart} onClose={onClose} />;
}
