import Plotly from "plotly.js-cartesian-dist-min";
import { useEffect, useRef } from "react";
import { buildFigure } from "./chartFigure.js";
import { animateChart, chartShapes } from "./morph.js";

/** The drawing itself, loaded only when a chart is shown because the library is large. */
export default function Plot({ spec, summary }) {
  const ref = useRef(null);

  useEffect(() => {
    const element = ref.current;
    const before = chartShapes(element);
    const { data, layout } = buildFigure(spec);
    Plotly.react(element, data, layout, { responsive: true, displayModeBar: false }).then(() =>
      animateChart(element, before)
    );
  }, [spec]);

  useEffect(() => {
    const element = ref.current;
    return () => Plotly.purge(element);
  }, []);

  return <div className="plot" ref={ref} role="img" aria-label={`${spec.title}. ${summary}`} />;
}
