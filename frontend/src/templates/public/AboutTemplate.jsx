import { Reveal } from "../../components/ui/Reveal.jsx";
import {
  PathIllustration,
  WaitingIllustration,
} from "../../components/visuals/Illustrations.jsx";
import { ContentBand } from "../sections/Band.jsx";
import { CardGrid } from "../sections/CardGrid.jsx";
import { CtaBand } from "../sections/CtaBand.jsx";
import { Hero } from "../sections/Hero.jsx";
import { SplitPanel } from "../sections/SplitPanel.jsx";

export function AboutTemplate({ content }) {
  const { hero, problem, answer, vision, principles, call } = content;
  return (
    <>
      <Hero {...hero} />
      <SplitPanel {...problem} visual={<WaitingIllustration />} mirrored slide />
      <SplitPanel {...answer} visual={<PathIllustration />} slide />
      <section className="band band-tinted">
        <div className="section-inner">
          <Reveal as="blockquote" itemAs="span" className="vision">
            {vision.split(/(?<=\.) /).map((sentence) => (
              <span key={sentence}>{sentence}</span>
            ))}
          </Reveal>
        </div>
      </section>
      <ContentBand>
        <CardGrid cards={principles} columns={4} className="card-grid-drawn" />
      </ContentBand>
      <CtaBand {...call} />
    </>
  );
}
