import { ButtonLink } from "../../components/ui/Button.jsx";
import { Icon } from "../../components/ui/Icon.jsx";
import { PlanPrice } from "../../components/ui/PlanPrice.jsx";
import { Reveal } from "../../components/ui/Reveal.jsx";
import { LAUNCH_OFFER } from "../../utils/offer.js";

function PlanCard({ name, price, period, badge, items, button, premium = false, offered = false }) {
  return (
    <div className={`feature-card plan-card ${premium ? "plan-card-premium" : ""}`}>
      {badge ? <span className="chip chip-gold plan-badge">{badge}</span> : null}
      <h3>{name}</h3>
      {price ? (
        <p className="plan-price">
          <PlanPrice price={price} period={period} offered={offered} />
        </p>
      ) : null}
      {offered ? <p className="plan-offer">{LAUNCH_OFFER.note}</p> : null}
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

/** Free and Premium side by side; Premium has the gold border and, if `offered`, the launch price. */
export function PlanCards({ cards, offered }) {
  return (
    <Reveal className="plan-cards">
      {cards.map((card) => (
        <PlanCard key={card.name} {...card} offered={offered && card.premium} />
      ))}
    </Reveal>
  );
}
