import { useState } from "react";

function AxisSlot({ axis, name, onDrop }) {
  const [over, setOver] = useState(false);
  return (
    <p
      className={`axis-slot ${over ? "axis-slot-active" : ""}`}
      onDragOver={(event) => {
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        event.preventDefault();
        setOver(false);
        onDrop(axis, event.dataTransfer.getData("text/plain"));
      }}
    >
      <strong>{axis.toUpperCase()}:</strong> {name}
    </p>
  );
}

/** Drop targets that also name what each axis shows. */
export function AxisSlots({ axes, onDrop }) {
  return (
    <div className="axis-slots">
      <AxisSlot axis="x" name={axes.x} onDrop={onDrop} />
      <AxisSlot axis="y" name={axes.y} onDrop={onDrop} />
    </div>
  );
}
