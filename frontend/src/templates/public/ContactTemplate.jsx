import { Reveal } from "../../components/ui/Reveal.jsx";
import { ContentBand } from "../sections/Band.jsx";
import { CardGrid } from "../sections/CardGrid.jsx";
import { FormCard } from "../sections/FormCard.jsx";
import { Hero } from "../sections/Hero.jsx";

export function ContactTemplate({ content, supportEmail }) {
  const { hero, card, links } = content;
  return (
    <>
      <Hero {...hero} />
      <ContentBand>
        <Reveal className="contact-layout">
          <FormCard title={card.title} headingLevel="h2">
            <p>{card.text}</p>
            {supportEmail ? (
              <a className="btn btn-primary btn-block" href={`mailto:${supportEmail}`}>
                {card.button}
              </a>
            ) : (
              <button type="button" className="btn btn-primary btn-block" disabled>
                {card.button}
              </button>
            )}
          </FormCard>
          <CardGrid cards={links} columns={1} />
        </Reveal>
      </ContentBand>
    </>
  );
}
