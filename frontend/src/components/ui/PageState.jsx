import { messages, site } from "../../content/site.js";
import { useSlowWait } from "../../hooks/useSlowWait.js";
import { Banner } from "./Banner.jsx";
import { Button } from "./Button.jsx";

export function LoadingState({ label = site.states.loading }) {
  const slow = useSlowWait(true);

  return (
    <div className="loading-state" role="status">
      <p>{slow ? messages.status.SERVER_WAKING_UP : label}</p>
      <div className="skeleton skeleton-title" />
      <div className="skeleton" />
      <div className="skeleton" />
    </div>
  );
}

export function ErrorState({ message = site.states.error, onRetry }) {
  return (
    <div className="error-state">
      <Banner tone="error">{message}</Banner>
      {onRetry ? (
        <Button variant="secondary" onClick={onRetry}>
          {site.states.retry}
        </Button>
      ) : null}
    </div>
  );
}
