import { useId, useState } from "react";
import { Icon } from "./Icon.jsx";

/** Card that turns over under the mouse, on a tap or from the keyboard; `green` turns slowly. */
export function FlipCard({ label, front, back, green = false }) {
  const id = useId();
  const [flipped, setFlipped] = useState(false);
  // A tap also reports a pointer entering, which would turn the card before its click turns it back.
  const followMouse = (next) => (event) => {
    if (event.pointerType === "mouse") setFlipped(next);
  };
  return (
    <div
      className={`flip-card ${green ? "flip-card-green" : ""} ${flipped ? "is-flipped" : ""}`}
      onPointerEnter={followMouse(true)}
      onPointerLeave={followMouse(false)}
    >
      <div className="flip-card-inner">
        <div className="flip-face">
          {front}
          <Icon name="flip" className="flip-cue" />
        </div>
        <div className="flip-face flip-face-back" id={id}>
          {back}
        </div>
      </div>
      <button
        type="button"
        className="flip-card-button"
        aria-label={label}
        aria-expanded={flipped}
        aria-controls={id}
        onClick={() => setFlipped(!flipped)}
      />
    </div>
  );
}
