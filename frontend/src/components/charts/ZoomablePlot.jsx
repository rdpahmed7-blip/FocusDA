import { lazy, Suspense, useLayoutEffect, useRef, useState } from "react";
import { Icon } from "../ui/Icon.jsx";

const Plot = lazy(() => import("./Plot.jsx"));
const LEVELS = [1, 1.5, 2, 3, 4];

/** A chart that stays in place; the buttons enlarge it and the frame then scrolls. */
export function ZoomablePlot({ spec, summary }) {
  const [level, setLevel] = useState(0);
  const frame = useRef(null);
  const drawnZoom = useRef(1);
  const zoom = LEVELS[level];

  // Keep the middle of the visible part in the middle.
  useLayoutEffect(() => {
    const { clientWidth, clientHeight, scrollLeft, scrollTop } = frame.current;
    const growth = zoom / drawnZoom.current;
    drawnZoom.current = zoom;
    frame.current.scrollTo(
      (scrollLeft + clientWidth / 2) * growth - clientWidth / 2,
      (scrollTop + clientHeight / 2) * growth - clientHeight / 2
    );
  }, [zoom]);

  return (
    <div>
      <div className="zoom-bar" role="group" aria-label="Zoom">
        <button
          type="button"
          aria-label="Zoom out"
          disabled={level === 0}
          onClick={() => setLevel(level - 1)}
        >
          <Icon name="minus" />
        </button>
        <span role="status">{zoom * 100}%</span>
        <button
          type="button"
          aria-label="Zoom in"
          disabled={level === LEVELS.length - 1}
          onClick={() => setLevel(level + 1)}
        >
          <Icon name="plus" />
        </button>
      </div>
      <div
        ref={frame}
        className="plot-frame"
        role="region"
        aria-label="Chart"
        tabIndex={level ? 0 : undefined}
      >
        <div className="plot" style={{ "--zoom": zoom }}>
          <Suspense fallback={<div className="skeleton plot-drawing" />}>
            <Plot spec={spec} summary={summary} zoom={zoom} />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
