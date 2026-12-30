import { useCallback, useRef, useState } from "react";
import { useCountdown } from "./useCountdown.js";

const PAUSE_SECONDS = 60;

/** Run one user action at a time and keep its error for the page to show. */
export function useAction() {
  const [running, setRunning] = useState(false);
  const [error, setError] = useState(null);
  const [pausedFor, pause] = useCountdown(PAUSE_SECONDS);
  const latest = useRef(0);

  const run = useCallback(
    async (action) => {
      // A repeated action replaces the one it gave up on, whose end must not show any more.
      const turn = ++latest.current;
      setRunning(true);
      setError(null);
      try {
        return await action();
      } catch (failure) {
        if (turn === latest.current && failure.code !== "ABORTED") {
          setError(failure);
          if (failure.code === "RATE_LIMITED") pause();
        }
        return undefined;
      } finally {
        if (turn === latest.current) setRunning(false);
      }
    },
    [pause]
  );

  return { running, paused: pausedFor > 0, error, setError, run };
}
