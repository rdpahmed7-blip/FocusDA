import { ButtonLink } from "../../components/ui/Button.jsx";
import { Icon } from "../../components/ui/Icon.jsx";
import { Reveal } from "../../components/ui/Reveal.jsx";

function PlanCard({ name, price, period, badge, items, button, premium = false }) {
  return (
    <div className={`feature-card plan-card ${premium ? "plan-card-premium" : ""}`}>
      {badge ? <span className="chip chip-gold plan-badge">{badge}</span> : null}
      <h3>{name}</h3>
      {price ? (
        <p className="plan-price">
          {price} {period ? <span>{period}</span> : null}
        </p>
      ) : null}
      <ul className="check-list">
        {items.map((item) => (
          <li key={item}>
            <Icon name="check" />
            {item}
          </li>
        ))}
      </ul>
      {button ? (
        <ButtonLink to={button.to} variant={premium ? "gold" : "primary"} block>
          {button.label}
        </ButtonLink>
      ) : null}
    </div>
  );
}

/** Free and Premium side by side; Premium has the gold border. */
export function PlanCards({ cards }) {
  return (
    <Reveal className="plan-cards">
      {cards.map((card) => (
        <PlanCard key={card.name} {...card} />
      ))}
    </Reveal>
  );
}
