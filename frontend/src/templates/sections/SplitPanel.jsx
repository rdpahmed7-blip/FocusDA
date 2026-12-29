import { Reveal } from "../../components/ui/Reveal.jsx";

/** C6: text on one side and a product visual on the other; `mirrored` puts the visual first. */
export function SplitPanel({ id, title, lead, text, visual, mirrored = false }) {
  return (
    <section className="band band-plain" id={id}>
      <Reveal
        className={`section-inner split-panel ${mirrored ? "split-panel-mirrored" : ""}`}
      >
        <div className="split-text">
          <h2 className="section-title">{title}</h2>
          {lead ? <p className="split-lead">{lead}</p> : null}
          {[text].flat().map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
        {visual}
      </Reveal>
    </section>
  );
}
