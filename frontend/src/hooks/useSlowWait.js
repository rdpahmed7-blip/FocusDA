import { useEffect, useState } from "react";

const SLOW_AFTER_MS = 1000;

/** Return true once `waiting` has lasted long enough to need an explanation. */
export function useSlowWait(waiting, slowAfterMs = SLOW_AFTER_MS) {
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    if (!waiting) return undefined;
    const timer = setTimeout(() => setSlow(true), slowAfterMs);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [waiting, slowAfterMs]);

  return slow;
}
