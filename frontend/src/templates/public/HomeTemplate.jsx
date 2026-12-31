import { Link } from "react-router-dom";
import { ProductVisual } from "../../components/visuals/ProductVisuals.jsx";
import { Reveal } from "../../components/ui/Reveal.jsx";
import { useOfferOpen } from "../../hooks/useOfferOpen.js";
import { ContentBand, TintedBand } from "../sections/Band.jsx";
import { BentoGrid } from "../sections/BentoGrid.jsx";
import { CardGrid } from "../sections/CardGrid.jsx";
import { CtaBand } from "../sections/CtaBand.jsx";
import { FeatureOrbit } from "../sections/FeatureOrbit.jsx";
import { Hero } from "../sections/Hero.jsx";
import { PlanCards } from "../sections/PlanCards.jsx";
import { SplitPanel } from "../sections/SplitPanel.jsx";

export function HomeTemplate({ content }) {
  const { hero, facts, what, why, steps, use_cases: useCases, plans, call } = content;
  const offered = useOfferOpen();
  const numberedSteps = steps.items.map((step, index) => ({ ...step, number: index + 1 }));
  return (
    <>
      <Hero {...hero} display visual={<ProductVisual name="dashboard" />} />
      <section className="fact-strip">
        <Reveal as="ul" itemAs="li" className="section-inner">
          {facts.map((fact) => (
            <span key={fact}>{fact}</span>
          ))}
        </Reveal>
      </section>
      <SplitPanel {...what} tinted visual={<FeatureOrbit features={what.features} />} />
      <ContentBand title={why.title}>
        <BentoGrid cards={why.cards} />
      </ContentBand>
      <TintedBand title={steps.title}>
        <CardGrid cards={numberedSteps} className="card-grid-joined" />
      </TintedBand>
      <ContentBand title={useCases.title}>
        <CardGrid cards={useCases.cards} />
        <p className="note">{useCases.note}</p>
      </ContentBand>
      <TintedBand title={plans.title}>
        <PlanCards cards={plans.cards} offered={offered} />
        <p className="section-link">
          <Link to={plans.link.to}>{plans.link.label}</Link>
        </p>
      </TintedBand>
      <CtaBand {...call} />
    </>
  );
}
