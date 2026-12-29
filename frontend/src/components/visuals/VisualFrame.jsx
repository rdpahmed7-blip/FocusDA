import { site } from "../../content/site.js";
import { useInView } from "../../hooks/useInView.js";

/** Product picture frame; charts inside start drawing when it enters the view (M4). */
export function VisualFrame({ title, label = "", children }) {
  const [ref, inView] = useInView();
  return (
    <figure ref={ref} className={`visual ${inView ? "in-view" : ""}`} aria-label={label || title}>
      <div className="visual-head">
        <span className="visual-title">{title}</span>
        <span className="chip">{site.brand.example_label}</span>
      </div>
      {children}
    </figure>
  );
}
