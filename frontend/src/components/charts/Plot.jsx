import Plotly from "plotly.js-cartesian-dist-min";
import { useEffect, useRef } from "react";
import { buildFigure } from "./chartFigure.js";
import { chartSummary } from "./chartText.js";
import { animateChart, chartShapes } from "./morph.js";

// The chart stays still under the mouse and fingers; only the zoom buttons change its size.
const CONFIG = { responsive: true, displayModeBar: false, scrollZoom: false, doubleClick: false };

/** The drawing itself, loaded only when a chart is shown because the library is large. */
export default function Plot({ spec, zoom }) {
  const ref = useRef(null);

  useEffect(() => {
    const element = ref.current;
    const before = chartShapes(element);
    const { data, layout } = buildFigure(spec, element.clientWidth, element.clientHeight);
    Plotly.react(element, data, layout, CONFIG)
      .then(() => Plotly.Plots.resize(element))
      .then(() => animateChart(element, before));
  }, [spec, zoom]);

  useEffect(() => {
    const element = ref.current;
    return () => Plotly.purge(element);
  }, []);

  return (
    <div
      className="plot-drawing"
      ref={ref}
      role="img"
      aria-label={`${spec.title}. ${chartSummary(spec)}`}
    />
  );
}
