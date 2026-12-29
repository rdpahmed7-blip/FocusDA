import { Link } from "react-router-dom";
import { Icon } from "../../components/ui/Icon.jsx";

/** C4: bordered card with an icon or a number above the title. */
export function FeatureCard({ icon, number, title, text, to, children }) {
  const content = (
    <>
      {number ? <span className="card-number">{number}</span> : null}
      {icon ? (
        <span className="card-icon">
          <Icon name={icon} size={24} />
        </span>
      ) : null}
      {title ? <h3>{title}</h3> : null}
      {text ? <p>{text}</p> : null}
      {children}
    </>
  );
  return to ? (
    <Link className="feature-card" to={to}>
      {content}
    </Link>
  ) : (
    <div className="feature-card">{content}</div>
  );
}
