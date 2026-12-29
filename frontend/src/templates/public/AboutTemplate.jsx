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
      <SplitPanel {...problem} visual={<WaitingIllustration />} mirrored />
      <SplitPanel {...answer} visual={<PathIllustration />} />
      <section className="band band-tinted">
        <Reveal className="section-inner">
          <blockquote className="vision">{vision}</blockquote>
        </Reveal>
      </section>
      <ContentBand>
        <CardGrid cards={principles} columns={4} />
      </ContentBand>
      <CtaBand {...call} />
    </>
  );
}
