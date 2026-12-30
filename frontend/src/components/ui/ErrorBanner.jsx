import { site } from "../../content/site.js";
import { Banner } from "./Banner.jsx";
import { Button } from "./Button.jsx";

/** Message and suggested fix of a failed request; `onRetry` adds a button that repeats it. */
export function ErrorBanner({ error, onRetry }) {
  if (!error) return null;
  return (
    <Banner
      tone="error"
      fix={
        error.fix || onRetry ? (
          <>
            {error.fix ? <p>{error.fix}</p> : null}
            {onRetry ? (
              <Button variant="secondary" onClick={onRetry}>
                {site.states.retry}
              </Button>
            ) : null}
          </>
        ) : null
      }
    >
      {error.message}
    </Banner>
  );
}
