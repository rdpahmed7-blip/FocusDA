import { useEffect } from "react";

const ACTIVITY_EVENTS = ["pointerdown", "keydown", "scroll"];

/** Call `onIdle` after this many minutes without any activity. */
export function useIdleSignOut(minutes, onIdle) {
  useEffect(() => {
    let timer;
    const restart = () => {
      clearTimeout(timer);
      timer = setTimeout(onIdle, minutes * 60_000);
    };
    restart();
    ACTIVITY_EVENTS.forEach((name) => window.addEventListener(name, restart, { passive: true }));
    return () => {
      clearTimeout(timer);
      ACTIVITY_EVENTS.forEach((name) => window.removeEventListener(name, restart));
    };
  }, [minutes, onIdle]);
}
