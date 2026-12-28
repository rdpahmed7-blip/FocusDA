import plansConfig from "../../../../shared/config/plans.json";
import { useAuth } from "../../state/auth.jsx";

function formatResetTime(resetsAt) {
  if (!resetsAt) return "in 24 h";
  const diffMs = new Date(resetsAt).getTime() - Date.now();
  if (diffMs <= 0) return "soon";
  const totalMin = Math.max(1, Math.floor(diffMs / 60000));
  const hours = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  return hours > 0 ? `in ${hours} h ${mins} min` : `in ${mins} min`;
}

export function TokenBar() {
  const { me } = useAuth();
  if (!me) return null;

  const planKey = me.plan === "premium" ? "premium" : "free";
  const allowance = plansConfig.plans[planKey].tokens_per_24h;
  const tokensLeft = Number(me.tokens_left ?? allowance);
  const ratio = allowance > 0 ? tokensLeft / allowance : 0;
  const isLow = ratio <= plansConfig.limits.token_warning_ratio;

  return (
    <div
      className={`token-bar ${isLow ? "token-bar-low" : ""}`}
      role="status"
      aria-label="Token balance"
    >
      <span className="token-bar-count">
        Tokens: <strong>{tokensLeft}</strong> / {allowance}
      </span>
      <span className="token-bar-reset">Refills {formatResetTime(me.resets_at)}</span>
      {isLow ? <span className="chip chip-warn">Low tokens</span> : null}
    </div>
  );
}
