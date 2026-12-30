import { messages } from "../content/site.js";
import { useCountdown } from "./useCountdown.js";

const PAUSE_SECONDS = 60;

/** Pause a sign-in button after the "too many attempts" message; pass every message to `check`. */
export function useLimitPause() {
  const [secondsLeft, pause] = useCountdown(PAUSE_SECONDS);
  const check = (message) => {
    if (message === messages.ui.too_many_attempts) pause();
  };
  return { paused: secondsLeft > 0, check };
}
