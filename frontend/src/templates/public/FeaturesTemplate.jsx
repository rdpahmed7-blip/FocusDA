import { ProductVisual } from "../../components/visuals/ProductVisuals.jsx";
import { SectionTabs } from "../../components/ui/SectionTabs.jsx";
import { TintedBand } from "../sections/Band.jsx";
import { CardGrid } from "../sections/CardGrid.jsx";
import { CtaBand } from "../sections/CtaBand.jsx";
import { Hero } from "../sections/Hero.jsx";
import { SplitPanel } from "../sections/SplitPanel.jsx";

export function FeaturesTemplate({ content }) {
  const { hero, sections, evaluate, call } = content;
  return (
    <>
      <Hero {...hero} />
      <SectionTabs label={content.tabs_label} sections={[...sections, evaluate]} />
      {sections.map(({ visual, ...section }, index) => (
        <SplitPanel
          key={section.id}
          {...section}
          visual={<ProductVisual name={visual} />}
          mirrored={index % 2 === 1}
          slide
        />
      ))}
      <TintedBand id={evaluate.id} title={evaluate.title} text={evaluate.text}>
        {evaluate.groups.map((group) => (
          <div key={group.title} className="metric-group">
            <h3>{group.title}</h3>
            <CardGrid columns={4} cards={group.metrics.map((title) => ({ title }))} />
          </div>
        ))}
      </TintedBand>
      <CtaBand {...call} />
    </>
  );
}
