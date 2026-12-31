import { Link } from "react-router-dom";
import { ACCOUNT_MANUAL_PATH } from "../../app/navigation.js";
import { Icon } from "../ui/Icon.jsx";
import { Reveal } from "../ui/Reveal.jsx";

/** One guide for each stage of an analysis; pages in the top bar are not repeated here. */
const GUIDES = [
  {
    section: "getting-started/prepare-your-spreadsheet",
    icon: "clean",
    label: "Prepare your file",
    text: "Get it ready before you upload.",
  },
  {
    section: "dashboard/change-the-chart",
    icon: "chart",
    label: "Change a chart",
    text: "Show the same data another way.",
  },
  {
    section: "results/if-the-scores-are-low",
    icon: "target",
    label: "Improve low scores",
    text: "What to do when results are weak.",
  },
  {
    section: "predictions-and-plans/compare-choices",
    icon: "compare",
    label: "Compare choices",
    text: "See what changes before you decide.",
  },
];

export function ExploreMore() {
  return (
    <section aria-labelledby="home-explore">
      <h2 id="home-explore">Explore more</h2>
      <p>Short guides to get more from your data.</p>
      <Reveal as="ul" itemAs="li" className="guide-links">
        {GUIDES.map(({ section, icon, label, text }) => (
          <Link key={section} className="guide-link" to={`${ACCOUNT_MANUAL_PATH}#${section}`}>
            <Icon name={icon} size={24} />
            <span>
              <strong>{label}</strong>
              {text}
            </span>
            <Icon name="arrow" className="guide-link-arrow" />
          </Link>
        ))}
      </Reveal>
    </section>
  );
}
