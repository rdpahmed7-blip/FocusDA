import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import messages from "../../../../shared/content/messages.json";
import { useActiveAnalysis } from "../../state/activeAnalysis.jsx";

function formatRemaining(expiresAt) {
  if (!expiresAt) return null;
  const diffMs = new Date(expiresAt).getTime() - Date.now();
  if (diffMs <= 0) return null;
  const totalMin = Math.max(1, Math.floor(diffMs / 60000));
  const hours = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  return hours > 0 ? `${hours} h ${mins} min` : `${mins} min`;
}

export function RetentionBar({ actionLabel, actionTo }) {
  const { activeAnalysis } = useActiveAnalysis();
  const [remaining, setRemaining] = useState(() => formatRemaining(activeAnalysis?.expires_at));

  useEffect(() => {
    setRemaining(formatRemaining(activeAnalysis?.expires_at));
    if (!activeAnalysis?.expires_at) return undefined;
    const timer = setInterval(() => {
      setRemaining(formatRemaining(activeAnalysis.expires_at));
    }, 30000);
    return () => clearInterval(timer);
  }, [activeAnalysis?.expires_at]);

  if (!activeAnalysis) return null;

  const expired = remaining === null;
  const text = expired
    ? messages.ui.model_expired
    : messages.status.RETENTION_CLOCK.replace("{time_left}", remaining);

  return (
    <div
      className={`retention-bar ${expired ? "retention-bar-expired" : ""}`}
      role="status"
      aria-live="polite"
    >
      <span>{text}</span>
      {expired ? (
        <Link className="btn btn-secondary" to="/workspace">
          Start new analysis
        </Link>
      ) : actionLabel && actionTo ? (
        <Link className="btn btn-gold" to={actionTo}>
          {actionLabel}
        </Link>
      ) : null}
    </div>
  );
}
