import { Icon } from "../../components/ui/Icon.jsx";
import { Reveal } from "../../components/ui/Reveal.jsx";

/** Questions in large type, each under the field that asks it. */
export function QuestionCards({ cards }) {
  return (
    <Reveal as="ul" itemAs="li" className="card-grid card-grid-3 question-cards">
      {cards.map(({ icon, title, text }) => (
        <div key={title} className="feature-card">
          <h3>
            <Icon name={icon} size={24} />
            {title}
          </h3>
          <p>{text}</p>
        </div>
      ))}
    </Reveal>
  );
}
