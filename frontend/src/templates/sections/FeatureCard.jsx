import { Link } from "react-router-dom";
import { FlipCard } from "../../components/ui/FlipCard.jsx";
import { Icon } from "../../components/ui/Icon.jsx";

/** C4: card with an icon or a number above the title; a card with text turns over to show it. */
export function FeatureCard({ icon, number, title, text, to }) {
  const content = (
    <>
      {number ? <span className="card-number">{number}</span> : null}
      {icon ? (
        <span className="card-icon">
          <Icon name={icon} size={24} />
        </span>
      ) : null}
      <h3>{title}</h3>
    </>
  );
  if (text) {
    return (
      <FlipCard
        label={`More about: ${title}`}
        front={content}
        back={
          <>
            <p className="flip-back-title">{title}</p>
            <p>{text}</p>
          </>
        }
      />
    );
  }
  return to ? (
    <Link className="feature-card" to={to}>
      {content}
    </Link>
  ) : (
    <div className="feature-card">{content}</div>
  );
}
