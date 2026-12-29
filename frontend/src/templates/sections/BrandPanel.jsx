import { BarsAndLine } from "../../components/visuals/BarsAndLine.jsx";
import { useInView } from "../../hooks/useInView.js";

/** Navy half of the sign-up screen with a slowly drawn chart line. */
export function BrandPanel({ title, lines }) {
  const [ref, inView] = useInView();
  return (
    <aside ref={ref} className={`brand-panel ${inView ? "in-view" : ""}`}>
      <p className="brand-panel-title">{title}</p>
      <p>
        {lines.map((line) => (
          <span key={line}>{line}</span>
        ))}
      </p>
      <BarsAndLine kind="line" />
    </aside>
  );
}
