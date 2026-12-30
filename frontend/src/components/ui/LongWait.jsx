import { useState } from "react";
import { messages, site } from "../../content/site.js";
import { useSlowWait } from "../../hooks/useSlowWait.js";
import { Button } from "./Button.jsx";

const LONG_AFTER_MS = 60_000;

function Choice({ onWait, onRetry }) {
  const long = useSlowWait(true, LONG_AFTER_MS);
  if (!long) return null;
  return (
    <div className="long-wait" role="status">
      <p>{messages.loading.too_long}</p>
      <div className="button-row">
        <Button variant="secondary" onClick={onWait}>
          {messages.loading.keep_waiting}
        </Button>
        <Button
          onClick={() => {
            onWait();
            onRetry();
          }}
        >
          {site.states.retry}
        </Button>
      </div>
    </div>
  );
}

/** Draw it beside a wait: after a minute it offers to keep waiting or to try again. */
export function LongWait({ onRetry }) {
  const [round, setRound] = useState(0);
  // The key starts the minute again after either answer.
  return <Choice key={round} onWait={() => setRound(round + 1)} onRetry={onRetry} />;
}
