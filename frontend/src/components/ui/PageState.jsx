import { useEffect } from "react";
import { messages, site } from "../../content/site.js";
import { useSlowWait } from "../../hooks/useSlowWait.js";
import { Button, ButtonLink } from "./Button.jsx";
import { DrawnIcon } from "./DrawnIcon.jsx";
import { LogoMark } from "./Logo.jsx";
import { LongWait } from "./LongWait.jsx";
import { Spinner } from "./Spinner.jsx";

const APP_START_VISIBLE_AFTER_MS = 500;
const TABLE_ROWS = 6;

function WakingBanner() {
  const slow = useSlowWait(true);
  if (!slow) return null;
  return (
    <div className="banner banner-info">
      <Spinner label={messages.status.SERVER_WAKING_UP} />
    </div>
  );
}

/** Screen shown while the app itself starts; a quick start shows nothing. */
export function AppLoading({ onRetry = () => window.location.reload() }) {
  const visible = useSlowWait(true, APP_START_VISIBLE_AFTER_MS);
  return (
    <div className="message-page">
      {visible ? (
        <>
          <LogoMark size={72} className="logo-pulse-loop" />
          <p role="status">{site.states.loading}</p>
        </>
      ) : null}
      <WakingBanner />
      <LongWait onRetry={onRetry} />
    </div>
  );
}

/** A3: grey shapes in the place of the content that is on its way. */
export function LoadingState({ table = false, onRetry }) {
  return (
    <div className="loading-state">
      <WakingBanner />
      <p className="sr-only" role="status">
        {site.states.loading}
      </p>
      {table ? (
        Array.from({ length: TABLE_ROWS }, (_, row) => (
          <div key={row} className="skeleton skeleton-row" />
        ))
      ) : (
        <>
          <div className="stat-grid">
            <div className="skeleton skeleton-tile" />
            <div className="skeleton skeleton-tile" />
            <div className="skeleton skeleton-tile" />
          </div>
          <div className="skeleton skeleton-panel" />
        </>
      )}
      {onRetry ? <LongWait onRetry={onRetry} /> : null}
    </div>
  );
}

/** Full-page error in the layout shared by all of them; `title` replaces a general message. */
export function ErrorState({ error, title, headingLevel: Heading = "h2", onRetry }) {
  const { code, message, fix } = error;
  const page = messages.error_pages[code];

  useEffect(() => {
    if (code !== "OFFLINE") return undefined;
    window.addEventListener("online", onRetry);
    return () => window.removeEventListener("online", onRetry);
  }, [code, onRetry]);

  return (
    <section className="message-page" role="alert">
      <DrawnIcon name={code === "MAINTENANCE" ? "clock" : "alert"} tone="gold" />
      <Heading className="message-title">{title ?? message}</Heading>
      {!title && fix ? <p>{fix}</p> : null}
      <div className="button-row">
        <Button onClick={onRetry}>{page?.button ?? site.states.retry}</Button>
        {code === "SERVER_FAULT" ? (
          <ButtonLink to="/workspace" variant="secondary">
            Go to workspace
          </ButtonLink>
        ) : null}
      </div>
    </section>
  );
}
