import { Button } from "../../components/ui/Button.jsx";
import { Icon } from "../../components/ui/Icon.jsx";
import { site } from "../../content/site.js";

const { motion } = site.states;

/** Cards moving around the `children` in the centre. */
export function OrbitStage({ items, children }) {
  return (
    <div className="orbit-stage">
      <div className="orbit-hub">{children}</div>
      <ul>
        {items.map((item, index) => (
          <li
            key={item.label}
            style={{ "--angle": `${(index + 0.5) / items.length}turn`, "--order": index }}
          >
            <span className="orbit-point">
              <Icon name={item.icon} />
              {item.label}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Lets visitors stop the movement; its section needs `orbits-paused` meanwhile. */
export function OrbitToggle({ paused, onChange }) {
  return (
    <Button variant="secondary" className="orbit-toggle" onClick={() => onChange(!paused)}>
      <Icon name={paused ? "play" : "pause"} />
      {paused ? motion.play : motion.pause}
    </Button>
  );
}
