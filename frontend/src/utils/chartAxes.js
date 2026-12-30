/**
 * Which chosen attribute stands on each axis. The server always puts numbers on Y when paired
 * with a date or category, and lists the two categories of a stacked chart with X second.
 */
export function axesOf(columns, typeOf) {
  const [first, second] = columns;
  if (!second) return { x: first, y: undefined };
  const [firstIsNumber, secondIsNumber] = columns.map((name) => typeOf(name) === "number");
  const swapped = firstIsNumber === secondIsNumber ? !firstIsNumber : firstIsNumber;
  return swapped ? { x: second, y: first } : { x: first, y: second };
}

/** Chosen columns, in the server's order, after `name` is dropped on one axis. */
export function columnsAfterDrop(columns, typeOf, axis, name) {
  const axes = axesOf(columns, typeOf);
  const replaced = axes[axis] === name ? undefined : axes[axis];
  const opposite = axes[axis === "x" ? "y" : "x"];
  // An attribute dropped from the opposite axis swaps with the one it replaces, and a free
  // opposite axis takes the replaced one so that both stay in the chart.
  const kept = opposite && opposite !== name ? opposite : replaced;
  const moved = axis === "x" ? { x: name, y: kept } : { x: kept, y: name };
  const chosen = [moved.x, moved.y].filter(Boolean);
  const bothNumbers = chosen.every((column) => typeOf(column) === "number");
  return bothNumbers ? chosen : chosen.reverse();
}
