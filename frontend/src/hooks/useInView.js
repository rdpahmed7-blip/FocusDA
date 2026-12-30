import { useEffect, useRef, useState } from "react";

const VISIBLE_SHARE = 0.15;

/** Report whether the element is in view; it counts as gone only once no part of it shows. */
export function useInView() {
  const ref = useRef(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const { isIntersecting, intersectionRatio } = entries.at(-1);
        if (intersectionRatio >= VISIBLE_SHARE) setInView(true);
        else if (!isIntersecting) setInView(false);
      },
      { threshold: [0, VISIBLE_SHARE] }
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  return [ref, inView];
}
