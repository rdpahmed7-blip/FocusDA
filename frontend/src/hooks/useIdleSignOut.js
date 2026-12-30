import { useCallback, useEffect, useState } from "react";

const ACTIVITY_EVENTS = ["pointerdown", "keydown", "scroll"];

export const WARNING_MINUTES = 2;

/**
 * Call `onIdle` after this many minutes without any activity. For the last two minutes `ending`
 * is true and only `stay` keeps the session.
 */
export function useIdleSignOut(minutes, onIdle) {
  const [ending, setEnding] = useState(false);

  useEffect(() => {
    if (ending) {
      const timer = setTimeout(onIdle, WARNING_MINUTES * 60_000);
      return () => clearTimeout(timer);
    }
    let timer;
    const restart = () => {
      clearTimeout(timer);
      timer = setTimeout(() => setEnding(true), (minutes - WARNING_MINUTES) * 60_000);
    };
    restart();
    ACTIVITY_EVENTS.forEach((name) => window.addEventListener(name, restart, { passive: true }));
    return () => {
      clearTimeout(timer);
      ACTIVITY_EVENTS.forEach((name) => window.removeEventListener(name, restart));
    };
  }, [ending, minutes, onIdle]);

  const stay = useCallback(() => setEnding(false), []);
  return { ending, stay };
}
