import { BarsAndLine } from "../../components/visuals/BarsAndLine.jsx";
import { useInView } from "../../hooks/useInView.js";

/** Navy half of the sign-up and log-in screens; without a `visual` it draws a chart line. */
export function BrandPanel({ title, lines, visual = <BarsAndLine kind="line" /> }) {
  const [ref, inView] = useInView();
  return (
    <aside ref={ref} className={`brand-panel ${inView ? "in-view" : ""}`}>
      <p className="brand-panel-title">{title}</p>
      <p>
        {lines.map((line) => (
          <span key={line}>{line}</span>
        ))}
      </p>
      {visual}
    </aside>
  );
}
