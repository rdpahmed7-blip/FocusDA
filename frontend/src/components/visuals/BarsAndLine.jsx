const BARS = [34, 46, 41, 58, 52, 66, 61, 74, 70, 82, 78, 92];
const WIDTH = 360;
const HEIGHT = 160;
const SLOT = WIDTH / BARS.length;

function linePath() {
  return BARS.map((value, index) => {
    const x = SLOT * (index + 0.5);
    const y = HEIGHT - (value / 100) * HEIGHT;
    return `${index ? "L" : "M"}${x} ${y}`;
  }).join(" ");
}

/** Decorative chart: bars grow from zero, or a line draws from left to right. */
export function BarsAndLine({ kind = "bars" }) {
  return (
    <svg className="mini-chart" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true">
      {[0.25, 0.5, 0.75].map((ratio) => (
        <line key={ratio} x1="0" x2={WIDTH} y1={HEIGHT * ratio} y2={HEIGHT * ratio} />
      ))}
      {kind === "bars" ? (
        BARS.map((value, index) => (
          <rect
            key={index}
            className="chart-bar"
            style={{ "--order": index }}
            x={SLOT * index + 5}
            y={HEIGHT - (value / 100) * HEIGHT}
            width={SLOT - 10}
            height={(value / 100) * HEIGHT}
            rx="3"
          />
        ))
      ) : (
        <path className="chart-line" d={linePath()} pathLength="1" />
      )}
    </svg>
  );
}
