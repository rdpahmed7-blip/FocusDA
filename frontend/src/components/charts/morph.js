import { prefersReducedMotion } from "../../utils/motion.js";

const DURATION_MS = 500;
// Moving every point of a large scatter chart would stutter.
const MAX_SHAPES = 200;
const NUMBERS = /-?[\d.]+/g;

/** Outline and place of every bar, line and marker that is drawn now. */
export function chartShapes(element) {
  return [...element.querySelectorAll(".barlayer path, .scatterlayer path")].map((node) => ({
    node,
    outline: node.getAttribute("d") ?? "",
    place: node.getAttribute("transform") ?? "",
  }));
}

const pattern = ({ outline }) => outline.replace(NUMBERS, "");

function canMorph(before, after) {
  return (
    after.length > 0 &&
    after.length <= MAX_SHAPES &&
    before.length === after.length &&
    after.every((shape, index) => pattern(shape) === pattern(before[index]))
  );
}

const frame = ({ outline, place }) => ({
  d: `path("${outline}")`,
  transform: place.replace(NUMBERS, "$&px") || "none",
});

/**
 * Move the old values to the new ones, or fade the chart in when their shapes differ. Plotly's
 * own transition is not used: it keeps the old margins and cuts off longer axis labels.
 */
export function animateChart(element, before) {
  if (prefersReducedMotion()) return;
  const after = chartShapes(element);
  if (canMorph(before, after)) {
    after.forEach((shape, index) =>
      shape.node.animate([frame(before[index]), frame(shape)], {
        duration: DURATION_MS,
        easing: "ease-in-out",
      })
    );
  } else {
    element.animate({ opacity: [0, 1] }, DURATION_MS);
  }
}
