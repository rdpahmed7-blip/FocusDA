import { ProductVisual } from "../../components/visuals/ProductVisuals.jsx";
import { FlipCard } from "../../components/ui/FlipCard.jsx";
import { Reveal } from "../../components/ui/Reveal.jsx";
import { SectionTabs } from "../../components/ui/SectionTabs.jsx";
import { TintedBand } from "../sections/Band.jsx";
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
            <Reveal as="ul" itemAs="li" className="card-grid card-grid-4">
              {group.metrics.map(({ title, text }) => (
                <FlipCard
                  key={title}
                  label={`What ${title} means`}
                  front={<h4>{title}</h4>}
                  back={
                    <>
                      <p className="flip-back-title">{title}</p>
                      <p>{text}</p>
                    </>
                  }
                  green
                />
              ))}
            </Reveal>
          </div>
        ))}
      </TintedBand>
      <CtaBand {...call} />
    </>
  );
}
