import { useState } from "react";
import { Logo } from "../../components/ui/Logo.jsx";
import { OrbitStage, OrbitToggle } from "./Orbit.jsx";

/** The logo with the product's features moving around it. */
export function FeatureOrbit({ features }) {
  const [paused, setPaused] = useState(false);
  return (
    <div className={`feature-orbit ${paused ? "orbits-paused" : ""}`}>
      <OrbitStage items={features}>
        <Logo />
      </OrbitStage>
      <OrbitToggle paused={paused} onChange={setPaused} />
    </div>
  );
}
