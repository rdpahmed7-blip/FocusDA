import { useCallback, useEffect, useState } from "react";

/** Count seconds down to zero; call the returned function to start again. */
export function useCountdown(seconds, startNow = false) {
  const [left, setLeft] = useState(startNow ? seconds : 0);

  useEffect(() => {
    if (left <= 0) return undefined;
    const timer = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(timer);
  }, [left]);

  const restart = useCallback(() => setLeft(seconds), [seconds]);
  return [left, restart];
}
