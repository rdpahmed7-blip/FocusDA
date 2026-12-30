import { ButtonLink } from "../../components/ui/Button.jsx";
import { Reveal } from "../../components/ui/Reveal.jsx";

/** C1: opening band; two columns with a visual, or centred text without one; `children` end the text. */
export function Hero({ title, lead, text, primary, secondary, note, visual, display = false, children }) {
  return (
    <section className={`hero ${visual ? "hero-split" : "hero-centred"}`}>
      <div className="section-inner hero-inner">
        <Reveal className="hero-text">
          <h1 className={display ? "display" : ""}>{title}</h1>
          {lead ? <p className="hero-lead">{lead}</p> : null}
          {text ? <p>{text}</p> : null}
          {primary ? (
            <div className="button-row">
              <ButtonLink to={primary.to} arrow>
                {primary.label}
              </ButtonLink>
              {secondary ? (
                <ButtonLink to={secondary.to} variant="secondary">
                  {secondary.label}
                </ButtonLink>
              ) : null}
            </div>
          ) : null}
          {note ? <p className="note">{note}</p> : null}
          {children}
        </Reveal>
        {visual}
      </div>
    </section>
  );
}
