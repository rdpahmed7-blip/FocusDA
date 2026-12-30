import { messages } from "../../content/site.js";
import { useAuth } from "../../state/auth.jsx";
import { fillText, formatTimeLeft } from "../../utils/format.js";
import { Banner } from "../ui/Banner.jsx";
import { ButtonLink } from "../ui/Button.jsx";

/** Time until the next analysis, or null while one is still available. */
export function useNextAnalysisIn() {
  const { analyses_used: used, analyses_limit: limit, next_analysis_at: next } = useAuth().me.usage;
  return used >= limit && next ? formatTimeLeft(next) : null;
}

/** Gold banner once every analysis of the last 24 hours is used. */
export function LimitBanner() {
  const { plan } = useAuth().me;
  const timeLeft = useNextAnalysisIn();
  if (!timeLeft) return null;
  return (
    <Banner
      tone="warning"
      fix={
        plan === "free" ? (
          <ButtonLink to="/plan" variant="gold">
            See Premium
          </ButtonLink>
        ) : null
      }
    >
      {fillText(messages.ui.limit_reached, { time_left: timeLeft })}
    </Banner>
  );
}
