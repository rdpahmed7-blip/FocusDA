import { Link } from "react-router-dom";
import { Reveal } from "../../components/ui/Reveal.jsx";
import { useOfferOpen } from "../../hooks/useOfferOpen.js";
import { ContentBand, TintedBand } from "../sections/Band.jsx";
import { Accordion } from "../sections/Accordion.jsx";
import { CardGrid } from "../sections/CardGrid.jsx";
import { ComparisonTable } from "../sections/ComparisonTable.jsx";
import { Hero } from "../sections/Hero.jsx";
import { PlanCards } from "../sections/PlanCards.jsx";

export function PricingTemplate({ content }) {
  const { hero, cards, comparison, upgrade, faq } = content;
  const offered = useOfferOpen();
  const numberedSteps = upgrade.items.map((step, index) => ({ ...step, number: index + 1 }));
  return (
    <>
      <Hero {...hero} />
      <ContentBand>
        <PlanCards cards={cards} offered={offered} />
      </ContentBand>
      <ContentBand title={comparison.title}>
        <Reveal>
          <ComparisonTable {...comparison} plans={cards} offered={offered} />
        </Reveal>
      </ContentBand>
      <TintedBand title={upgrade.title}>
        <CardGrid columns={4} cards={numberedSteps} />
      </TintedBand>
      <ContentBand title={faq.title} reading>
        <Reveal>
          <Accordion items={faq.items} />
        </Reveal>
        <p className="section-link">
          <Link to={faq.link.to}>{faq.link.label}</Link>
        </p>
      </ContentBand>
    </>
  );
}
