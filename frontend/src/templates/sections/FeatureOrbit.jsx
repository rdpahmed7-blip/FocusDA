import { Logo } from "../../components/ui/Logo.jsx";
import { OrbitStage } from "./Orbit.jsx";

/** The logo with the product's features moving around it. */
export function FeatureOrbit({ features }) {
  return (
    <div className="feature-orbit">
      <OrbitStage items={features}>
        <Logo />
      </OrbitStage>
    </div>
  );
}
