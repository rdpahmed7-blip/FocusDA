import { useState } from "react";
import { Button } from "../../components/ui/Button.jsx";
import { Icon } from "../../components/ui/Icon.jsx";
import { Reveal } from "../../components/ui/Reveal.jsx";

/** A title in the centre with its points moving around it, and the full sentence below. */
function Orbit({ title, text, icon, items, tone }) {
  return (
    <article className={`orbit orbit-${tone}`}>
      <div className="orbit-stage">
        <div className="orbit-hub">
          <Icon name={icon} size={28} />
          <h2>{title}</h2>
        </div>
        <ul>
          {items.map((item, index) => (
            <li key={item.label} style={{ "--angle": `${(index + 0.5) / items.length}turn`, "--order": index }}>
              <span className="orbit-point">
                <Icon name={item.icon} />
                {item.label}
              </span>
            </li>
          ))}
        </ul>
      </div>
      <p>{text}</p>
    </article>
  );
}

/** The problem beside its answer; visitors can stop the movement to read at their own pace. */
export function OrbitPair({ problem, answer, motion }) {
  const [paused, setPaused] = useState(false);
  return (
    <section className={`band band-plain orbits ${paused ? "orbits-paused" : ""}`}>
      <div className="section-inner">
        <Reveal className="orbit-pair">
          <Orbit {...problem} tone="problem" />
          <Icon name="arrow" size={40} className="orbit-arrow" />
          <Orbit {...answer} tone="answer" />
        </Reveal>
        <Button variant="secondary" className="orbit-toggle" onClick={() => setPaused(!paused)}>
          <Icon name={paused ? "play" : "pause"} />
          {paused ? motion.play : motion.pause}
        </Button>
      </div>
    </section>
  );
}
