import { Reveal } from "../../components/ui/Reveal.jsx";

function Band({ tone, id, title, text, reading = false, children }) {
  return (
    <section className={`band band-${tone}`} id={id}>
      <div className={`section-inner ${reading ? "reading-width" : ""}`}>
        {title ? (
          <Reveal>
            <h2 className="section-title">{title}</h2>
            {text ? <p className="section-text">{text}</p> : null}
          </Reveal>
        ) : null}
        {children}
      </div>
    </section>
  );
}

/** C2: white band. */
export function ContentBand(props) {
  return <Band tone="plain" {...props} />;
}

/** C3: light band that separates every second section. */
export function TintedBand(props) {
  return <Band tone="tinted" {...props} />;
}
