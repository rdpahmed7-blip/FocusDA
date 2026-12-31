import { Reveal } from "../../components/ui/Reveal.jsx";
import { ContentBand } from "../sections/Band.jsx";
import { CardGrid } from "../sections/CardGrid.jsx";
import { CtaBand } from "../sections/CtaBand.jsx";
import { Hero } from "../sections/Hero.jsx";
import { OrbitPair } from "../sections/OrbitPair.jsx";

export function AboutTemplate({ content }) {
  const { hero, problem, answer, motion, vision, principles, call } = content;
  return (
    <>
      <Hero {...hero} />
      <OrbitPair problem={problem} answer={answer} motion={motion} />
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
