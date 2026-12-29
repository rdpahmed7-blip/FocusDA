import { plansConfig } from "../../content/site.js";
import { useAuth } from "../../state/auth.jsx";
import { formatTimeLeft } from "../../utils/format.js";

/** Tokens left, refill time, and a warning when few are left. */
export function TokenBar() {
  const { me } = useAuth();
  const allowance = plansConfig.plans[me.plan].tokens_per_24h;
  const low = me.tokens_left <= allowance * plansConfig.limits.token_warning_ratio;
  const refill = me.resets_at && formatTimeLeft(me.resets_at);

  return (
    <div className="token-bar">
      <span>
        <strong>{me.tokens_left}</strong> of {allowance} tokens left
      </span>
      <meter
        aria-label="Tokens left"
        min="0"
        max={allowance}
        value={Math.min(me.tokens_left, allowance)}
      />
      {refill ? <span>Refills in {refill}</span> : null}
      {low ? <span className="chip chip-gold">Low tokens</span> : null}
    </div>
  );
}
