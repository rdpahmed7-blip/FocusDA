import { Reveal } from "../../components/ui/Reveal.jsx";
import { FeatureCard } from "./FeatureCard.jsx";

/** Even row of C4 cards. */
export function CardGrid({ cards, columns = 3, className = "" }) {
  return (
    <Reveal as="ul" itemAs="li" className={`card-grid card-grid-${columns} ${className}`}>
      {cards.map((card) => (
        <FeatureCard key={card.title} {...card} />
      ))}
    </Reveal>
  );
}
