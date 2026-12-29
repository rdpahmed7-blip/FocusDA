import { ButtonLink } from "../../components/ui/Button.jsx";
import { Reveal } from "../../components/ui/Reveal.jsx";

/** C7: navy call to action with one gold button. */
export function CtaBand({ title, text, button }) {
  return (
    <section className="cta-band">
      <Reveal className="section-inner">
        {title ? <h2 className="section-title">{title}</h2> : null}
        {text ? <p>{text}</p> : null}
        <ButtonLink to={button.to} variant="gold" arrow>
          {button.label}
        </ButtonLink>
      </Reveal>
    </section>
  );
}
