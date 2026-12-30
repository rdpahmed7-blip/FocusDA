import { Reveal } from "../../components/ui/Reveal.jsx";

/**
 * C6: text on one side and a product visual on the other; `mirrored` puts the visual first, `tinted` adds the light
 * background, `slide` brings both sides in from the edges.
 */
export function SplitPanel({ id, title, lead, text, visual, mirrored = false, tinted = false, slide = false }) {
  return (
    <section className={`band band-${tinted ? "tinted" : "plain"}`} id={id}>
      <Reveal
        className={`section-inner split-panel ${mirrored ? "split-panel-mirrored" : ""} ${slide ? "slide-in" : ""}`}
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
