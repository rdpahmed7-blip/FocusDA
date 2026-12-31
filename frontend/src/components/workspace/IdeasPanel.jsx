import { site } from "../../content/site.js";
import { Icon } from "../ui/Icon.jsx";

const { cards, note } = site.home.use_cases;

/** Example questions for people who do not know yet what to ask their data. */
export function IdeasPanel() {
  return (
    <section className="home-panel" aria-labelledby="home-ideas">
      <div>
        <h2 id="home-ideas">Questions to try</h2>
        <p>{note}</p>
      </div>
      <ul className="card idea-list">
        {cards.map(({ icon, title, text }) => (
          <li key={title}>
            <span className="step-card-icon">
              <Icon name={icon} />
            </span>
            <span>
              <strong>{title}</strong>
              {text}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
