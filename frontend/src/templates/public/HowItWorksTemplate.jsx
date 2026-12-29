import { Icon } from "../../components/ui/Icon.jsx";
import { Reveal } from "../../components/ui/Reveal.jsx";
import { ContentBand, TintedBand } from "../sections/Band.jsx";
import { CardGrid } from "../sections/CardGrid.jsx";
import { CtaBand } from "../sections/CtaBand.jsx";
import { Hero } from "../sections/Hero.jsx";
import { Timeline } from "../sections/Timeline.jsx";

export function HowItWorksTemplate({ content }) {
  const { hero, steps, steps_title: stepsTitle, tips, life, call } = content;
  return (
    <>
      <Hero {...hero} />
      <Timeline title={stepsTitle} steps={steps} />
      <TintedBand>
        <Reveal>
          <div className="feature-card checklist-card">
            <h2>{tips.title}</h2>
            <ul className="check-list">
              {tips.items.map((item) => (
                <li key={item}>
                  <Icon name="check" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </Reveal>
      </TintedBand>
      <ContentBand>
        <CardGrid columns={2} cards={life.map((item) => ({ ...item, icon: "clock" }))} />
      </ContentBand>
      <CtaBand {...call} />
    </>
  );
}
