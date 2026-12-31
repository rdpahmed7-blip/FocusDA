import { lazy, Suspense, useLayoutEffect, useRef, useState } from "react";
import { Icon } from "../ui/Icon.jsx";

const Plot = lazy(() => import("./Plot.jsx"));
const LEVELS = [1, 1.5, 2, 3, 4];
const ARROW_STEP = 60;
const ARROWS = {
  ArrowLeft: [-ARROW_STEP, 0],
  ArrowRight: [ARROW_STEP, 0],
  ArrowUp: [0, -ARROW_STEP],
  ArrowDown: [0, ARROW_STEP],
};

/**
 * A chart that stays in place without scrollbars. The buttons enlarge it, and only then can it be
 * dragged, or moved with the arrow keys, to see the rest. `children` stand beside the buttons.
 */
export function ZoomablePlot({ spec, children }) {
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

  const drag = (event) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      frame.current.scrollBy(-event.movementX, -event.movementY);
    }
  };
  const moveWithKeys = (event) => {
    if (!level || !ARROWS[event.key]) return;
    event.preventDefault();
    frame.current.scrollBy(...ARROWS[event.key]);
  };

  return (
    <div className="zoomable">
      <div className="plot-tools">
        {children}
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
      </div>
      <div
        ref={frame}
        className={`plot-frame ${level ? "plot-frame-zoomed" : ""}`}
        role="region"
        aria-label="Chart"
        tabIndex={level ? 0 : undefined}
        onPointerDown={(event) => level && event.currentTarget.setPointerCapture(event.pointerId)}
        onPointerMove={drag}
        onKeyDown={moveWithKeys}
      >
        <div className="plot" style={{ "--zoom": zoom }}>
          <Suspense fallback={<div className="skeleton plot-drawing" />}>
            <Plot spec={spec} zoom={zoom} />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
