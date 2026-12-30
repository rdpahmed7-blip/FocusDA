import { useEffect, useRef, useState } from "react";
import { Reveal } from "../../components/ui/Reveal.jsx";
import { ProductVisual } from "../../components/visuals/ProductVisuals.jsx";

const START = { progress: 0, done: 0 };

/** Steps in a zigzag around a line that fills while scrolling; what was reached stays filled. */
export function Timeline({ title, steps }) {
  const listRef = useRef(null);
  const [{ progress, done }, setReached] = useState(START);

  useEffect(() => {
    const onScroll = () => {
      const middle = window.innerHeight / 2;
      const box = listRef.current.getBoundingClientRect();
      const share = Math.min(1, (middle - box.top) / box.height);
      const passed = [...listRef.current.querySelectorAll(".card-number")].filter(
        (number) => number.getBoundingClientRect().top <= middle
      ).length;
      setReached((reached) =>
        share > reached.progress || passed > reached.done
          ? {
              progress: Math.max(share, reached.progress),
              done: Math.max(passed, reached.done),
            }
          : reached
      );
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <section className="band band-plain">
      <div className="section-inner">
        <h2 className="sr-only">{title}</h2>
        <ol ref={listRef} className="timeline" style={{ "--progress": progress }}>
          {steps.map((step, index) => (
            <li key={step.title} className={index < done ? "timeline-done" : ""}>
              <span className="card-number">{index + 1}</span>
              <Reveal
                className={`timeline-step slide-in ${index % 2 ? "split-panel-mirrored" : ""}`}
              >
                <h3>{step.title}</h3>
                <ProductVisual name={step.visual} />
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
