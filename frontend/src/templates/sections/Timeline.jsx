import { useEffect, useRef, useState } from "react";
import { Reveal } from "../../components/ui/Reveal.jsx";
import { ProductVisual } from "../../components/visuals/ProductVisuals.jsx";

/** Vertical steps; the teal line fills and the sticky visual changes while scrolling. */
export function Timeline({ title, steps }) {
  const listRef = useRef(null);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const onScroll = () => {
      const box = listRef.current.getBoundingClientRect();
      const reached = window.innerHeight / 2 - box.top;
      setProgress(Math.min(1, Math.max(0, reached / box.height)));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  const current = Math.min(steps.length - 1, Math.floor(progress * steps.length));

  return (
    <section className="band band-plain">
      <div className="section-inner timeline-layout">
        <h2 className="sr-only">{title}</h2>
        <div className="timeline-visual">
          <ProductVisual key={current} name={steps[current].visual} />
        </div>
        <ol ref={listRef} className="timeline" style={{ "--progress": progress }}>
          {steps.map((step, index) => (
            <li key={step.title} className={index <= current ? "timeline-done" : ""}>
              <span className="card-number">{index + 1}</span>
              <Reveal>
                <h3>{step.title}</h3>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
