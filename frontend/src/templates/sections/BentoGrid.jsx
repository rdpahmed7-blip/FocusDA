import { Reveal } from "../../components/ui/Reveal.jsx";
import { FeatureCard } from "./FeatureCard.jsx";

/** C5: cards of mixed width on twelve columns. */
export function BentoGrid({ cards }) {
  return (
    <Reveal as="ul" itemAs="li" className="bento-grid">
      {cards.map((card) => (
        <FeatureCard key={card.title} {...card} />
      ))}
    </Reveal>
  );
}
