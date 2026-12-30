import { useEffect, useState } from "react";

const REFRESH_MS = 30_000;

/** Draw the component again every half minute, so the times it shows stay right. */
export function useClock() {
  const [, setTick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setTick((tick) => tick + 1), REFRESH_MS);
    return () => clearInterval(timer);
  }, []);
}
