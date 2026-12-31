import { ProductVisual } from "../../components/visuals/ProductVisuals.jsx";
import { Reveal } from "../../components/ui/Reveal.jsx";

/** Numbered steps, each above a picture of its screen. */
export function StepShowcase({ steps }) {
  return (
    <Reveal as="ol" itemAs="li" className="step-showcase">
      {steps.map(({ title, visual }, index) => (
        <div key={title}>
          <span className="card-number">{index + 1}</span>
          <h3>{title}</h3>
          <ProductVisual name={visual} />
        </div>
      ))}
    </Reveal>
  );
}
