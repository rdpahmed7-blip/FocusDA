import { Link } from "react-router-dom";
import { ForecastScene } from "../../components/visuals/ForecastScene.jsx";
import { Icon } from "../../components/ui/Icon.jsx";
import { Reveal } from "../../components/ui/Reveal.jsx";
import { useOfferOpen } from "../../hooks/useOfferOpen.js";
import { ContentBand, TintedBand } from "../sections/Band.jsx";
import { BentoGrid } from "../sections/BentoGrid.jsx";
import { CtaBand } from "../sections/CtaBand.jsx";
import { FeatureOrbit } from "../sections/FeatureOrbit.jsx";
import { Hero } from "../sections/Hero.jsx";
import { PlanCards } from "../sections/PlanCards.jsx";
import { QuestionCards } from "../sections/QuestionCards.jsx";
import { SplitPanel } from "../sections/SplitPanel.jsx";
import { StepShowcase } from "../sections/StepShowcase.jsx";

export function HomeTemplate({ content }) {
  const { hero, facts, what, why, steps, use_cases: useCases, plans, call } = content;
  const offered = useOfferOpen();
  return (
    <div className="home">
      <Hero
        {...hero}
        display
        visual={
          <Reveal>
            <ForecastScene />
          </Reveal>
        }
      />
      <section className="fact-strip">
        <Reveal as="ul" itemAs="li" className="section-inner">
          {facts.map((fact) => (
            <span key={fact}>
              <Icon name="check" />
              {fact}
            </span>
          ))}
        </Reveal>
      </section>
      <SplitPanel {...what} tinted visual={<FeatureOrbit features={what.features} />} />
      <ContentBand title={steps.title}>
        <StepShowcase steps={steps.items} />
      </ContentBand>
      <TintedBand title={why.title}>
        <BentoGrid cards={why.cards} />
      </TintedBand>
      <ContentBand title={useCases.title}>
        <QuestionCards cards={useCases.cards} />
        <p className="note">{useCases.note}</p>
      </ContentBand>
      <TintedBand title={plans.title}>
        <PlanCards cards={plans.cards} offered={offered} />
        <p className="section-link">
          <Link to={plans.link.to}>{plans.link.label}</Link>
        </p>
      </TintedBand>
      <CtaBand {...call} />
    </div>
  );
}
