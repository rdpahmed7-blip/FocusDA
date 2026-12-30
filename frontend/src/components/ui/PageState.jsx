import { messages, site } from "../../content/site.js";
import { useSlowWait } from "../../hooks/useSlowWait.js";
import { Banner } from "./Banner.jsx";
import { Button } from "./Button.jsx";
import { Spinner } from "./Spinner.jsx";

export function LoadingState() {
  const slow = useSlowWait(true);

  return (
    <div className="loading-state">
      {slow ? (
        <div className="banner banner-info">
          <Spinner label={messages.status.SERVER_WAKING_UP} />
        </div>
      ) : (
        <p role="status">{site.states.loading}</p>
      )}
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
