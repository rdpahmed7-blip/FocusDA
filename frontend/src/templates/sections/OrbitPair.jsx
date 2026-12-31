import { Icon } from "../../components/ui/Icon.jsx";
import { Reveal } from "../../components/ui/Reveal.jsx";
import { OrbitStage } from "./Orbit.jsx";

/** A title in the centre with its points moving around it, and the full sentence below. */
function Orbit({ title, text, icon, items, tone }) {
  return (
    <article className={`orbit orbit-${tone}`}>
      <OrbitStage items={items}>
        <Icon name={icon} size={28} />
        <h2>{title}</h2>
      </OrbitStage>
      <p>{text}</p>
    </article>
  );
}

/** The problem beside its answer. */
export function OrbitPair({ problem, answer }) {
  return (
    <section className="band band-plain orbits">
      <div className="section-inner">
        <Reveal className="orbit-pair">
          <Orbit {...problem} tone="problem" />
          <Icon name="arrow" size={40} className="orbit-arrow" />
          <Orbit {...answer} tone="answer" />
        </Reveal>
      </div>
    </section>
  );
}
