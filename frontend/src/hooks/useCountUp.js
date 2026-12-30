import { useEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "../utils/motion.js";

const DURATION_MS = 700;

/** A5: count from the number shown before (zero at first) to `target`. */
export function useCountUp(target) {
  const shown = useRef(0);
  const [value, setValue] = useState(prefersReducedMotion() ? target : 0);

  useEffect(() => {
    if (prefersReducedMotion()) {
      setValue(target);
      return undefined;
    }
    const from = shown.current;
    const start = performance.now();
    let frame;
    const step = (now) => {
      const progress = Math.min(1, Math.max(0, now - start) / DURATION_MS);
      shown.current = from + (target - from) * (1 - (1 - progress) ** 3);
      setValue(progress === 1 ? target : shown.current);
      if (progress < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target]);

  return value;
}
